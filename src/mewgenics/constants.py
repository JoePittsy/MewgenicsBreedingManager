"""Colors, column indices, layout widths, and stylesheet constants."""
import re

from PySide6.QtGui import QColor

from mewgenics import theme as _theme

_IDENT_RE = re.compile(r'^[A-Za-z_][A-Za-z0-9_]*$')


def _blend_color(a: QColor, b: QColor, t: float) -> QColor:
    t = max(0.0, min(1.0, float(t)))
    return QColor(
        round(a.red() + (b.red() - a.red()) * t),
        round(a.green() + (b.green() - a.green()) * t),
        round(a.blue() + (b.blue() - a.blue()) * t),
    )

# ── Stat / room / pair colors ────────────────────────────────────────────────

# Stat cell grounds: quiet below 7, the gold seal at 7 and above (see theme.py).
STAT_COLORS = {
    1: QColor("#3d2424"),
    2: QColor("#3a2b24"),
    3: QColor("#2d2d30"),
    4: QColor(_theme.N3),
    5: QColor("#233026"),
    6: QColor("#1f3326"),
}
for value in range(7, 21):
    STAT_COLORS[value] = QColor(_theme.SEAL_SOFT)

ROOM_COLORS = {
    "Floor1_Large":   QColor("#4e79a7"),   # blue
    "Floor1_Small":   QColor("#76b7b2"),   # teal
    "Floor2_Large":   QColor("#b07aa1"),   # purple
    "Floor2_Small":   QColor("#9c9c5a"),   # olive
    "Attic":          QColor("#8c7ab8"),   # violet
}

PAIR_COLORS = [
    QColor("#4e79a7"),   # blue
    QColor("#76b7b2"),   # teal
    QColor("#59a14f"),   # green
    QColor("#b07aa1"),   # purple
    QColor("#edc948"),   # yellow
    QColor("#d68fb8"),   # pink
    QColor("#6cb6ff"),   # sky
    QColor("#9c9c5a"),   # olive
]

STATUS_COLOR = {
    "In House":  QColor(_theme.GOOD),
    "Adventure": QColor(_theme.INFO),
    "Gone":      QColor(_theme.T3),
}


def _room_color(room_key: str | None) -> QColor:
    color = ROOM_COLORS.get(room_key, QColor(85, 85, 85))
    return QColor(color) if color.isValid() else QColor(85, 85, 85)


def _room_tint(room_key: str | None, strength: float = 0.2, lift: int = 16) -> QColor:
    color = _room_color(room_key)
    return QColor(
        min(255, int(color.red() * strength) + lift),
        min(255, int(color.green() * strength) + lift),
        min(255, int(color.blue() * strength) + lift),
    )


def _room_key_from_display(room_display: str | None, room_display_map: dict[str, str] | None = None) -> str | None:
    if not room_display:
        return None
    if room_display_map is None:
        room_display_map = {
            "Floor1_Large":   "1F Left",
            "Floor1_Small":   "1F Right",
            "Floor2_Small":   "2F Left",
            "Floor2_Large":   "2F Right",
            "Attic":          "Attic",
        }
    for key, display in room_display_map.items():
        if display == room_display:
            return key
    return None


# ── Column indices ───────────────────────────────────────────────────────────

COL_NAME  = 0
COL_AGE   = 1
COL_GEN   = 2
COL_ROOM  = 3
COL_STAT  = 4
COL_BL    = 5
COL_MB    = 6
COL_PIN   = 7
STAT_COLS = list(range(8, 15))   # STR … LCK
COL_SUM   = 15
COL_AGG   = 16
COL_LIB   = 17
COL_INBRD = 18
COL_SEXUALITY = 19
COL_RELNS = 20
COL_REL   = 21
COL_ABIL  = 22
COL_MUTS  = 23
COL_GEN_DEPTH = 24
COL_SRC   = 25
COL_ADV   = 26
COL_TAGS  = 27
COL_CLASS = 28   # Suggested adventure class (Fight Club only)

# ── Layout widths ────────────────────────────────────────────────────────────

_W_STATUS = 62
_W_STAT   = 34
_W_GEN    = 28
_W_RELNS  = 130
_W_REL    = 68
_W_TRAIT  = 70
_W_TRAIT_NARROW = 56
_ZOOM_MIN = 70
_ZOOM_MAX = 200
_ZOOM_STEP = 10

# ── Stylesheet constants ────────────────────────────────────────────────────

_CHIP_STYLE = (f"QLabel {{ background:{_theme.N3}; color:{_theme.T1}; border:1px solid {_theme.N5}; border-radius:4px;"
               f" padding:1px 7px; font-size:{_theme.SIZE_SM}px; }}")
_CHIP_UPGRADED_STYLE = (f"QLabel {{ background:{_theme.GOOD_SOFT}; color:{_theme.GOOD}; border:1px solid #2f5a3d; border-radius:4px;"
                        f" padding:1px 7px; font-size:{_theme.SIZE_SM}px; }}")
_DEFECT_CHIP_STYLE = (f"QLabel {{ background:{_theme.BAD_SOFT}; color:#f4a3a3; border:1px solid #6b3434; border-radius:4px;"
                      f" padding:1px 7px; font-size:{_theme.SIZE_SM}px; }}")
_SEC_STYLE  = f"color:{_theme.T2}; font-size:{_theme.SIZE_SM}px; font-weight:600;"
_NAME_STYLE = f"color:{_theme.T0}; font-size:{_theme.SIZE_LG}px; font-weight:600;"
_META_STYLE = f"color:{_theme.T2}; font-size:{_theme.SIZE_SM}px;"
_WARN_STYLE = f"color:{_theme.BAD}; font-size:{_theme.SIZE_SM}px; font-weight:600;"
_SAFE_STYLE = f"color:{_theme.GOOD}; font-size:{_theme.SIZE_SM}px;"
_ANCS_STYLE = f"color:{_theme.T1}; font-size:{_theme.SIZE_SM}px;"
_PANEL_BG   = f"background:{_theme.N2}; border-top:1px solid {_theme.N4};"
_DETAIL_TEXT_STYLE = f"color:{_theme.T1}; font-size:{_theme.SIZE_SM}px;"
_NOTE_STYLE = f"color:{_theme.T3}; font-size:{_theme.SIZE_SM}px;"

# Sidebar buttons are styled by the global stylesheet via role="nav".
_SIDEBAR_BTN = ""

