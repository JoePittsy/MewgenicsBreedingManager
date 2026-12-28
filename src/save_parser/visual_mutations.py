"""Stateless visual-mutation helpers: slot tables, stat-delta parsing and
appearance/inheritance previews.

The runtime lookup state (``_VISUAL_MUT_DATA``,
``_GLOBALLY_AMBIGUOUS_MUTATION_NAMES``) and the functions that read it
(``set_visual_mut_data``, ``_read_visual_mutation_entries``,
``_visual_mutation_chip_items``) live in the package ``__init__`` so that
``monkeypatch.setattr(save_parser, ...)`` keeps affecting them.
"""

from __future__ import annotations

import re
from typing import TYPE_CHECKING

from .constants import STAT_NAMES

if TYPE_CHECKING:
    from .cat import Cat


# ── Visual mutation table ─────────────────────────────────────────────────────

_VISUAL_MUTATION_FIELDS = [
    ("fur", 0, "fur", "texture", "fur", "Fur"),
    ("body", 3, "body", "body", "body", "Body"),
    ("head", 8, "head", "head", "head", "Head"),
    ("tail", 13, "tail", "tail", "tail", "Tail"),
    ("leg_L", 18, "legs", "legs", "legs", "Left Leg"),
    ("leg_R", 23, "legs", "legs", "legs", "Right Leg"),
    ("arm_L", 28, "arms", "legs", "legs", "Left Arm"),
    ("arm_R", 33, "arms", "legs", "legs", "Right Arm"),
    ("eye_L", 38, "eyes", "eyes", "eyes", "Left Eye"),
    ("eye_R", 43, "eyes", "eyes", "eyes", "Right Eye"),
    ("eyebrow_L", 48, "eyebrows", "eyebrows", "eyebrows", "Left Eyebrow"),
    ("eyebrow_R", 53, "eyebrows", "eyebrows", "eyebrows", "Right Eyebrow"),
    ("ear_L", 58, "ears", "ears", "ears", "Left Ear"),
    ("ear_R", 63, "ears", "ears", "ears", "Right Ear"),
    ("mouth", 68, "mouth", "mouth", "mouth", "Mouth"),
]

_VISUAL_MUTATION_VARIANT_FIELDS = [
    ("fur_variant",      4,  "fur",      "texture_variant", "fur",      "Fur Variant"),
    ("body_variant",     9,  "body",     "body_variant",    "body",     "Body Variant"),
    ("head_variant",    14,  "head",     "head_variant",    "head",     "Head Variant"),
    ("tail_variant",    19,  "tail",     "tail_variant",    "tail",     "Tail Variant"),
    ("leg_L_variant",   24,  "legs",     "legs_variant",    "legs",     "Left Leg Variant"),
    ("leg_R_variant",   29,  "legs",     "legs_variant",    "legs",     "Right Leg Variant"),
    ("arm_L_variant",   34,  "arms",     "legs_variant",    "legs",     "Left Arm Variant"),
    ("arm_R_variant",   39,  "arms",     "legs_variant",    "legs",     "Right Arm Variant"),
    ("eye_L_variant",   44,  "eyes",     "eyes_variant",    "eyes",     "Left Eye Variant"),
    ("eye_R_variant",   49,  "eyes",     "eyes_variant",    "eyes",     "Right Eye Variant"),
    ("eyebrow_L_variant", 54, "eyebrows", "eyebrows_variant", "eyebrows", "Left Eyebrow Variant"),
    ("eyebrow_R_variant", 59, "eyebrows", "eyebrows_variant", "eyebrows", "Right Eyebrow Variant"),
    ("ear_L_variant",   64,  "ears",     "ears_variant",    "ears",     "Left Ear Variant"),
    ("ear_R_variant",   69,  "ears",     "ears_variant",    "ears",     "Right Ear Variant"),
]

_VISUAL_MUTATION_PART_LABELS = {
    "fur": "Fur",
    "body": "Body",
    "head": "Head",
    "tail": "Tail",
    "legs": "Leg",
    "arms": "Arm",
    "eyes": "Eye",
    "eyebrows": "Eyebrow",
    "ears": "Ear",
    "mouth": "Mouth",
}


# Regex used to extract per-stat deltas from a mutation/defect detail string
# like "+1 LCK", "-1 SPD, +2 LCK" or "+2 CON, -1 DEX". Only the 7 core stats
# are recognized — things like "+1 Range" or "+1 Charge" are deliberately
# ignored because they don't feed into the Total Stats sum.
_MUTATION_STAT_ALIASES: dict[str, str] = {
    "STR": "STR", "STRENGTH": "STR",
    "DEX": "DEX", "DEXTERITY": "DEX",
    "CON": "CON", "CONSTITUTION": "CON",
    "INT": "INT", "INTELLIGENCE": "INT",
    "SPD": "SPD", "SPEED": "SPD",
    "CHA": "CHA", "CHARISMA": "CHA",
    "LCK": "LCK", "LUCK": "LCK",
}
_MUTATION_STAT_RE = re.compile(
    r"(?P<sign>[+-])\s*(?P<value>\d+)\s*"
    r"(?P<label>" + "|".join(sorted(_MUTATION_STAT_ALIASES, key=len, reverse=True)) + r")\b",
    re.IGNORECASE,
)


def _parse_mutation_stat_delta(detail: str) -> dict[str, int]:
    """Parse stat deltas from a mutation/defect detail string.

    Returns {stat: delta} with stat ∈ STAT_NAMES. Non-stat effects such as
    "+1 Range", "+1 Reach" or free-form text are ignored. Examples::

        '+1 LCK'            -> {'LCK': 1}
        '-1 SPD, +2 LCK'    -> {'SPD': -1, 'LCK': 2}
        '+1 Range'          -> {}
    """
    if not detail:
        return {}
    deltas: dict[str, int] = {}
    for match in _MUTATION_STAT_RE.finditer(str(detail)):
        key = _MUTATION_STAT_ALIASES.get(match.group("label").upper())
        if not key:
            continue
        try:
            amount = int(match.group("sign") + match.group("value"))
        except Exception:
            continue
        deltas[key] = deltas.get(key, 0) + amount
    return deltas


def _mutation_stat_bonus_from_entries(entries: list[dict[str, object]]) -> dict[str, int]:
    """Sum mutation stat deltas across all unique visual mutations.

    Paired body parts (e.g. ``arm_L`` + ``arm_R``) that share the same
    mutation id represent a single mutation affecting both slots and are
    therefore counted once, matching how the UI merges them into one chip.

    Stat deltas are preferentially extracted from ``gon_stats`` (raw GON
    block data like ``+1 CON``) rather than ``detail`` (the localized
    CSV description), because some mutations use non-stat phrasing in
    their description (e.g. "Start with +1 Bonus Attack") while the
    GON block still contains the actual stat field (e.g. ``con 1``).
    """
    bonus: dict[str, int] = {name: 0 for name in STAT_NAMES}
    seen: set[tuple[str, int]] = set()
    for entry in entries or []:
        key = (str(entry.get("group_key") or ""), int(entry.get("mutation_id") or 0))
        if key in seen:
            continue
        seen.add(key)
        # Prefer gon_stats (raw GON block data) over detail (CSV description)
        gon = str(entry.get("gon_stats") or "")
        deltas = _parse_mutation_stat_delta(gon) if gon else {}
        if not deltas:
            deltas = _parse_mutation_stat_delta(str(entry.get("detail") or ""))
        for stat, delta in deltas.items():
            bonus[stat] = bonus.get(stat, 0) + delta
    return bonus


def _is_synthetic_visual_mutation_name(display_name: str, part_label: str, slot_label: str, mutation_id: int) -> bool:
    """Return True when the resolved name is still just a generic fallback."""
    normalized = str(display_name or "").strip().casefold()
    if not normalized:
        return True

    part = str(part_label or "").strip()
    slot = str(slot_label or "").strip()
    candidates = {
        f"{part} {mutation_id}".casefold(),
        f"{slot} {mutation_id}".casefold(),
        f"{part} mutation".casefold(),
        f"{slot} mutation".casefold(),
        f"mutation {mutation_id}".casefold(),
        f"no {part}".casefold(),
        f"no {slot}".casefold(),
    }
    return normalized in candidates


def _appearance_group_names(cat: 'Cat', group_key: str) -> list[str]:
    entries = getattr(cat, "visual_mutation_entries", []) or []
    names: list[str] = []
    seen: set[str] = set()
    for entry in entries:
        if str(entry.get("group_key")) != group_key:
            continue
        name = str(entry.get("name", "")).strip()
        if name and name not in seen:
            seen.add(name)
            names.append(name)
    if names:
        return names
    if group_key in {"fur", "body", "head"}:
        return [f"Base {_VISUAL_MUTATION_PART_LABELS.get(group_key, group_key).title()}"]
    return []


def _appearance_preview_text(a_names: list[str], b_names: list[str]) -> str:
    if not a_names and not b_names:
        return "No distinct appearance data"
    a_text = " / ".join(a_names) if a_names else "Base"
    b_text = " / ".join(b_names) if b_names else "Base"
    if set(a_names) == set(b_names):
        return f"Likely {a_text}"
    return f"Probabilistic: {a_text} or {b_text}"


def _stimulation_inheritance_weight(stimulation: float) -> float:
    stim = float(stimulation)
    return (1.0 + 0.01 * stim) / (2.0 + 0.01 * stim)


def _inheritance_candidates(
    a_items: list[str],
    b_items: list[str],
    stimulation: float,
    display_fn=None,
) -> tuple[list[tuple[str, str]], float, float]:
    share_a = _stimulation_inheritance_weight(stimulation)
    share_b = 1.0 - share_a
    odds: dict[str, float] = {}
    tips: dict[str, list[str]] = {}

    def _add(items: list[str], share: float, source_name: str):
        if not items:
            return
        per_item = share / len(items)
        for raw in items:
            key = str(raw)
            odds[key] = odds.get(key, 0.0) + per_item
            tips.setdefault(key, []).append(f"{source_name}: {per_item * 100:.0f}%")

    _add(a_items, share_a, "Parent A")
    _add(b_items, share_b, "Parent B")

    ordered = sorted(odds.items(), key=lambda kv: (-kv[1], (display_fn(kv[0]) if display_fn else kv[0]).lower()))
    chips: list[tuple[str, str]] = []
    for key, prob in ordered:
        label = display_fn(key) if display_fn else key
        chips.append((f"{label} {prob * 100:.0f}%", "\n".join(tips.get(key, []))))
    return chips, share_a, share_b
