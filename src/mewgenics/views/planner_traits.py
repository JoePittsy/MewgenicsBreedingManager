"""Mutation-planner trait helpers shared by the Perfect 7 and Mutation planner views."""
from typing import Optional, Sequence

from PySide6.QtGui import QColor

from save_parser import Cat

from mewgenics.utils.abilities import (
    _cat_has_trait, _planner_trait_display_name, _planner_trait_name_palette,
)
from mewgenics.utils.styling import _blend_qcolor


def _planner_trait_color(ratio: float) -> QColor:
    """Return a tint color for mutation-planner trait coverage."""
    ratio = max(-1.0, min(1.0, float(ratio)))
    neutral = QColor(36, 32, 26)
    positive_low = QColor(237, 174, 140)
    positive_high = QColor(147, 184, 111)
    negative = QColor(165, 75, 64)
    if ratio > 0:
        warm = _blend_qcolor(positive_low, positive_high, min(ratio, 1.0))
        return _blend_qcolor(neutral, warm, 0.28 + 0.58 * min(ratio, 1.0))
    if ratio < 0:
        return _blend_qcolor(neutral, negative, 0.36 + 0.54 * min(abs(ratio), 1.0))
    return neutral


def _planner_trait_style(ratio: float, *, alpha: int = 150) -> str:
    color = _planner_trait_color(ratio)
    color.setAlpha(max(0, min(255, int(alpha))))
    border = QColor(color).lighter(135)
    border.setAlpha(max(0, min(255, int(alpha + 40))))
    return (
        f"background-color: rgba({color.red()},{color.green()},{color.blue()},{color.alpha()});"
        f"color:#efe8d9; border:1px solid rgba({border.red()},{border.green()},{border.blue()},{border.alpha()});"
        "border-radius:3px; padding:1px 4px;"
    )


def _planner_trait_name_colors(weight: float) -> tuple[QColor, Optional[QColor]]:
    fg_hex, bg_hex, _border_hex = _planner_trait_name_palette(weight)
    fg = QColor(fg_hex)
    bg = QColor(bg_hex) if bg_hex else None
    return fg, bg


def _planner_trait_tooltip(summary: dict, *, label: str = "Mutation planner") -> str:
    if not summary:
        return ""

    score = float(summary.get("score", 0.0))
    matches = list(summary.get("matches", []) or [])
    penalties = list(summary.get("penalties", []) or [])
    parts = [f"{label}: {score:+.1f}"]
    if matches:
        parts.append("Matches: " + ", ".join(matches[:4]) + ("..." if len(matches) > 4 else ""))
    if penalties:
        parts.append("Penalties: " + ", ".join(penalties[:4]) + ("..." if len(penalties) > 4 else ""))
    return "\n".join(parts)


def _planner_trait_summary_for_cat(cat: 'Cat', traits: Sequence[dict]) -> dict:
    positive_score = 0.0
    negative_score = 0.0
    max_score = 0.0
    matches: list[str] = []
    penalties: list[str] = []

    for trait in traits:
        category = str(trait.get("category", "")).strip()
        key = str(trait.get("key", "")).strip().lower()
        if not category or not key:
            continue

        weight = float(trait.get("weight", 0) or 0)
        if weight == 0:
            continue

        max_score += abs(weight)
        if not _cat_has_trait(cat, category, key):
            continue

        display = _planner_trait_display_name(str(trait.get("display") or key))
        if weight > 0:
            matches.append(display)
            positive_score += weight
        else:
            penalties.append(display)
            negative_score += abs(weight)

    net_score = positive_score - negative_score
    ratio = net_score / max(1.0, max_score)
    return {
        "score": net_score,
        "ratio": ratio,
        "positive": positive_score,
        "negative": negative_score,
        "matches": matches,
        "penalties": penalties,
        "max": max_score,
    }


def _planner_trait_summary_for_pair(cat_a: 'Cat', cat_b: 'Cat', traits: Sequence[dict]) -> dict:
    score = 0.0
    max_score = 0.0
    matches: list[str] = []
    penalties: list[str] = []

    for trait in traits:
        category = str(trait.get("category", "")).strip()
        key = str(trait.get("key", "")).strip().lower()
        if not category or not key:
            continue

        weight = float(trait.get("weight", 0) or 0)
        if weight == 0:
            continue

        scale = weight / 10.0
        max_score += abs(scale) * 7.5

        a_has = _cat_has_trait(cat_a, category, key)
        b_has = _cat_has_trait(cat_b, category, key)
        if not (a_has or b_has):
            continue

        display = _planner_trait_display_name(str(trait.get("display") or key))
        if weight > 0:
            matches.append(display)
        else:
            penalties.append(display)

        score += scale * 5.0
        if a_has and b_has:
            score += scale * 2.5

    ratio = score / max(1.0, max_score)
    return {
        "score": score,
        "ratio": ratio,
        "matches": matches,
        "penalties": penalties,
        "max": max_score,
    }
