"""Suggest an adventure class for a cat from its stats and the game's class data.

A class's fit for a cat is the sum of the cat's stats, after the class's own
stat modifiers, over the stats that class grows on level-up (``levelup_stats``
in ``data/classes/*.gon``). Those are taken as the stats the class relies on.
Stats are ``Cat.total_stats``: base + fight/level gains + mutations and
birth defects. Classes that level every stat (Jester, Colorless) have no
preference and are not suggested.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable, Mapping, Optional

from save_parser import all_class_levelup_stats, get_class_stat_mods

BASE_CLASSES: tuple[str, ...] = ("Fighter", "Hunter", "Mage", "Medic", "Tank", "Thief")
_NEVER_SUGGESTED = frozenset({"Jester", "Colorless"})


@dataclass(frozen=True)
class ClassFit:
    name: str
    score: int
    levelup_stats: tuple[str, ...]
    stats: Mapping[str, int]  # cat's stats with this class's modifiers applied


def available_classes(cats: Iterable[object]) -> list[str]:
    """Base classes, plus any advanced class already used by a cat in the save.

    The save doesn't say which advanced classes are unlocked; a cat that has
    one proves it is.
    """
    known = all_class_levelup_stats()
    seen = {getattr(c, "cat_class", "") or "" for c in cats}
    extra = sorted(
        name for name in seen
        if name and name not in BASE_CLASSES and name not in _NEVER_SUGGESTED and name in known
    )
    return [name for name in BASE_CLASSES if name in known] + extra


def class_fits(stats: Mapping[str, int], classes: Iterable[str]) -> list[ClassFit]:
    """Score each class for these stats, best first (ties keep ``classes`` order)."""
    known = all_class_levelup_stats()
    fits: list[ClassFit] = []
    for name in classes:
        levelup = known.get(name)
        if not levelup or name in _NEVER_SUGGESTED:
            continue
        mods = get_class_stat_mods(name)
        modded = {stat: int(value) + int(mods.get(stat, 0)) for stat, value in stats.items()}
        score = sum(modded.get(stat, 0) for stat in levelup)
        fits.append(ClassFit(name, score, tuple(levelup), modded))
    fits.sort(key=lambda fit: -fit.score)  # stable: ties keep input order
    return fits


def best_class(stats: Mapping[str, int], classes: Iterable[str]) -> Optional[ClassFit]:
    fits = class_fits(stats, classes)
    return fits[0] if fits else None


def class_fit_tooltip(fits: list[ClassFit], limit: int = 3) -> str:
    """Multi-line tooltip text for the top ``limit`` fits."""
    lines = ["Best class fits (stats after class bonuses):"]
    for fit in fits[:limit]:
        parts = ", ".join(f"{stat} {fit.stats.get(stat, 0)}" for stat in fit.levelup_stats)
        lines.append(f"{fit.name}  {fit.score}   ({parts})")
    lines.append("")
    lines.append("Score = the class's three level-up stats, after mutations and class bonuses.")
    return "\n".join(lines)


@dataclass(frozen=True)
class PartySlot:
    cat: object
    fit: ClassFit


def suggest_party(
    cats: Iterable[object],
    classes: Iterable[str],
    size: int = 4,
    stats_of=lambda cat: cat.total_stats,
) -> list[PartySlot]:
    """Pick up to ``size`` cats and give each a different class, maximising total fit.

    Exact: dynamic programming over the set of classes used so far, so it
    scales with the number of cats rather than with every possible party.
    With fewer cats or classes than ``size``, returns as large a party as possible.
    Ties keep the earlier cat in ``cats`` and the earlier class in ``classes``.
    """
    class_list = [name for name in classes if name in all_class_levelup_stats()
                  and name not in _NEVER_SUGGESTED]
    if size <= 0 or not class_list:
        return []

    # best[mask] = (total score, assignment tuple of (cat index, class index))
    best: dict[int, tuple[int, tuple[tuple[int, int], ...]]] = {0: (0, ())}
    cat_list = list(cats)
    for ci, cat in enumerate(cat_list):
        fits = {fit.name: fit for fit in class_fits(stats_of(cat), class_list)}
        nxt = dict(best)
        for mask, (score, assign) in best.items():
            if len(assign) >= size:
                continue
            for k, name in enumerate(class_list):
                bit = 1 << k
                if mask & bit or name not in fits:
                    continue
                cand = (score + fits[name].score, assign + ((ci, k),))
                cur = nxt.get(mask | bit)
                if cur is None or cand[0] > cur[0]:
                    nxt[mask | bit] = cand
        best = nxt

    biggest = max(len(assign) for _, assign in best.values())
    # Highest score among the largest parties; first-found wins ties (dicts keep order).
    _, assign = max(
        (entry for entry in best.values() if len(entry[1]) == biggest),
        key=lambda entry: entry[0],
    )
    slots = []
    for ci, k in sorted(assign):
        fit = next(f for f in class_fits(stats_of(cat_list[ci]), [class_list[k]]))
        slots.append(PartySlot(cat_list[ci], fit))
    return slots
