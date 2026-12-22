"""Shared constants and small string/key helpers for the save parser."""

from __future__ import annotations

import re
from typing import Optional


# ── Helpers ───────────────────────────────────────────────────────────────────

_JUNK_STRINGS = frozenset({"none", "null", "", "defaultmove", "default_move"})
_IDENT_RE = re.compile(r'^[A-Za-z_][A-Za-z0-9_]*$')

STAT_NAMES = ["STR", "DEX", "CON", "INT", "SPD", "CHA", "LCK"]

ROOM_DISPLAY = {
    "Floor1_Large":   "1st FL L",
    "Floor1_Small":   "1st FL R",
    "Floor2_Small":   "2nd FL L",
    "Floor2_Large":   "2nd FL R",
    "Attic":          "Attic",
}

ROOM_KEYS = tuple(ROOM_DISPLAY.keys())

FURNITURE_ROOM_STAT_KEYS = ("Appeal", "Comfort", "Stimulation", "Health", "Evolution")
FURNITURE_ROOM_STAT_LABELS = {
    "Appeal": "Appeal",
    "Comfort": "Comfort",
    "Stimulation": "Stimulation",
    "Health": "Health",
    "Evolution": "Mutation",
}

EXCEPTIONAL_SUM_THRESHOLD = 40
DONATION_SUM_THRESHOLD = 34
DONATION_MAX_TOP_STAT = 6

# Sexuality thresholds for the raw [0.0, 1.0] float stored at personality_anchor+40.
# The float encodes same-sex attraction: ~0.0 = straight, ~0.5 = bisexual, ~1.0 = gay.
# These cutoffs are a best guess derived from one save file (2026-03-21) and may need
# adjustment if edge cases surface in other saves.
# Observed distribution: straight cluster 0.00-0.10, bi spread 0.13-0.90, gay cluster 0.90-1.00.
_SEXUALITY_BI_THRESHOLD  = 0.1   # raw value >= this → at least bi (below = straight)
_SEXUALITY_GAY_THRESHOLD = 0.9   # raw value >= this → gay


def _valid_str(s) -> bool:
    """Reject None, empty, and game filler strings like 'none' or 'defaultmove'."""
    return bool(s) and s.strip().lower() not in _JUNK_STRINGS


def _normalize_gender(raw_gender: Optional[str]) -> str:
    """
    Normalize save-data gender variants to app-level values:
      - maleX   -> "male"
      - femaleX -> "female"
      - spidercat (ditto-like) -> "?"
    """
    g = (raw_gender or "").strip().lower()
    if g.startswith("male"):
        return "male"
    if g.startswith("female"):
        return "female"
    if g == "spidercat":
        return "?"
    return "?"


def _pair_key_u64(a: int, b: int) -> tuple[int, int]:
    """Return a stable order for symmetric pedigree pair keys."""
    return (a, b) if a <= b else (b, a)
