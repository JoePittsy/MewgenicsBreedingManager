"""Mutation-planner trait helpers shared by the Perfect 7 and Mutation planner views."""
from typing import Optional, Sequence

from PySide6.QtGui import QColor

from save_parser import Cat

from mewgenics.utils.abilities import (
    _cat_has_trait, _planner_trait_display_name, _planner_trait_name_palette,
)
from mewgenics import theme
from mewgenics.utils.styling import _blend_qcolor


def _planner_trait_color(ratio: float) -> QColor:
    """Return a quiet ground tint for mutation-planner trait coverage.

    Wanted traits lean sage (good), unwanted ones lean brick (bad); a zero
    ratio stays on the raised neutral ground.
    """
    ratio = max(-1.0, min(1.0, float(ratio)))
    neutral = QColor(theme.N3)
    if ratio > 0:
        return _blend_qcolor(neutral, QColor(theme.GOOD), 0.14 + 0.30 * min(ratio, 1.0))
    if ratio < 0:
        return _blend_qcolor(neutral, QColor(theme.BAD), 0.18 + 0.30 * min(abs(ratio), 1.0))
    return neutral


def _planner_trait_style(ratio: float, *, alpha: int = 150) -> str:
    color = _planner_trait_color(ratio)
    color.setAlpha(max(0, min(255, int(alpha))))
    return (
        f"background-color: rgba({color.red()},{color.green()},{color.blue()},{color.alpha()});"
        f"color:{theme.T0}; border:none; border-radius:3px; padding:1px 4px;"
    )


def _coverage_color(coverage: float) -> QColor:
    """Text colour for a 'sevens covered' value out of 7."""
    value = float(coverage)
    if value >= 6.0:
        return QColor(theme.GOOD)
    if value >= 4.5:
        return QColor(theme.WARN)
    return QColor(theme.T2)


def _risk_color(risk: float) -> QColor:
    """Text colour for an inbreeding-risk percentage."""
    value = float(risk)
    if value >= 50:
        return QColor(theme.BAD)
    if value >= 20:
        return QColor(theme.WARN)
    return QColor(theme.GOOD)


_TRAIT_LEVEL_TEXT = {
    "low": theme.GOOD,
    "not": theme.GOOD,
    "low to average": theme.GOOD,
    "not to slightly": theme.GOOD,
    "slightly to moderately": theme.GOOD,
    "average": theme.T1,
    "slightly": theme.T1,
    "average to high": theme.WARN,
    "moderately to highly": theme.WARN,
    "high": theme.BAD,
    "moderately": theme.BAD,
    "highly": theme.BAD,
    "extremely": theme.BAD,
}


def _trait_level_text_color(label: str) -> QColor:
    """Text colour for an aggression / libido / inbredness level word.

    Same reading as the old filled cells (low is safe, high is risky), but as
    coloured text on the normal ground.
    """
    return QColor(_TRAIT_LEVEL_TEXT.get(str(label or "").strip().lower(), theme.T3))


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
