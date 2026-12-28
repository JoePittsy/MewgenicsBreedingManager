"""Breed Priority — semantic colour names mapped onto the app theme.

Every value here is a token from :mod:`mewgenics.theme` (or a blend of two
tokens). Nothing defines its own palette: this module only gives the Detailed
Scoring view names for what each token *means* here (trait ratings, chip
pairs, heatmap washes). The many legacy aliases are kept so existing imports
keep working.
"""

from PySide6.QtGui import QColor

from mewgenics import theme as _t

from .color_utils import ColorUtils


# ── Trait rating colors ───────────────────────────────────────────────────────
# Top priority is a stronger sage than desirable; neutral is plain body text,
# undecided is muted. Only real states (good/bad) carry a state colour.

CLR_TOP_PRIORITY = ColorUtils.blend(_t.GOOD, _t.T0, 0.35)
CLR_DESIRABLE = _t.GOOD
CLR_NEUTRAL = _t.WARN            # "middle" in paired-weight comparisons
CLR_RATING_NEUTRAL = _t.T1       # a trait reviewed and rated neutral
CLR_UNDECIDED = _t.T3
CLR_UNDESIRABLE = _t.BAD
RATING_ITEM_COLORS = [CLR_TOP_PRIORITY, CLR_DESIRABLE, CLR_RATING_NEUTRAL, CLR_UNDECIDED, CLR_UNDESIRABLE]

# ── Base anchors ──────────────────────────────────────────────────────────────

_THEME_DARK = _t.N0
_CLR_RED = _t.BAD
_CLR_YELLOW = _t.WARN

# ── Dynamic stat column colours ───────────────────────────────────────────────
# Used when "Use current stats" or "Add mutation stats" is active: a value's
# rank in its column picks a step on the app's 1–6 stat ramp (7+ is the seal).

_CLR_STAT_DYNAMIC_LOW = _t.stat_text_color(1).name()
_CLR_STAT_DYNAMIC_HIGH = _t.stat_text_color(6).name()

# ── UI state colors ───────────────────────────────────────────────────────────

CLR_STATE_SELECTED_BG = _t.ACCENT_SOFT
CLR_STATE_SELECTED_FG = _t.T0
CLR_STATE_SELECTED_BORDER = _t.ACCENT_LINE

CLR_STATE_SUBDUED_FG = _t.T2
CLR_STATE_SUBDUED_BG = _t.N3
CLR_STATE_SUBDUED_HOVER_FG = _t.T0
CLR_STATE_SUBDUED_HOVER_BG = _t.N4
CLR_LABEL_SUBDUED = _t.T2

# ── Text roles ────────────────────────────────────────────────────────────────

CLR_TEXT_CONTENT_PRIMARY = _t.T0
CLR_TEXT_CONTENT_SECONDARY = _t.T1
CLR_TEXT_LABEL_UI = _t.T2
CLR_TEXT_LABEL_GROUP = _t.T2
CLR_TEXT_LABEL_SUBGROUP = _t.T3
CLR_TEXT_LABEL_COUNT = _t.T3
CLR_TEXT_CONTENT_UNSCORED = _t.T3
CLR_TEXT_CONTENT_MUTED = _t.T3

# ── Surface roles ─────────────────────────────────────────────────────────────

CLR_SURFACE_APP_MAIN = _t.N2
CLR_SURFACE_APP_ALT = _t.N3
CLR_SURFACE_PANEL = _t.N1
CLR_SURFACE_HEADER = _t.N3
CLR_SURFACE_HEADER_BORDER = _t.N5
CLR_SURFACE_SCORE_AREA = _t.N2
CLR_SURFACE_DEEP = _t.N2

# ── Neutral surfaces ──────────────────────────────────────────────────────────

CLR_SURFACE_NEUTRAL_OVERLAY = _t.N3
CLR_SURFACE_NEUTRAL = _t.N4
CLR_SURFACE_SEPARATOR = _t.N5
CLR_CHIP_NEUTRAL_TEXT = _t.T2

# ── Interaction accent colors ────────────────────────────────────────────────

CLR_INTERACTIVE = _t.ACCENT
CLR_INTERACTIVE_BG = _t.ACCENT_SOFT
CLR_INTERACTIVE_BDR = _t.ACCENT_LINE
CLR_INTERACTIVE_HOV = _t.ACCENT_HOVER
CLR_HIGHLIGHT = _t.T0

# ── Value colors ──────────────────────────────────────────────────────────────

CLR_VALUE_POS = _t.GOOD
CLR_VALUE_POS_BG = _t.GOOD_SOFT
CLR_VALUE_NEG = _t.BAD
CLR_VALUE_NEG_BG = _t.BAD_SOFT
CLR_VALUE_NEUTRAL = _t.T2
_CLR_AGE_OLD = _t.WARN

# ── Gender colors ─────────────────────────────────────────────────────────────
# Gender is a category, not a state: M and F are plain text. Unknown gender
# is something the scoring reacts to, so it reads as "needs attention".

CLR_GENDER_MALE = _t.T1
CLR_GENDER_FEMALE = _t.T1
CLR_GENDER_UNKNOWN = _t.WARN

_CHIP_GENDER_MALE = (_t.N3, _t.T1)
_CHIP_GENDER_FEMALE = (_t.N3, _t.T1)
_CHIP_GENDER_UNKNOWN = (_t.WARN_SOFT, _t.WARN)

# ── Sexuality display (words, not glyphs) ─────────────────────────────────────

_SEX_EMOJI_GAY = "Gay"
_SEX_EMOJI_BI = "Bi"

# ── Chip appearance constants ─────────────────────────────────────────────────

_CHIP_H = 16
_CHIP_PAD_X = 5
_CHIP_GAP = 4
_CHIP_RADIUS = 4

# ── Chip color pairs (bg, fg) ─────────────────────────────────────────────────
# A chip on a state ground always uses that state's own text colour.

_CHIP_TOP_PRIORITY = (_t.GOOD_SOFT, CLR_TOP_PRIORITY)
_CHIP_DESIRABLE = (_t.GOOD_SOFT, _t.GOOD)
_CHIP_UNDESIRABLE = (_t.BAD_SOFT, _t.BAD)
_CHIP_NEUTRAL = (_t.WARN_SOFT, _t.WARN)
_CHIP_UNDECIDED = (_t.N4, _t.T2)
_CHIP_LOVE = (_t.GOOD_SOFT, _t.GOOD)       # love interest: a bonus
_CHIP_HATE = (_t.BAD_SOFT, _t.BAD)         # rival: a penalty
_CHIP_LOVE_OUTLINE = _t.GOOD_SOFT          # same as ground: no visible outline
_CHIP_HATE_OUTLINE = _t.BAD_SOFT
_CHIP_AGGRO_HI = (_t.BAD_SOFT, _t.BAD)
_CHIP_AGGRO_LO = (_t.N3, _t.T1)
_CHIP_AGE_WARN = (_t.WARN_SOFT, _t.WARN)
# A rare 7 is the seal; a 7 most of the scope already has fades to neutral.
_CHIP_SEAL = (_t.SEAL_SOFT, _t.SEAL)
_CHIP_RARITY_DIM = (_t.N3, _t.T3)
_CHIP_DIM = (_t.N3, _t.T3)
_CHIP_NEUTRAL_STABLE = (_t.N3, _t.T2)
# No ground at all: plain stat values are coloured text on the table ground.
_CHIP_NEUTRAL_FAINT = ("transparent", _t.T3)
_CHIP_OVERFLOW_LOVE = _CHIP_LOVE
_CHIP_OVERFLOW_HATE = _CHIP_HATE

# ── Table separators / heatmap visuals ───────────────────────────────────────

_SEP_BAND_BG = QColor(_t.N1)
# Heatmap washes: the state colour at low alpha over the dark table ground.
# delegates._paint_heatmap_bar scales the alpha with intensity.
_HEAT_POS = QColor(_t.GOOD)
_HEAT_NEG = QColor(_t.BAD)
_HEAT_ALPHA_MIN = 14
_HEAT_ALPHA_MAX = 74

# ── Backward-compatible aliases ───────────────────────────────────────────────

_SEL_BG = CLR_STATE_SELECTED_BG
_SEL_FG = CLR_STATE_SELECTED_FG
_SEL_BORDER = CLR_STATE_SELECTED_BORDER
_DIM_FG = CLR_STATE_SUBDUED_FG
_DIM_BG = CLR_STATE_SUBDUED_BG
_DIM_HOVER_FG = CLR_STATE_SUBDUED_HOVER_FG
_DIM_HOVER_BG = CLR_STATE_SUBDUED_HOVER_BG
_DIM_LABEL_FG = CLR_LABEL_SUBDUED

CLR_TEXT_PRIMARY = CLR_TEXT_CONTENT_PRIMARY
CLR_TEXT_SECONDARY = CLR_TEXT_CONTENT_SECONDARY
CLR_TEXT_UI_LABEL = CLR_TEXT_LABEL_UI
CLR_TEXT_GROUP = CLR_TEXT_LABEL_GROUP
CLR_TEXT_SUBLABEL = CLR_TEXT_LABEL_SUBGROUP
CLR_TEXT_COUNT = CLR_TEXT_LABEL_COUNT
CLR_TEXT_GRAYEDOUT = CLR_TEXT_CONTENT_UNSCORED
CLR_TEXT_MUTED = CLR_TEXT_CONTENT_MUTED

CLR_BG_MAIN = CLR_SURFACE_APP_MAIN
CLR_BG_ALT = CLR_SURFACE_APP_ALT
CLR_BG_SCORE_AREA = CLR_SURFACE_SCORE_AREA
CLR_BG_PANEL = CLR_SURFACE_PANEL
CLR_BG_HEADER = CLR_SURFACE_HEADER
CLR_BG_HEADER_BDR = CLR_SURFACE_HEADER_BORDER
CLR_BG_DEEP = CLR_SURFACE_DEEP
_NEUTRAL_SURFACE = CLR_SURFACE_NEUTRAL_OVERLAY
