"""MainWindow: primary application window for Mewgenics Breeding Manager.

MainWindow's behaviour is split by responsibility into mixins in
``mewgenics.main_window_parts``; this module keeps the class definition, its
Qt signals and ``__init__`` (which owns all instance state).

The imports below are deliberately broader than this module needs: they keep
every name that used to be importable from ``mewgenics.main_window`` working
for older code and tests.  Note that monkeypatching a name here no longer
affects methods that moved into a mixin module; patch that module instead.
"""
from error_logging import log_suppressed
import re
import csv
import os
from pathlib import Path
from typing import Optional

from PySide6.QtWidgets import (
    QApplication, QMainWindow, QWidget, QVBoxLayout, QHBoxLayout,
    QTableView, QPushButton, QLabel, QFileDialog, QHeaderView,
    QAbstractItemView, QSplitter, QDialog, QScrollArea,
    QLineEdit,
    QMessageBox, QProgressBar, QMenu,
)
from PySide6.QtCore import (
    Qt, QEvent, QModelIndex, QItemSelection, QItemSelectionModel,
    QFileSystemWatcher, QThread, QTimer, QSize, QByteArray, Signal,
)
from PySide6.QtGui import (
    QColor, QBrush, QAction, QActionGroup, QFont, QKeySequence,
    QPainter, QPixmap, QIcon,
)

from save_parser import (
    Cat, FurnitureDefinition, FurnitureRoomSummary,
    build_furniture_room_summaries,
    STAT_NAMES, _is_hater_pair, ROOM_KEYS,
)

from mewgenics.constants import (
    COL_NAME, COL_TAGS, COL_AGE, COL_GEN, COL_ROOM, COL_STAT, COL_ADV, COL_BL, COL_MB, COL_PIN,
    STAT_COLS, COL_SUM, COL_AGG, COL_LIB, COL_INBRD, COL_SEXUALITY,
    COL_RELNS, COL_REL, COL_ABIL, COL_MUTS, COL_GEN_DEPTH, COL_SRC, COL_CLASS,
    _W_STATUS, _W_STAT, _W_GEN, _W_RELNS, _W_REL, _W_TRAIT, _W_TRAIT_NARROW,
    _ZOOM_MIN, _ZOOM_MAX, _ZOOM_STEP,
    _NAME_STYLE, _META_STYLE,
)
from mewgenics.utils.paths import (
    APPDATA_SAVE_DIR, APPDATA_CONFIG_DIR, APP_VERSION, _breeding_cache_path,
)
from mewgenics.utils.config import (
    _save_root_dir, _saved_default_save, _set_default_save,
    _save_current_view, _load_current_view,
    _set_save_dir, find_save_files,
    _saved_room_optimizer_auto_recalc, _set_room_optimizer_auto_recalc,
    _saved_manual_scoring_auto_calc, _set_manual_scoring_auto_calc,
    _save_splitter_state, _bind_splitter_persistence,
    _saved_zoom_percent, _set_zoom_percent,
    _saved_font_size_offset, _set_font_size_offset_config,
    _saved_last_seen_version, _set_last_seen_version,
    _saved_show_getting_started_prompt, _set_show_getting_started_prompt,
    _saved_accessibility_preset, _set_accessibility_preset,
    _saved_total_stats_display, _set_total_stats_display,
    _saved_stat_icon_mode, _set_stat_icon_mode,
    _saved_roster_visual_mode, _set_roster_visual_mode,
    _gpak_search_start_dir,
    _candidate_gpak_paths,
    _set_last_save,
    _save_window_geometry, _load_window_geometry,
)
from mewgenics.utils.localization import (
    _SUPPORTED_LANGUAGES, ROOM_DISPLAY, COLUMNS,
    _saved_language, _set_saved_language,
    _set_current_language, _current_language, _tr,
    _language_label, _font_size_offset_label,
    _refresh_localized_constants,
)
from mewgenics.utils.tags import (
    _TAG_DEFS, _TAG_ICON_CACHE, _TAG_PIX_CACHE, _cat_tags,
    _make_tag_icon,
)
from mewgenics.utils.thresholds import (
    _load_threshold_preferences, _save_threshold_preferences,
    _apply_threshold_preferences, _current_threshold_summary,
    _set_donation_planner_traits,
)
from mewgenics.utils.optimizer_settings import (
    _OPTIMIZER_SEARCH_DEFAULTS,
    _load_optimizer_search_settings, _save_optimizer_search_settings,
    _save_room_priority_config,
)
from mewgenics.utils.calibration import (
    _trait_label_from_value, _apply_calibration,
)
from mewgenics.utils.cat_persistence import (
    _save_blacklist, _save_must_breed, _save_pinned, _save_tags,
    _save_not_adventured,
)
from mewgenics.utils.planner_state import _planner_import_traits_summary
from mewgenics.utils.cat_analysis import (
    _is_exceptional_breeder, _is_donation_candidate, _cat_base_sum,
)
from mewgenics.utils.game_data import (
    _set_gpak_path, get_gpak_path, get_furniture_data,
)
from mewgenics.utils.styling import (
    _ACCESSIBILITY_MIN_FONT_PX, _ACCESSIBILITY_MIN_FONT_PT,
    _enforce_min_font_in_widget_tree, _apply_font_offset_to_tree,
    _hsep, _sidebar_btn, _high_contrast_stylesheet,
)
from mewgenics.models.breeding_cache import (
    BreedingCache, BreedingCacheWorker,
    _breeding_cache_fingerprint, _breeding_save_signature,
)
from mewgenics.models.cat_table_model import (
    TagStripDelegate, CatTableModel, VisualIconDelegate,
    clear_cat_sprite_cache, clear_mutation_part_cache,
)
from mewgenics.models.room_filter_model import RoomFilterModel
from mewgenics.workers.save_loader import SaveLoadWorker
from mewgenics.workers.room_refresh import QuickRoomRefreshWorker

from mewgenics.utils.class_suggest import available_classes, suggest_party
from mewgenics.dialogs import (
    PartySuggestionDialog,
    TagManagerDialog,
    ThresholdPreferencesDialog,
    SharedOptimizerSearchSettingsDialog,
    SaveSelectorDialog,
    AboutDialog,
    GettingStartedPromptDialog,
    OnboardingDialog,
    WhatsNewDialog,
)
from mewgenics.panels.cat_detail import CatDetailPanel

from mewgenics.views.family_tree import FamilyTreeBrowserView
from mewgenics.views.safe_breeding import SafeBreedingView
from mewgenics.views.breeding_partners import BreedingPartnersView
from mewgenics.views.room_optimizer import RoomOptimizerView
from mewgenics.views.perfect_planner import PerfectCatPlannerView
from mewgenics.views.calibration import CalibrationView
from mewgenics.views.mutation_planner import MutationDisorderPlannerView
from mewgenics.views.furniture import FurnitureView
from mewgenics.views.manual_scoring import ManualScoringView
from mewgenics.utils.trait_ratings import TraitRatings

from breed_priority import BreedPriorityView
from mewgenics.utils.abilities import _mutation_display_name, _ability_tip
from mewgenics.utils.paths import _scoring_path

from mewgenics.main_window_parts.menus import MenusMixin
from mewgenics.main_window_parts.appearance import AppearanceMixin
from mewgenics.main_window_parts.layout import LayoutMixin
from mewgenics.main_window_parts.roster import RosterMixin
from mewgenics.main_window_parts.tags import TagsMixin
from mewgenics.main_window_parts.fight_club import FightClubMixin
from mewgenics.main_window_parts.views import ViewsMixin
from mewgenics.main_window_parts.navigation import NavigationMixin
from mewgenics.main_window_parts.breeding_cache import BreedingCacheMixin
from mewgenics.main_window_parts.save_loading import SaveLoadingMixin
from mewgenics.main_window_parts.session import SessionMixin


class MainWindow(
    MenusMixin,
    AppearanceMixin,
    LayoutMixin,
    RosterMixin,
    TagsMixin,
    FightClubMixin,
    ViewsMixin,
    NavigationMixin,
    BreedingCacheMixin,
    SaveLoadingMixin,
    SessionMixin,
    QMainWindow,
):
    startup_save_load_finished = Signal()

    def __init__(self, initial_save: Optional[str] = None, use_saved_default: bool = True):
        super().__init__()
        _set_current_language(_saved_language())
        _refresh_localized_constants()
        self.setWindowTitle(_tr("app.title"))
        self.resize(1440, 900)
        saved_geometry = _load_window_geometry()
        if saved_geometry:
            try:
                self.restoreGeometry(QByteArray.fromBase64(saved_geometry.encode("ascii")))
            except Exception:
                log_suppressed()

        self._current_save = None
        self._cats: list[Cat] = []
        self._furniture = []
        self._furniture_by_room = {}
        self._room_summaries: dict[str, FurnitureRoomSummary] = {}
        self._available_house_rooms: list[str] = list(ROOM_KEYS)
        self._furniture_data: dict[str, FurnitureDefinition] = dict(get_furniture_data())
        self._room_btns: dict = {}
        self._active_btn = None
        # Navigation history for mouse back/forward buttons. Each entry is
        # a dict describing the view (+ table filter + selection). `_back_stack`
        # holds snapshots taken BEFORE a navigation action; `_forward_stack`
        # is rebuilt when the user navigates anywhere new. `_nav_suppress`
        # blocks recursive pushes while we restore a state.
        self._nav_back_stack: list[dict] = []
        self._nav_forward_stack: list[dict] = []
        self._nav_suppress: bool = False
        self._show_lineage: bool = False
        self._pair_detail_override: bool = False
        self._pedigree_coi_memos: dict[tuple[int, int], float] = {}
        self._tree_view: Optional[FamilyTreeBrowserView] = None
        self._safe_breeding_view: Optional[SafeBreedingView] = None
        self._breeding_partners_view: Optional[BreedingPartnersView] = None
        self._room_optimizer_view: Optional[RoomOptimizerView] = None
        self._perfect_planner_view: Optional[PerfectCatPlannerView] = None
        self._calibration_view: Optional[CalibrationView] = None
        self._mutation_planner_view: Optional['MutationDisorderPlannerView'] = None
        self._furniture_view: Optional[FurnitureView] = None
        self._manual_scoring_view: Optional[ManualScoringView] = None
        self._breed_priority_view: Optional[BreedPriorityView] = None
        self._trait_ratings: Optional[TraitRatings] = None
        self._cats_generation: int = 0
        self._view_generation: dict[str, int] = {}
        self._breeding_cache: Optional[BreedingCache] = None
        self._cache_worker: Optional[BreedingCacheWorker] = None
        self._save_load_worker: Optional[SaveLoadWorker] = None
        # Consecutive self-heal attempts triggered by `_on_save_load_failed`.
        # Capped so a permanently broken save can't loop forever.
        self._save_load_retries: int = 0
        self._quick_refresh_worker: Optional[QuickRoomRefreshWorker] = None
        # Stale-signal discriminator for `_on_room_patch`.  See
        # `_start_quick_room_refresh` for why `quit()/wait()` alone
        # cannot prevent a previous worker's queued signal from
        # clobbering freshly-loaded state.
        self._quick_refresh_generation: int = 0
        self._prev_parent_keys: dict[int, tuple] = {}
        self._accessible_cat_keys: set[int] = set()
        self._fight_club_layout_active: bool = False
        self._fight_club_prev_total_stats: bool = _saved_total_stats_display()
        self._fight_club_hidden_state: dict[int, bool] = {}
        self._zoom_percent: int = _saved_zoom_percent()
        self._font_size_offset: int = _saved_font_size_offset()   # pt offset applied on top of zoom
        self._accessibility_preset: str = _saved_accessibility_preset()
        self._safe_breeding_quality_mode: bool = True
        self._startup_dialogs_shown: bool = False
        self._default_app_stylesheet: str = QApplication.instance().styleSheet()
        self._base_font: QFont = QApplication.instance().font()
        self._base_sidebar_width = 190
        self._base_header_height = 46
        self._base_search_width = 180
        self._base_col_widths = {
            COL_TAGS: 122,
            COL_NAME: 160,
            COL_GEN: _W_GEN,
            COL_STAT: _W_STATUS,
            COL_ADV: 72,
            COL_CLASS: 92,
            COL_BL: 34,
            COL_MB: 34,
            COL_PIN: 34,
            COL_SUM: 38,
            COL_ABIL: 180,
            COL_MUTS: 155,
            COL_RELNS: _W_RELNS,
            COL_REL: _W_REL,
            COL_AGE: 34,
            COL_AGG: _W_TRAIT_NARROW,
            COL_LIB: _W_TRAIT_NARROW,
            COL_INBRD: _W_TRAIT_NARROW,
            COL_SEXUALITY: _W_TRAIT,
            **{c: _W_STAT for c in STAT_COLS},
        }

        self._build_ui()
        self._build_menu()
        # Mouse back/forward buttons drive navigation history. The filter goes
        # on this window's QWindow in showEvent (the handle doesn't exist yet):
        # it sees input for every child widget before dispatch, but not the
        # thousands of internal widget events an app-wide filter would route
        # through Python.
        self._nav_filter_window = None
        self._source_model.set_show_total_stats(_saved_total_stats_display())
        self._source_model.set_show_stat_icons(_saved_stat_icon_mode())
        self._apply_accessibility_style(self._accessibility_preset)
        self._apply_zoom()
        # Restore roster visual-mode choice. Must happen after the table
        # has been built and delegates installed.
        self._apply_roster_visual_mode(_saved_roster_visual_mode())

        # Progress bar for breeding cache computation
        self._cache_progress = QProgressBar()
        self._cache_progress.setFixedWidth(200)
        self._cache_progress.setFixedHeight(16)
        self._cache_progress.setTextVisible(True)
        self._cache_progress.setFormat(_tr("loading.cache.computing"))
        self._cache_progress.setStyleSheet(
            "QProgressBar { background:#1c1914; border:1px solid #2c2821; border-radius:4px; color:#a0968a; font-size:10px; }"
            "QProgressBar::chunk { background:#5f7f45; border-radius:3px; }"
        )
        self._cache_progress.hide()
        self.statusBar().addPermanentWidget(self._cache_progress)

        self._watcher = QFileSystemWatcher(self)
        self._watcher.fileChanged.connect(self._on_file_changed_raw)
        # Debounce file-watcher events.  The game often writes the save
        # in a burst (multiple fileChanged events within a few ms), and
        # each one used to start its own QuickRoomRefreshWorker, racing
        # with the previous one still running — a major contributor to
        # the ~10% crash rate reported against v5.4.8.  Coalesce bursts
        # into a single refresh 250 ms after the last event.
        self._file_change_timer = QTimer(self)
        self._file_change_timer.setSingleShot(True)
        self._file_change_timer.setInterval(250)
        self._file_change_timer.timeout.connect(self._on_file_changed_debounced)
        self._pending_changed_path: Optional[str] = None

        # Use initial_save if provided; otherwise only auto-load the saved default when allowed.
        save_to_load = initial_save if initial_save else (_saved_default_save() if use_saved_default else None)
        if save_to_load:
            # Defer load_save to after the window is shown so the UI appears instantly.
            QTimer.singleShot(0, lambda: self.load_save(save_to_load))


def _ensure_gpak_path_interactive(parent: Optional[QWidget] = None):
    if get_gpak_path():
        return

    start_dir = _gpak_search_start_dir()
    chosen_dir = QFileDialog.getExistingDirectory(
        parent,
        "Select Mewgenics Install Folder",
        start_dir,
    )
    if not chosen_dir:
        return

    gpak_path = os.path.join(chosen_dir, "resources.gpak")
    if os.path.exists(gpak_path):
        _set_gpak_path(gpak_path)
        return

    QMessageBox.warning(
        parent,
        "resources.gpak not found",
        "The selected folder does not contain resources.gpak. "
        "Choose the Mewgenics install directory that contains that file.",
    )
