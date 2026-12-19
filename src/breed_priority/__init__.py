"""Breed Priority view — main BreedPriorityView widget.

Standalone module — no imports from mewgenics_manager to avoid circular deps.
Game-specific helpers (STAT_NAMES, ROOM_DISPLAY, mutation_display_name,
ability_tip) are injected via BreedPriorityView.__init__() arguments.

The view's methods live in mixin modules grouped by responsibility:

    view_ui.py             widget construction
    view_persistence.py    ratings/settings JSON + profile slots
    view_controls.py       scope/weights/display/heatmap/sort/filter handlers, popups
    view_detail_panels.py  selected-cat trait tables, children and risk panels
    view_recompute.py      set_cats + background scoring orchestration
    view_table_render.py   score-table population from a finished scoring run
    scoring_worker.py      _BreedPriorityScoringWorker (QThread)

This module keeps the class shell (Qt signal, __init__, show/close events) and
the package namespace: every name importable from ``breed_priority`` before the
split is still imported here.
"""

from error_logging import log_suppressed
import html as _html
import os
import json
import tempfile
from typing import Optional, Callable

from save_parser import risk_percent, can_breed

from .filters import FilterState, FilterDialog, cat_passes_filter
from .stat_text_formatter import StatTextFormatter
from .color_utils import ColorUtils
from .chip_colors import ChipColors

from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QSplitter,
    QSizePolicy, QFrame, QScrollArea,
    QTableWidget, QTableWidgetItem, QHeaderView, QAbstractItemView,
    QListWidget, QListWidgetItem, QButtonGroup,
    QCheckBox, QComboBox, QLineEdit, QPushButton, QGridLayout, QTabWidget,
)
from PySide6.QtCore import Qt, QTimer, QThread, Signal
from PySide6.QtGui import QColor, QBrush

# ── Re-exports for external consumers ────────────────────────────────────────
from .styles import SPLITTER_V_STYLE, SPLITTER_H_STYLE  # noqa: F401
from .scoring import compute_breed_priority_score         # noqa: F401

# ── Shared imports (kept so the package namespace is unchanged) ───────────────
from .collapsible_splitter import LEFT_PANEL_W, CollapseSplitter
from .scoring import (
    BREED_PRIORITY_WEIGHTS, WEIGHT_UI_ROWS, SCORE_COLUMNS,
    SCORE_HEADER_7_COUNT,
    TRAIT_LOW_THRESHOLD, TRAIT_HIGH_THRESHOLD, GENETIC_SAFE_RISK_FLOOR,
    TRAIT_RATING_VALUES,
)
from .theme import (
    CLR_TOP_PRIORITY, CLR_DESIRABLE, CLR_NEUTRAL, CLR_UNDECIDED,
    CLR_UNDESIRABLE, CLR_HIGHLIGHT, RATING_ITEM_COLORS,
    CLR_LABEL_SUBDUED,
    CLR_GENDER_MALE, CLR_GENDER_FEMALE, CLR_GENDER_UNKNOWN,
    _CHIP_GENDER_MALE, _CHIP_GENDER_FEMALE, _CHIP_GENDER_UNKNOWN,
    CLR_INTERACTIVE, CLR_INTERACTIVE_BG, CLR_INTERACTIVE_BDR,
    CLR_VALUE_POS, CLR_VALUE_NEG, CLR_VALUE_NEUTRAL,
    _CLR_AGE_OLD, _SEX_EMOJI_GAY, _SEX_EMOJI_BI,
    _CHIP_TOP_PRIORITY, _CHIP_DESIRABLE, _CHIP_UNDESIRABLE,
    _CHIP_DIM, _CHIP_NEUTRAL_STABLE, _CHIP_NEUTRAL_FAINT,
    _CHIP_LOVE, _CHIP_HATE, _CHIP_LOVE_OUTLINE, _CHIP_HATE_OUTLINE, _CHIP_AGE_WARN,
    CLR_TEXT_PRIMARY, CLR_TEXT_SECONDARY, CLR_TEXT_UI_LABEL,
    CLR_TEXT_GROUP, CLR_TEXT_SUBLABEL, CLR_TEXT_COUNT, CLR_TEXT_GRAYEDOUT,
    CLR_TEXT_MUTED,
    CLR_BG_MAIN, CLR_BG_ALT, CLR_BG_SCORE_AREA, CLR_BG_PANEL,
    CLR_BG_HEADER, CLR_BG_HEADER_BDR, CLR_BG_DEEP,
    CLR_SURFACE_SEPARATOR, _NEUTRAL_SURFACE,
)
from .styles import (
    SEGMENTED_CONTROL_BUTTON_STYLE, GROUP_LABEL_TEXT_STYLE,
    ACTION_BUTTON_PRIMARY_EMPHASIS_STYLE, ACTION_BUTTON_PRIMARY_STYLE,
    ACTION_BUTTON_SECONDARY_STYLE, ACTION_BUTTON_SECONDARY_LARGE_STYLE, TOGGLE_BUTTON_INACTIVE_STYLE,
    PRIORITY_TABLE_STYLE, PRIORITY_COMBO_STYLE,
    TRAIT_TAB_ABILITIES_STYLE, TRAIT_TAB_MUTATIONS_STYLE,
    checkbox_style,
)
from .columns import (
    COL_NAME, COL_LOC, COL_INJ, _STAT_COL_NAMES, _COL_STAT_START,
    _NUM_STAT_COLS, _SCORE_COLS, _COL_SCORE_START, COL_SCORE,
    COL_CW_SECTION_START,
    _ALL_HEADERS, _SEP_COLS, _SEP_WIDTH, _COL_MIN_WIDTH, _SEP_MIN_WIDTH,
    _CHIP_ROLE, _SCORE_SECONDARY_ROLE, _HEATMAP_ROLE,
    _ROOM_STYLE, INJURY_STAT_NAMES, _EMOJI_SCOPE, _EMOJI_ROOM,
    _SINGLE_VALUE_CENTER_SCORE_COLS, _MULTI_VALUE_LEFT_SCORE_COLS,
)
from .complex_weights import (
    ComplexWeight, compute_cw_matches, build_cat_trait_set, ComplexWeightsDialog,
)
from .scoring import (
    ScoreResult, ability_base, is_basic_trait,
)
from .tooltips import build_cat_tooltip, build_child_tooltip
from .column_values import raw_col_value
from .weight_popup import show_weights_popup
from .stats_overview import show_stats_overview, get_cat_stats
from .recompute_helpers import (
    build_relationship_maps, compute_seven_sets,
    compute_all_scores, compute_heatmap_norms,
)
from .profiles import (
    build_profile_bar as _build_profile_bar_impl,
    update_profile_bar as _update_profile_bar_impl,
    handle_profile_load as _handle_profile_load_impl,
    handle_profile_save as _handle_profile_save_impl,
    handle_profile_delete as _handle_profile_delete_impl,
)
from .delegates import (
    _BothModeDelegate, _CWDelegate,
    _FastTooltipFilter, _HateRowOverlay, _HeaderTooltipFilter,
    _IntParamSpin, _ListTooltipFilter, _NumericSortItem,
    _RatingCombo, _SeparatorDelegate,
    _SortHighlightHeader, _TraitChipDelegate, _TraitNameDelegate,
    _WeightSpin,
)

# ── View implementation (split into mixins by responsibility) ─────────────────
from .scoring_worker import _BreedPriorityScoringWorker  # noqa: F401
from .view_table_render import _cat_injuries  # noqa: F401
from .view_ui import UiBuildMixin
from .view_persistence import PersistenceMixin
from .view_controls import ControlsMixin
from .view_detail_panels import DetailPanelsMixin
from .view_recompute import RecomputeMixin
from .view_table_render import TableRenderMixin

_NUM_PROFILES = 5


# ── Main view ─────────────────────────────────────────────────────────────────

class BreedPriorityView(
    UiBuildMixin, PersistenceMixin, ControlsMixin, DetailPanelsMixin,
    RecomputeMixin, TableRenderMixin,
    QWidget,
):
    """Shows breed priority (keep vs cull) scores for all alive cats.

    Args:
        ratings_path: Path to the JSON file used to persist ratings/weights.
        stat_names: Ordered list of stat keys (e.g. ["STR","DEX",...]).
        room_display: Dict mapping room keys to display strings.
        mutation_display_name: Callable(str) -> str; converts trait IDs to labels.
        ability_tip: Callable(str) -> str; returns tooltip text for a trait.
    """

    detailed_scores_updated = Signal()

    def __init__(self, ratings_path: str, stat_names: list, room_display: dict,
                 mutation_display_name, ability_tip):
        super().__init__()
        self._cats: list = []
        self._ratings_path = ratings_path
        self._stat_names = stat_names
        self._room_display = room_display
        self._display_name = mutation_display_name
        self._ability_tip  = ability_tip
        self._ma_ratings: dict = {}
        self._room_checks: dict = {}
        self._saved_scope: dict = {}
        self._weights: dict = dict(BREED_PRIORITY_WEIGHTS)
        self._weight_spins: dict = {}
        self._populating = False
        self._all_abilities: list = []
        self._all_active_abilities: list = []
        self._all_passive_abilities: list = []
        self._all_disorders: list = []
        self._all_mutations: list = []
        self._all_good_mutations: list = []
        self._all_defects: list = []
        self._selected_cat = None
        self._hated_by_map: dict[int, list] = {}
        self._loved_by_map: dict[int, list] = {}
        self._scope_pair_risks: dict[tuple[int, int], float] = {}
        self._hide_kittens = False
        self._hide_out_of_scope = False
        self._use_current_stats = False
        self._add_mutation_stats = False
        self._filters_enabled = True
        self._display_mode = "score"   # "score" | "values" | "both"
        self._heatmap_on = False       # separate toggle for heatmap overlay
        self._heat_algo = "column"     # "column" | "row"
        self._show_stats = False
        self._sort_col: int = COL_SCORE
        self._sort_order = Qt.DescendingOrder
        self._filters = FilterState()
        self._col_widths: dict[str, dict[int, int]] = {}  # {mode_name: {col_idx: width}}
        self._bottom_pane_sizes: list[int] = []          # ABILITIES|MUTATIONS|CHILDREN|RISKS widths
        self._trait_col_widths: dict[int, int] = {}      # {col_idx: width} shared by both trait tables
        self._main_splitter_sizes: list[int] = []        # [left_panel_width, right_side_width]
        self._vert_splitter_sizes: list[int] = []        # [score_table_height, trait_section_height]
        self._active_profile: int = 1   # currently selected profile slot
        self._loaded_profile: int = 1   # which profile's data is in memory
        self._profiles: dict = {}       # {int: dict} explicitly saved profile blobs
        self._profile_snapshot: dict = {} # serialized state when last profile was loaded
        self._profile_name_text: str = ""  # display name for the currently-loaded profile
        self._profile_traits_only: bool = False  # only save/load trait desirability ratings
        self._complex_weights: list = []   # List[ComplexWeight]
        self._cw_dialog: ComplexWeightsDialog | None = None
        # Background scoring worker state
        self._scoring_worker: _BreedPriorityScoringWorker | None = None
        self._scoring_revision: int = 0
        self._scoring_stale: bool = False  # recompute requested while hidden
        self._load_ratings()
        self._build_ui()
        self.setStyleSheet(
            f"QToolTip {{ background:{CLR_BG_PANEL}; color:{CLR_TEXT_SECONDARY};"
            f" border:1px solid {CLR_BG_HEADER_BDR}; }}"
        )
        self._col_save_timer = QTimer(self)
        self._col_save_timer.setSingleShot(True)
        self._col_save_timer.setInterval(600)
        self._col_save_timer.timeout.connect(self._save_ratings)

    def showEvent(self, event):
        super().showEvent(event)
        # If a recompute was deferred because the view was hidden, run it now.
        if self._scoring_stale and self._cats:
            self._scoring_stale = False
            self.recompute()

    def closeEvent(self, event):
        # Cancel any in-flight worker so it doesn't touch a dying widget.
        self._cancel_scoring_worker()
        super().closeEvent(event)
