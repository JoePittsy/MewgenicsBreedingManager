"""
Save parser and core data model for Mewgenics Breeding Manager.

Extracted from mewgenics_manager.py to enable independent testing and
separation of parsing/genetics logic from the Qt UI.

This package was split out of the former single ``save_parser.py`` module.
Every name that module defined is still importable from ``save_parser``.
Submodules:

- ``constants``         shared constants and tiny helpers
- ``binary_reader``     ``BinaryReader``
- ``furniture``         furniture dataclasses and room summaries
- ``visual_mutations``  stateless visual-mutation helpers
- ``game_data``         GPAK parsing, ``GameData``, class stat / level-up tables
- ``cat``               the ``Cat`` model
- ``kinship``           ancestry, kinship / COI and risk math, ``can_breed``
- ``save_file``         ``parse_save``, ``SaveData``, save-db helpers

The visual-mutation lookup state (``_VISUAL_MUT_DATA``,
``_GLOBALLY_AMBIGUOUS_MUTATION_NAMES``) and every function that reads or
rebinds it stay in this module, because tests patch them with
``monkeypatch.setattr(save_parser, ...)`` and ``set_visual_mut_data`` rebinds
them with ``global``. ``Cat`` reaches the readers through this module at call
time. The class tables (``_CLASS_STAT_MODS``, ``_CLASS_LEVELUP_STATS``) are only
ever mutated in place, so the dicts re-exported here are the same objects the
readers in ``game_data`` and ``cat`` use.
"""

from __future__ import annotations

import logging
import os
import re

from visual_mutation_catalog import load_visual_mutation_names, VISUAL_MUTATION_NAMES

from .constants import (
    DONATION_MAX_TOP_STAT,
    DONATION_SUM_THRESHOLD,
    EXCEPTIONAL_SUM_THRESHOLD,
    FURNITURE_ROOM_STAT_KEYS,
    FURNITURE_ROOM_STAT_LABELS,
    ROOM_DISPLAY,
    ROOM_KEYS,
    STAT_NAMES,
    _IDENT_RE,
    _JUNK_STRINGS,
    _SEXUALITY_BI_THRESHOLD,
    _SEXUALITY_GAY_THRESHOLD,
    _normalize_gender,
    _pair_key_u64,
    _valid_str,
)
from .binary_reader import BinaryReader
from .furniture import (
    FurnitureDefinition,
    FurnitureItem,
    FurnitureRoomSummary,
    _format_furniture_effect_value,
    build_furniture_room_summaries,
    summarize_furniture_room,
)
from .visual_mutations import (
    _MUTATION_STAT_ALIASES,
    _MUTATION_STAT_RE,
    _VISUAL_MUTATION_FIELDS,
    _VISUAL_MUTATION_PART_LABELS,
    _VISUAL_MUTATION_VARIANT_FIELDS,
    _appearance_group_names,
    _appearance_preview_text,
    _inheritance_candidates,
    _is_synthetic_visual_mutation_name,
    _mutation_stat_bonus_from_entries,
    _parse_mutation_stat_delta,
    _stimulation_inheritance_weight,
)
from .game_data import (
    GameData,
    _CLASS_GON_FILES,
    _CLASS_LEVELUP_STATS,
    _CLASS_STAT_MODS,
    _GON_STAT_KEY_TO_NAME,
    _STAT_LABELS,
    _coerce_furniture_value,
    _coerce_game_tag_definition_value,
    _extract_primary_language_text,
    _iter_gon_blocks,
    _load_class_levelup_stats,
    _load_class_stat_mods,
    _load_gpak_csv_strings,
    _load_gpak_text_strings,
    _looks_like_game_tag_resource,
    _parse_class_levelup_stats_gon,
    _parse_class_stat_mods_gon,
    _parse_furniture_gon,
    _parse_game_tag_csv,
    _parse_game_tag_gon,
    _parse_game_tag_resource,
    _parse_mutation_gon,
    _parse_swf_symbol_names,
    _resolve_game_string,
    _swf_rect_size,
    all_class_levelup_stats,
    get_class_levelup_stats,
    get_class_stat_mods,
    set_class_levelup_stats,
    set_class_stat_mods,
)
from .cat import (
    Cat,
    _CLASS_STRING_TAIL_OFFSET,
    _choose_age_from_creation_days,
    _read_db_key_candidates,
)
from .kinship import (
    _KINSHIP_CYCLE,
    _MIN_CONTRIB,
    _ancestor_contributions,
    _ancestor_depths,
    _ancestor_paths,
    _build_ancestor_contribs_batch,
    _build_ancestor_paths_batch,
    _coi_from_contribs,
    _combined_malady_chance,
    _is_hater_pair,
    _kinship,
    apply_pedigree_inbreeding,
    _malady_breakdown,
    _raw_coi_from_paths,
    can_breed,
    find_common_ancestors,
    get_all_ancestors,
    get_grandparents,
    get_parents,
    kinship_coi,
    raw_coi,
    risk_percent,
    shared_ancestor_counts,
)
from .save_file import (
    SaveData,
    _break_pedigree_cycles,
    _get_adventure_keys,
    _get_furniture_items,
    _get_house_info,
    _get_unlocked_house_rooms,
    _parse_furniture_entry,
    _parse_pedigree,
    _parse_pedigree_tables,
    _read_parallel_hash_table,
    _resolve_parent_uids,
    _scan_blob_for_parent_uids,
    find_save_files,
    parse_save,
)

logger = logging.getLogger("mewgenics.parser")


# ── Visual mutation lookup state ──────────────────────────────────────────────

# Populated at runtime via set_visual_mut_data() from the main module.
_VISUAL_MUT_DATA: dict[str, dict[int, tuple[str, str, str, bool]]] = {}

# Mutation names that map to multiple body parts in the catalog — these must
# always be disambiguated with a slot label even when a cat only has one.
_name_to_parts: dict[str, set[str]] = {}
for (_cat_part, _mid), _mname in VISUAL_MUTATION_NAMES.items():
    _name_to_parts.setdefault(_mname, set()).add(_cat_part)
_GLOBALLY_AMBIGUOUS_MUTATION_NAMES: frozenset[str] = frozenset(
    n for n, parts in _name_to_parts.items() if len(parts) > 1
)
del _name_to_parts, _cat_part, _mid, _mname


def set_visual_mut_data(data: dict[str, dict[int, tuple[str, str, str, bool]]]):
    """Update the visual mutation lookup data (called after gpak loading)."""
    global _VISUAL_MUT_DATA, _GLOBALLY_AMBIGUOUS_MUTATION_NAMES
    _VISUAL_MUT_DATA = data
    # Extend ambiguous set with GPAK names that appear across categories
    gpak_name_cats: dict[str, set[str]] = {}
    for category, muts in data.items():
        for mid, (name, _desc, *_rest) in muts.items():
            name = str(name).strip()
            if name:
                gpak_name_cats.setdefault(name, set()).add(category)
    gpak_ambiguous = frozenset(n for n, cats in gpak_name_cats.items() if len(cats) > 1)
    _GLOBALLY_AMBIGUOUS_MUTATION_NAMES = _GLOBALLY_AMBIGUOUS_MUTATION_NAMES | gpak_ambiguous


def _read_visual_mutation_entries(table: list[int]) -> list[dict[str, object]]:
    fallback_names = load_visual_mutation_names()
    verbose_logs = os.environ.get("MEWGENICS_VERBOSE_PARSER", "").strip().lower() in {"1", "true", "yes", "on"}
    entries: list[dict[str, object]] = []
    for slot_key, table_index, group_key, gpak_category, fallback_part, slot_label in _VISUAL_MUTATION_FIELDS:
        mutation_id = table[table_index] if table_index < len(table) else 0
        if mutation_id in (0, 0xFFFF_FFFF):
            continue

        part_label = _VISUAL_MUTATION_PART_LABELS.get(group_key, slot_label)
        # Sentinel "missing part" is always a defect. Range heuristic
        # (700–706) is only used as a fallback when the GPAK data for
        # this mutation does not carry an explicit `tag birth_defect`
        # marker — GPAK is authoritative otherwise. See issue #93: some
        # 700-range mutations are normal variants, not defects.
        is_sentinel_missing = (mutation_id == 0xFFFF_FFFE)
        is_defect = is_sentinel_missing
        display_name = ""
        detail = ""
        gon_stats = ""
        source = "generic"
        defect_source = "sentinel" if is_sentinel_missing else "none"
        catalog_name = fallback_names.get((fallback_part, mutation_id))
        gpak_info = _VISUAL_MUT_DATA.get(gpak_category, {}).get(mutation_id)
        # Skip base/default part IDs — real mutations have gpak_info or a
        # catalog entry, or the special "missing part" sentinel. Low IDs
        # (< 300) without a lookup are the cat's base sprite selection,
        # not a mutation, and must not appear in the mutation chip list.
        if gpak_info is None and catalog_name is None and mutation_id != 0xFFFF_FFFE:
            continue
        if gpak_info:
            # Tolerate 2-, 3-, or 4-tuple GPAK info for back-compat with tests.
            # Full tuple is (raw_name, stat_desc, gon_stats, is_birth_defect).
            _gi = tuple(gpak_info)
            raw_name = _gi[0] if len(_gi) >= 1 else ""
            stat_desc = _gi[1] if len(_gi) >= 2 else ""
            gon_stats = _gi[2] if len(_gi) >= 3 else ""
            if len(_gi) >= 4:
                # GPAK is authoritative: trust its birth_defect tag.
                if bool(_gi[3]):
                    is_defect = True
                    defect_source = "gpak"
            elif not is_sentinel_missing and 700 <= mutation_id <= 706:
                # Legacy 3-tuple GPAK entry — fall back to the range heuristic.
                is_defect = True
                defect_source = "range_fallback_gpak3tuple"
            raw_name = str(raw_name).strip()
            detail = str(stat_desc).strip()
            if raw_name and not re.match(r'^Mutation \d+$', raw_name):
                display_name = raw_name
                source = f"gpak:{gpak_category}"
            elif catalog_name:
                display_name = str(catalog_name).strip()
                source = f"catalog:{fallback_part}"
            else:
                base = f"{part_label} Mutation"
                display_name = f"{base} {stat_desc}" if stat_desc else base
                source = f"generic:{gpak_category}"
        elif not is_sentinel_missing and 700 <= mutation_id <= 706:
            # No GPAK data at all — use the range heuristic as a best guess.
            is_defect = True
            defect_source = "range_fallback_no_gpak"
            if catalog_name:
                display_name = str(catalog_name).strip()
                source = f"catalog:{fallback_part}"
        elif catalog_name:
            display_name = str(catalog_name).strip()
            source = f"catalog:{fallback_part}"
        else:
            if mutation_id == 0xFFFF_FFFE:
                display_name = f"No {part_label}"
            else:
                display_name = f"{part_label} {mutation_id}"

        if is_defect:
            # Defects are shown in-game as part-level defect labels.
            display_name = f"{part_label} Birth Defect"

        display_name = str(display_name).strip() or f"{slot_label} {mutation_id}"
        if logger.isEnabledFor(logging.DEBUG) and (verbose_logs or not _is_synthetic_visual_mutation_name(display_name, part_label, slot_label, mutation_id)):
            logger.debug(
                "visual mutation slot=%s table_index=%s mutation_id=%s gpak_category=%s source=%s defect=%s defect_source=%s name=%s detail=%s",
                slot_key,
                table_index,
                mutation_id,
                gpak_category,
                source,
                is_defect,
                defect_source,
                display_name,
                detail,
            )
        if is_defect:
            # Always log defect detections at INFO so uploaded user logs
            # show exactly which mutation was flagged and why. Cheap —
            # most cats have 0–2 defects.
            logger.info(
                "defect detected slot=%s mutation_id=%s gpak_category=%s defect_source=%s name=%s",
                slot_key, mutation_id, gpak_category, defect_source, display_name,
            )
        entries.append({
            "slot_key": slot_key,
            "slot_label": slot_label,
            "group_key": group_key,
            "part_label": part_label,
            "mutation_id": mutation_id,
            "name": display_name,
            "detail": str(detail).strip(),
            "gon_stats": str(gon_stats).strip(),
            "is_defect": is_defect,
        })
    return entries


def _visual_mutation_chip_items(entries: list[dict[str, object]]) -> list[tuple[str, str, bool]]:
    """Return [(display_text, tooltip, is_defect), ...] from visual mutation entries."""
    grouped: dict[tuple[str, int], list[dict[str, object]]] = {}
    order: list[tuple[str, int]] = []
    for entry in entries:
        key = (str(entry["group_key"]), int(entry["mutation_id"]))
        if key not in grouped:
            grouped[key] = []
            order.append(key)
        grouped[key].append(entry)

    groups: list[dict[str, object]] = []
    for key in order:
        items = grouped[key]
        slot_labels = [str(item["slot_label"]) for item in items]
        name = str(items[0]["name"])
        mutation_id = int(items[0]["mutation_id"])
        part_label = str(items[0]["part_label"])
        detail = str(items[0]["detail"]).strip()
        gon_stats = str(items[0].get("gon_stats") or "").strip()
        is_defect = bool(items[0].get("is_defect", False))
        title_label = part_label if len(slot_labels) > 1 else str(items[0]["slot_label"])
        kind = "Birth Defect" if is_defect else "Mutation"
        id_str = "-2" if mutation_id == 0xFFFF_FFFE else str(mutation_id)
        tooltip = f"{title_label} {kind} (ID {id_str})\n{name}"
        if detail and detail not in name:
            tooltip = f"{tooltip}\n{detail}"
        # Show raw stat bonus from GON data if different from the display text
        if gon_stats and gon_stats != detail:
            tooltip = f"{tooltip}\n{gon_stats}"
        if len(slot_labels) > 1:
            tooltip = f"{tooltip}\nAffects: {', '.join(slot_labels)}"
        groups.append({
            "text": name,
            "tooltip": tooltip,
            "slot_labels": slot_labels,
            "is_defect": is_defect,
        })

    text_counts: dict[str, int] = {}
    for group in groups:
        text = str(group["text"])
        text_counts[text] = text_counts.get(text, 0) + 1

    chip_items: list[tuple[str, str, bool]] = []
    for group in groups:
        text = str(group["text"])
        if text_counts[text] > 1 or text in _GLOBALLY_AMBIGUOUS_MUTATION_NAMES:
            text = f"{text} ({' / '.join(group['slot_labels'])})"
        chip_items.append((text, str(group["tooltip"]), bool(group["is_defect"])))
    return chip_items
