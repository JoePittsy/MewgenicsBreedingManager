"""Recommended actions: which cats to keep, send on an adventure or donate.

Pure logic (no Qt). Each cat in the house gets exactly one action, chosen in
this order:

1. **Keep for breeding**: marked Must Breed, an exceptional breeder, or one of
   very few cats holding a base 7 in some stat. Then, so the house never runs
   out of breeding stock, the best remaining cats by base stat total are kept
   until about a third of the house is kept, with at least two of each sex.
   Cats excluded from breeding are only kept when marked Must Breed.
2. **Send on an adventure**: the best party from the cats that can still go
   (same rules and class scoring as Fight Club's Suggest Party), leaving the
   keepers at home.
3. **Donate**: donation candidates by the user's donation thresholds.
4. **No action**: everyone else, with a short note (spare for adventures,
   already adventured, and so on).
"""
from __future__ import annotations

import math
import re
from dataclasses import dataclass, field
from typing import Callable, Iterable, Optional

from save_parser import STAT_NAMES
from mewgenics.utils.class_suggest import ClassFit, suggest_party

KEEP = "keep"
ADVENTURE = "adventure"
DONATE = "donate"
NO_ACTION = "none"
ACTIONS = (KEEP, ADVENTURE, DONATE, NO_ACTION)

# A base 7 counts as rare when at most this many cats in the house have it.
RARE_SEVEN_MAX = 2
# Keep at least this share of the house as breeding stock, and this many of each sex.
KEEP_SHARE = 1 / 3
KEEP_MIN = 4
KEEP_PER_SEX = 2


@dataclass
class Recommendation:
    cat: object
    action: str
    reasons: list[str] = field(default_factory=list)
    class_fit: Optional[ClassFit] = None

    @property
    def reason_text(self) -> str:
        return "; ".join(self.reasons)


def _base_sum(cat) -> int:
    return int(sum((cat.base_stats or {}).values()))


def _rare_sevens(house: list, rare_max: int) -> dict[str, int]:
    """Stats where only a few cats have a base 7, with how many do."""
    counts = {s: sum(1 for c in house if (c.base_stats or {}).get(s, 0) >= 7) for s in STAT_NAMES}
    return {s: n for s, n in counts.items() if 0 < n <= rare_max}


def _sex(cat) -> str:
    return str(getattr(cat, "gender_display", "?") or "?").strip().upper()[:1]


_DONATION_PHRASES = (
    (re.compile(r"top base stat (\d+) <= \d+"), r"best base stat is only \1"),
    (re.compile(r"base sum (\d+) <= \d+"), r"base stat total is only \1"),
    (re.compile(r"detailed score ([-+\d.]+) <= [-+\d.]+"), r"Detailed scoring score is \1"),
)


def _plain_donation_reason(reason: str) -> str:
    """Turn the threshold shorthand ("top base stat 6 <= 6") into a sentence."""
    text = reason
    for pattern, repl in _DONATION_PHRASES:
        text = pattern.sub(repl, text)
    text = text.replace(", ", "; ")
    return text[:1].upper() + text[1:]


def _seven_reason(stat: str, holders: int) -> str:
    if holders == 1:
        return f"Only cat with a 7 in {stat}"
    return f"One of {holders} cats with a 7 in {stat}"


def recommend_actions(
    cats: Iterable[object],
    accessible_keys: Iterable[int],
    classes: Iterable[str],
    *,
    is_exceptional: Callable[[object], bool],
    donation_reason: Callable[[object], Optional[str]],
    party_size: int = 4,
    rare_seven_max: int = RARE_SEVEN_MAX,
    keep_min: Optional[int] = None,
    keep_per_sex: int = KEEP_PER_SEX,
) -> list[Recommendation]:
    """One recommendation per cat in the house, in the order of ``ACTIONS``."""
    house = [c for c in cats if getattr(c, "status", "") == "In House"]
    accessible = set(accessible_keys)
    rare = _rare_sevens(house, rare_seven_max)
    by_key: dict[int, Recommendation] = {}

    # 1. Keep for breeding.
    for cat in house:
        reasons: list[str] = []
        if cat.must_breed:
            reasons.append("Marked must breed")
        if not cat.is_blacklisted:
            if is_exceptional(cat):
                reasons.append(f"Exceptional breeder (base sum {_base_sum(cat)})")
            for stat in STAT_NAMES:
                if stat in rare and (cat.base_stats or {}).get(stat, 0) >= 7:
                    reasons.append(_seven_reason(stat, rare[stat]))
        if reasons:
            by_key[cat.db_key] = Recommendation(cat, KEEP, reasons)

    # 1b. Breeding stock floor: best remaining cats by base stat total.
    target = keep_min if keep_min is not None else max(KEEP_MIN, math.ceil(len(house) * KEEP_SHARE))
    pool = sorted(
        (c for c in house if c.db_key not in by_key and not c.is_blacklisted),
        key=lambda c: (-_base_sum(c), (c.name or "").lower(), c.db_key),
    )

    def kept_breeders() -> list:
        return [r.cat for r in by_key.values() if not r.cat.is_blacklisted]

    def add_stock(cat, why: str):
        by_key[cat.db_key] = Recommendation(cat, KEEP, [why])
        pool.remove(cat)

    for sex, label in (("M", "male"), ("F", "female")):
        while sum(1 for c in kept_breeders() if _sex(c) == sex) < keep_per_sex:
            best = next((c for c in pool if _sex(c) == sex), None)
            if best is None:
                break
            add_stock(best, f"One of your best {label} breeders (base sum {_base_sum(best)})")
    while len(kept_breeders()) < target and pool:
        best = pool[0]
        add_stock(best, f"Breeding stock: among your best (base sum {_base_sum(best)})")

    # 2. Adventure party from the cats that can still go and aren't kept.
    def can_adventure(cat) -> bool:
        return cat.db_key in accessible and not cat.has_adventured

    candidates = [c for c in house if c.db_key not in by_key and can_adventure(c)]
    # Ties go to the cat with less to offer the breeding pool (and the result
    # doesn't depend on input order).
    candidates.sort(key=lambda c: (_base_sum(c), (c.name or "").lower(), c.db_key))
    for slot in suggest_party(candidates, classes, size=party_size):
        reasons = [f"Best fit as {slot.fit.name} (fit {slot.fit.score})"]
        if donation_reason(slot.cat):
            reasons.append("would otherwise be a donation candidate")
        by_key[slot.cat.db_key] = Recommendation(slot.cat, ADVENTURE, reasons, slot.fit)

    # 3. Donate / 4. no action.
    for cat in house:
        if cat.db_key in by_key:
            continue
        reason = donation_reason(cat)
        if reason:
            by_key[cat.db_key] = Recommendation(cat, DONATE, [_plain_donation_reason(reason)])
            continue
        if can_adventure(cat):
            note = "Spare for a later adventure"
        elif cat.has_adventured:
            note = "Has been on an adventure"
        else:
            note = "Not able to go on an adventure yet"
        if cat.is_blacklisted:
            note += "; excluded from breeding"
        by_key[cat.db_key] = Recommendation(cat, NO_ACTION, [note])

    order = {a: i for i, a in enumerate(ACTIONS)}
    return sorted(
        by_key.values(),
        key=lambda r: (order[r.action], -_base_sum(r.cat), (r.cat.name or "").lower()),
    )
