"""The ``Cat`` model: decodes one cat blob from the save's ``cats`` table."""

from __future__ import annotations

import logging
import math
import struct
import sys
from typing import Optional

import lz4.block

from .binary_reader import BinaryReader
from .constants import (
    ROOM_DISPLAY,
    STAT_NAMES,
    _IDENT_RE,
    _SEXUALITY_BI_THRESHOLD,
    _SEXUALITY_GAY_THRESHOLD,
    _normalize_gender,
    _valid_str,
)
from .game_data import _CLASS_STAT_MODS
from .visual_mutations import (
    _VISUAL_MUTATION_FIELDS,
    _VISUAL_MUTATION_VARIANT_FIELDS,
    _mutation_stat_bonus_from_entries,
)

logger = logging.getLogger("mewgenics.parser")

# The visual-mutation readers and the lookup state they consult live in the
# package ``__init__`` (tests monkeypatch them there). Resolve them through the
# package module at call time so this module never holds a stale binding.
_pkg = sys.modules[__package__]


_CLASS_STRING_TAIL_OFFSET = 115  # class string ends this many bytes before blob end


def _choose_age_from_creation_days(current_day: int, creation_days: list[int], eternal_youth: bool = False) -> Optional[int]:
    """
    Pick the most plausible age from candidate creation_day values.

    Some cat blobs include a zero-padded slot immediately before the real
    creation_day field. Preferring the largest valid non-zero creation day keeps
    those cats from being misread as day-0 imports.
    """
    valid_days = sorted(
        {day for day in creation_days if 0 <= day <= current_day},
        reverse=True,
    )
    if not valid_days:
        return None

    for creation_day in valid_days:
        age = current_day - creation_day
        if age <= 100 or eternal_youth:
            return age
    return None


def _read_db_key_candidates(raw: bytes, self_key: int, offsets: tuple[int, ...], base_offset: int = 0) -> list[int]:
    keys: list[int] = []
    for off in offsets:
        pos = base_offset + off
        if pos < 0 or pos + 4 > len(raw):
            continue
        try:
            value = struct.unpack_from('<I', raw, pos)[0]
        except Exception:
            logger.debug("_read_db_key_candidates: unpack failed at pos %d", pos, exc_info=True)
            continue
        if value in (0, 0xFFFF_FFFF) or value == self_key:
            continue
        if value not in keys:
            keys.append(value)
    return keys


# ── Cat ───────────────────────────────────────────────────────────────────────

class Cat:
    # parent_a / parent_b are resolved after the full save is loaded
    parent_a: Optional['Cat'] = None
    parent_b: Optional['Cat'] = None
    generation: int = 0   # generation depth: 0=stray, 1=child of strays, etc.
    is_blacklisted: bool = False  # exclude from breeding calculations
    must_breed: bool = False  # prioritize in breeding optimization
    is_pinned: bool = False  # user-pinned for tracking
    tags: list[str] = None  # user-assigned tag IDs for organization
    passive_abilities: list[str]

    def __init__(self, blob: bytes, cat_key: int, house_info: dict, adventure_keys: set, current_day: Optional[int] = None):
        uncomp_size = struct.unpack('<I', blob[:4])[0]
        raw = lz4.block.decompress(blob[4:], uncompressed_size=uncomp_size)
        r   = BinaryReader(raw)
        self._raw = raw   # kept for parent-UID blob scan in parse_save

        self.db_key = cat_key
        self.tags = []

        # Location / status
        if cat_key in adventure_keys:
            self.status = "Adventure"
            self.room   = "Adventure"
        elif cat_key in house_info:
            self.status = "In House"
            self.room   = house_info[cat_key]
        else:
            self.status = "Gone"
            self.room   = ""

        # Blob fields
        self.breed_id = r.u32()
        self._uid_int = r.u64()            # cat's own unique id (seed)
        self.unique_id = hex(self._uid_int)
        self.name = r.utf16str()

        # Optional post-name tag string (empty for most cats). Some fields below
        # are anchored to the byte immediately after this string.
        self.name_tag = r.str() or ""
        personality_anchor = r.pos

        # Possible parent UIDs — fixed-position attempt.
        # parse_save will run a blob scan as a fallback if these don't resolve.
        self._parent_uid_a = r.u64()
        self._parent_uid_b = r.u64()

        self.collar = r.str() or ""
        r.u32()

        r.skip(64)
        T = [r.u32() for _ in range(72)]
        self.base_palette_index = T[1] if len(T) > 1 else 0
        self.class_palette_index = T[2] if len(T) > 2 and T[2] < 256 else None
        self.body_parts = {
            "texture": T[0],
            "color_palette_index": self.base_palette_index,
            "class_palette_index": self.class_palette_index,
            "bodyShape": T[3],
            "headShape": T[8],
        }
        self.visual_mutation_slots = {
            slot_key: T[table_index]
            for slot_key, table_index, *_ in _VISUAL_MUTATION_FIELDS
            if table_index < len(T)
        }
        self.visual_mutation_variant_slots = {
            slot_key: T[table_index]
            for slot_key, table_index, *_ in _VISUAL_MUTATION_VARIANT_FIELDS
            if table_index < len(T)
        }
        visual_entries = _pkg._read_visual_mutation_entries(T)
        visual_items = _pkg._visual_mutation_chip_items(visual_entries)
        self.visual_mutation_entries = visual_entries
        self.visual_mutation_ids = [int(entry["mutation_id"]) for entry in visual_entries
                                    if not entry.get("is_defect")]
        # Separate normal mutations from birth defects
        visual_display_names = [text for text, _, is_def in visual_items if not is_def]
        defect_display_names = [text for text, _, is_def in visual_items if is_def]

        self.gender_token_fields = tuple(r.u32() for _ in range(3))
        raw_gender = r.str()
        self.gender_token = (raw_gender or "").strip().lower()
        # Authoritative sex enum near the name block:
        #   0 = male, 1 = female, 2 = undefined/both (ditto-like)
        sex_code = raw[personality_anchor] if personality_anchor < len(raw) else None
        gender_from_code = {0: "male", 1: "female", 2: "?"}.get(sex_code)
        if gender_from_code:
            self.gender = gender_from_code
            self.gender_source = "sex_code"
        else:
            self.gender = _normalize_gender(raw_gender)
            self.gender_source = "token_fallback"
        r.f64()

        self.stat_base = [r.u32() for _ in range(7)]
        self.stat_mod  = [r.i32() for _ in range(7)]
        self.stat_sec  = [r.i32() for _ in range(7)]

        # Visual mutations grant stat bonuses described in their detail
        # string (e.g. "+2 CON, -1 DEX"). The game applies these on top of
        # stat_base/stat_mod/stat_sec at the character-sheet level — the
        # save file does not roll them into any of those three fields — so
        # we parse the deltas from visual_mutation_entries and fold them
        # into total_stats here. base_stats is deliberately left alone: it
        # represents the cat's unmodified birth stats used for breeding
        # math, which mutations do not change.
        self.mutation_stat_bonus = _mutation_stat_bonus_from_entries(visual_entries)

        self.base_stats  = {n: self.stat_base[i] for i, n in enumerate(STAT_NAMES)}
        self.total_stats = {
            n: self.stat_base[i] + self.stat_mod[i] + self.stat_sec[i] + self.mutation_stat_bonus.get(n, 0)
            for i, n in enumerate(STAT_NAMES)
        }
        self.parsed_stats = dict(self.base_stats)

        # Personality stats (age, aggression, libido, inbredness).
        self.age         = None
        self.aggression  = None   # None = unknown
        self.libido      = None
        self.inbredness  = None
        def _read_personality(offset: int) -> Optional[float]:
            i = personality_anchor + offset
            if i + 8 > len(raw):
                return None
            try:
                v = struct.unpack_from('<d', raw, i)[0]
            except Exception:
                logger.debug("Cat %s: personality read failed at offset %d", cat_key, offset, exc_info=True)
                return None
            if not math.isfinite(v) or not (0.0 <= v <= 1.0):
                return None
            return float(v)

        self.libido = _read_personality(32)
        # Offset +40 stores the cat's sexuality as a [0.0, 1.0] float:
        # ~0.0 = straight, ~0.5 = bisexual, ~1.0 = gay.
        # This field was previously (incorrectly) labeled inbredness in the parser;
        # true inbredness is derived from ancestry (COI) and applied in parse_save.
        _sexuality_raw = _read_personality(40)
        self.sexuality_raw = _sexuality_raw    # raw [0,1] float: 0=straight, 0.5=bi, 1=gay
        self.inbredness = _sexuality_raw       # overwritten with true COI in parse_save; kept for override detection
        self.aggression = _read_personality(64)

        # Parsed baseline values (before any manual calibration overrides).
        self.parsed_gender = self.gender
        self.parsed_aggression = self.aggression
        self.parsed_libido = self.libido
        self.parsed_inbredness = self.inbredness

        # Relationship slots
        self._lover_uids = _read_db_key_candidates(raw, self.db_key, (48,), base_offset=personality_anchor)
        self._hater_uids = _read_db_key_candidates(raw, self.db_key, (72,), base_offset=personality_anchor)
        self.lovers:   list['Cat'] = []
        self.haters:   list['Cat'] = []
        self.children: list['Cat'] = []   # direct offspring; assigned by parse_save
        self.pedigree_was_repaired = False
        self.pedigree_cycle_breaks = 0

        # ── Ability run — anchored on "DefaultMove" ─────────────────────────
        curr = r.pos
        run_start = -1
        marker = r.find("DefaultMove", start=curr, end=min(curr + 600, len(raw)))
        if marker != -1 and marker >= 8:
            run_start = marker - 8
            try:
                lo = struct.unpack_from('<I', raw, run_start)[0]
                hi = struct.unpack_from('<I', raw, run_start + 4)[0]
                if hi != 0 or not (1 <= lo <= 96):
                    run_start = -1
            except Exception:
                logger.debug("Cat %s: ability marker scan failed at byte %d", cat_key, run_start, exc_info=True)
                run_start = -1

        if run_start != -1:
            r.seek(run_start)
            run_items: list[str] = []
            for _ in range(32):
                saved = r.pos
                item = r.str()
                if item is None or not _IDENT_RE.match(item):
                    r.seek(saved)
                    break
                run_items.append(item)

            self.abilities = [x for x in run_items[1:6] if _valid_str(x)]

            passives: list[str] = []
            for ri in run_items[10:]:
                if _valid_str(ri):
                    passives.append(ri)

            passive_tiers: dict[str, int] = {}
            try:
                passive1_tier = r.u32()
                if passives:
                    passive_tiers[passives[0]] = passive1_tier
            except Exception:
                logger.debug("Cat %s: passive1 tier read failed", cat_key, exc_info=True)

            disorders: list[str] = []
            for tail_idx in range(3):
                try:
                    item = r.str()
                except Exception:
                    logger.debug("Cat %s: tail slot %d read failed", cat_key, tail_idx, exc_info=True)
                    break
                if item is not None and _IDENT_RE.match(item) and _valid_str(item):
                    if tail_idx == 0:
                        if item not in passives:
                            passives.append(item)
                    else:
                        disorders.append(item)
                try:
                    slot_tier = r.u32()
                    if tail_idx == 0 and item is not None and _IDENT_RE.match(item) and _valid_str(item):
                        passive_tiers[item] = slot_tier
                except Exception:
                    logger.debug("Cat %s: tail slot %d tier read failed", cat_key, tail_idx, exc_info=True)
                    break

            self.passive_abilities = passives
            self.passive_tiers = passive_tiers
            self.disorders = disorders
            self.equipment = []

        else:
            # Fallback: old heuristic scan for any uppercase-starting ASCII string
            logger.debug("Cat %s: DefaultMove marker not found, using heuristic fallback", cat_key)
            found = -1
            for i in range(curr, min(curr + 500, len(raw) - 9)):
                length = struct.unpack_from('<I', raw, i)[0]
                if (0 < length < 64
                        and struct.unpack_from('<I', raw, i + 4)[0] == 0
                        and 65 <= raw[i + 8] <= 90):
                    found = i
                    break
            if found != -1:
                r.seek(found)

            self.abilities = [a for a in [r.str() for _ in range(6)] if _valid_str(a)]
            self.equipment = [s for s in [r.str() for _ in range(4)] if _valid_str(s)]

            self.passive_abilities = []
            self.passive_tiers = {}
            self.disorders = []
            first = r.str()
            if _valid_str(first):
                self.passive_abilities.append(first)
            for _ in range(13):
                if r.remaining() < 12:
                    break
                flag = r.u32()
                if flag == 0:
                    break
                p = r.str()
                if _valid_str(p):
                    self.passive_abilities.append(p)

        self.mutations = visual_display_names
        self.mutation_chip_items = [(text, tip) for text, tip, is_def in visual_items if not is_def]
        self.defects = defect_display_names
        self.defect_chip_items = [(text, tip) for text, tip, is_def in visual_items if is_def]

        # Extract age from creation_day stored near the end of the blob
        if current_day is not None:
            try:
                eternal_youth = any(d.lower() == "eternalyouth" for d in (getattr(self, "disorders", None) or []))
                creation_day_candidates: list[int] = []
                for offset_from_end in [103, 102, 104, 101, 105, 100, 106, 107, 108, 109, 110]:
                    pos = len(raw) - offset_from_end
                    if pos + 4 > len(raw) or pos < 0:
                        continue
                    creation_day = struct.unpack_from('<I', raw, pos)[0]
                    if 0 <= creation_day <= current_day:
                        creation_day_candidates.append(creation_day)
                self.age = _choose_age_from_creation_days(current_day, creation_day_candidates, eternal_youth)
            except Exception:
                logger.debug("Cat %s: age extraction failed", cat_key, exc_info=True)

        self.parsed_age = self.age

        # Extract class name from a fixed offset before blob end.
        # The class string ends exactly 115 bytes before the blob end
        # (stored as u32 length + u32 zero-pad + UTF-8 class name).
        self.cat_class: str = ""
        self.class_stat_mods: dict[str, int] = {}
        try:
            class_str_end = len(raw) - _CLASS_STRING_TAIL_OFFSET
            for class_len in range(3, 30):
                prefix_pos = class_str_end - class_len - 8
                if prefix_pos < 0:
                    break
                length = struct.unpack_from('<I', raw, prefix_pos)[0]
                zero = struct.unpack_from('<I', raw, prefix_pos + 4)[0]
                if length == class_len and zero == 0:
                    class_name = raw[prefix_pos + 8:prefix_pos + 8 + class_len].decode('utf-8', errors='replace')
                    if class_name != "Colorless":
                        self.cat_class = class_name
                        self.class_stat_mods = _CLASS_STAT_MODS.get(class_name, {})
                    break
        except Exception:
            logger.debug("Cat %s: class extraction failed", cat_key, exc_info=True)

        # Death day: an i64 at offset +8 from creation_day (len(raw) - 95).
        # Value of -1 means alive; a non-negative value is the day the cat died.
        self.death_day: Optional[int] = None
        try:
            dd_pos = len(raw) - 95
            if dd_pos >= 0 and dd_pos + 8 <= len(raw):
                dd = struct.unpack_from('<q', raw, dd_pos)[0]
                max_day = current_day if current_day is not None else 100000
                if 0 <= dd <= max_day:
                    self.death_day = dd
        except Exception:
            logger.debug("Cat %s: death_day extraction failed", cat_key, exc_info=True)

        # Dead cats that still appear in house_info are functionally gone.
        if self.death_day is not None and self.status == "In House":
            self.status = "Gone"

        # Derive sexuality string from the raw float at personality_anchor+40.
        if _sexuality_raw is None or _sexuality_raw < _SEXUALITY_BI_THRESHOLD:
            self.sexuality: str = "straight"
        elif _sexuality_raw >= _SEXUALITY_GAY_THRESHOLD:
            self.sexuality = "gay"
        else:
            self.sexuality = "bi"
        self.parsed_sexuality = self.sexuality

    # ── Display helpers ────────────────────────────────────────────────────

    @property
    def is_dead(self) -> bool:
        return self.death_day is not None

    @property
    def room_display(self) -> str:
        if not self.room or self.room == "Adventure":
            return self.room or ""
        return ROOM_DISPLAY.get(self.room, self.room)

    @property
    def gender_display(self) -> str:
        g = (self.gender or "").strip().lower()
        if g.startswith("male"):   return "M"
        if g.startswith("female"): return "F"
        return "?"

    @property
    def can_move(self) -> bool:
        return self.status == "In House"

    @property
    def has_adventured(self) -> bool:
        """Return True if this cat has likely been on at least one adventure.

        Checks for positive ``stat_mod`` values (per-stat int32 deltas written
        by adventure leveling) AND 4+ abilities (cats gain abilities through
        adventure leveling; freshly hatched cats have 2-3).

        Positive ``stat_mod`` alone is ambiguous — nightly cat fights also
        write positive values.  Requiring 4+ abilities eliminates nearly all
        fight-club false positives: across ~13K cats in test saves, only 6
        cats with 4+ abilities had zero stat gains.  See GitHub issue #81.

        If ``not_adventured_override`` is set, this returns False regardless.
        """
        if getattr(self, "not_adventured_override", False):
            return False
        stat_mod = getattr(self, "stat_mod", None) or []
        has_stat_gains = any(int(x) > 0 for x in stat_mod)
        if not has_stat_gains:
            return False
        return len(getattr(self, "abilities", None) or []) >= 4

    @property
    def short_name(self) -> str:
        """First word of name for compact displays."""
        return self.name.split()[0] if self.name else "?"

    def get_effective_texture(self, slot: str) -> Optional[int]:
        """Get effective texture ID for a body part slot, using variant as fallback.

        Variant textures represent the base/default limb when no mutation is present.
        If the primary texture is 0 or unset, falls back to the variant slot.
        """
        primary = self.visual_mutation_slots.get(slot)
        if primary and primary != 0:
            return primary
        variant_slot = f"{slot}_variant"
        variant = getattr(self, 'visual_mutation_variant_slots', {}).get(variant_slot)
        if variant and variant != 0:
            return variant
        return primary
