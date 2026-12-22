"""RoomOptimizerView: the Room Optimizer tab (construction, selection and public API).

Behaviour is split across mixins in the sibling ``view_*`` modules.
"""

from typing import TYPE_CHECKING, Optional

from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QTableWidget, QHeaderView,
    QAbstractItemView, QSplitter, QFrame, QScrollArea, QSizePolicy, QLineEdit, QTextBrowser,
    QTabWidget,
)
from PySide6.QtCore import Qt, QSize

from save_parser import Cat, FurnitureRoomSummary
from mewgenics.utils.localization import _tr, ROOM_DISPLAY
from mewgenics.utils.config import _saved_optimizer_flag, _saved_room_optimizer_auto_recalc
from mewgenics.utils.planner_state import (
    _load_planner_state_value, _normalize_mutation_mode_profiles,
)
from mewgenics import theme
from mewgenics.theme import set_role
from mewgenics.utils.styling import _enforce_min_font_in_widget_tree
from mewgenics.models.breeding_cache import BreedingCache
from mewgenics.workers.optimizer_worker import RoomOptimizerWorker
from mewgenics.panels.room_priority import RoomPriorityPanel
from mewgenics.views.room_optimizer.stat_priorities import RoomOptimizerStatPrioritiesPanel
from mewgenics.views.room_optimizer.cat_locator import RoomOptimizerCatLocator
from mewgenics.views.room_optimizer.detail_panel import RoomOptimizerDetailPanel
from mewgenics.views.room_optimizer.view_helpers import _RoomOptimizerHelpersMixin
from mewgenics.views.room_optimizer.view_planner import _RoomOptimizerPlannerMixin
from mewgenics.views.room_optimizer.view_session import _RoomOptimizerSessionMixin
from mewgenics.views.room_optimizer.view_text import _RoomOptimizerTextMixin
from mewgenics.views.room_optimizer.view_run import _RoomOptimizerRunMixin
from mewgenics.views.room_optimizer.view_results import _RoomOptimizerResultsMixin

if TYPE_CHECKING:
    from mewgenics.views.mutation_planner import MutationDisorderPlannerView


class RoomOptimizerView(
    _RoomOptimizerHelpersMixin,
    _RoomOptimizerPlannerMixin,
    _RoomOptimizerSessionMixin,
    _RoomOptimizerTextMixin,
    _RoomOptimizerRunMixin,
    _RoomOptimizerResultsMixin,
    QWidget,
):
    """View for optimizing cat room distribution to maximize breeding outcomes."""
    def __init__(self, parent=None):
        super().__init__(parent)
        self._cats: list[Cat] = []
        self._cache: Optional[BreedingCache] = None
        self._optimizer_worker: Optional[RoomOptimizerWorker] = None
        self._auto_recalculate = _saved_room_optimizer_auto_recalc()
        self._planner_view: Optional['MutationDisorderPlannerView'] = None
        self._planner_traits: list[dict] = []
        self._planner_mode_profiles: dict[str, dict] = _normalize_mutation_mode_profiles({})
        self._planner_selected_mode = "best_pairs"
        self._available_rooms: list[str] = list(ROOM_DISPLAY.keys())
        self._room_summaries: dict[str, FurnitureRoomSummary] = {}
        self._save_path: Optional[str] = None
        self._session_state: dict = _load_planner_state_value("room_optimizer_state", {})
        self._restoring_session_state = False
        self._pending_initial_restore_run = False
        self._pending_cache_recalc = False
        self._pending_cache_recalc_sa = False
        self._selected_room_data: Optional[dict] = None

        root = QVBoxLayout(self)
        root.setContentsMargins(12, 12, 12, 12)
        root.setSpacing(8)

        # Header
        header = QHBoxLayout()
        self._title = QLabel()
        set_role(self._title, "title")
        self._summary = QLabel("")
        set_role(self._summary, "hint")
        self._summary.setWordWrap(True)
        self._summary.setMaximumHeight(50)
        self._summary.setAlignment(Qt.AlignRight | Qt.AlignTop)
        header.addWidget(self._title)
        header.addWidget(self._summary, 1)  # stretch=1 to fill space
        root.addLayout(header)

        self._top_actions = QWidget()
        self._top_actions_layout = QHBoxLayout(self._top_actions)
        self._top_actions_layout.setContentsMargins(0, 0, 0, 0)
        self._top_actions_layout.setSpacing(8)
        self._top_actions_layout.setAlignment(Qt.AlignLeft | Qt.AlignVCenter)
        root.addWidget(self._top_actions)

        # Room priority panel
        self._room_priority_panel = RoomPriorityPanel()
        self._room_priority_panel.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Expanding)
        self._configure_rooms_tab = QWidget()
        configure_rooms_layout = QVBoxLayout(self._configure_rooms_tab)
        configure_rooms_layout.setContentsMargins(8, 8, 8, 8)
        configure_rooms_layout.setSpacing(8)
        configure_rooms_layout.addWidget(self._room_priority_panel, 1)
        self._stat_priorities_tab = RoomOptimizerStatPrioritiesPanel(self._on_optimizer_stat_priority_changed)
        self._setup_tab = QWidget()
        self._setup_tab_layout = QVBoxLayout(self._setup_tab)
        self._setup_tab_layout.setContentsMargins(12, 12, 12, 12)
        self._setup_tab_layout.setSpacing(8)

        self._setup_splitter = QSplitter(Qt.Horizontal)
        self._setup_splitter.setObjectName("room_optimizer_setup_splitter")
        self._setup_splitter.setChildrenCollapsible(False)
        self._setup_tab_layout.addWidget(self._setup_splitter, 1)

        controls_wrap = QScrollArea()
        controls_wrap.setWidgetResizable(True)
        controls_wrap.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        controls_wrap.setVerticalScrollBarPolicy(Qt.ScrollBarAsNeeded)
        controls_wrap.setFrameShape(QFrame.NoFrame)

        controls_box = QWidget()
        self._setup_controls_layout = QVBoxLayout(controls_box)
        self._setup_controls_layout.setSpacing(8)
        self._setup_controls_layout.setContentsMargins(0, 0, 0, 0)
        controls_wrap.setWidget(controls_box)

        self._import_planner_btn = QPushButton()
        self._import_planner_btn.setToolTip("")
        self._style_import_planner_button(self._import_planner_btn, active=False)
        self._import_planner_btn.clicked.connect(self._import_from_planner)

        self._setup_stats_row = QWidget()
        self._setup_stats_row_layout = QHBoxLayout(self._setup_stats_row)
        self._setup_stats_row_layout.setContentsMargins(0, 0, 0, 0)
        self._setup_stats_row_layout.setSpacing(10)

        self._min_stats_box = QWidget()
        self._min_stats_box_layout = QHBoxLayout(self._min_stats_box)
        self._min_stats_box_layout.setContentsMargins(0, 0, 0, 0)
        self._min_stats_box_layout.setSpacing(6)
        self._min_stats_label = QLabel()
        set_role(self._min_stats_label, "hint")
        self._min_stats_box_layout.addWidget(self._min_stats_label)
        self._min_stats_input = QLineEdit()
        self._min_stats_input.setPlaceholderText("")
        self._min_stats_input.setFixedWidth(60)
        self._min_stats_input.textChanged.connect(lambda _: self._save_session_state())
        self._min_stats_box_layout.addWidget(self._min_stats_input)
        self._setup_stats_row_layout.addWidget(self._min_stats_box)

        self._max_risk_box = QWidget()
        self._max_risk_box_layout = QHBoxLayout(self._max_risk_box)
        self._max_risk_box_layout.setContentsMargins(0, 0, 0, 0)
        self._max_risk_box_layout.setSpacing(6)
        self._max_risk_label = QLabel()
        set_role(self._max_risk_label, "hint")
        self._max_risk_box_layout.addWidget(self._max_risk_label)
        self._max_risk_input = QLineEdit()
        self._max_risk_input.setPlaceholderText("")
        self._max_risk_input.setFixedWidth(60)
        self._max_risk_input.textChanged.connect(lambda _: self._save_session_state())
        self._max_risk_box_layout.addWidget(self._max_risk_input)
        self._setup_stats_row_layout.addWidget(self._max_risk_box)
        self._setup_stats_row_layout.addStretch(1)
        self._setup_controls_layout.addWidget(self._setup_stats_row)

        self._shared_search_note = QLabel(_tr(
            "menu.settings.optimizer_search_settings.summary",
            default="Shared annealing settings live in Settings and apply to both planners.",
        ))
        set_role(self._shared_search_note, "hint")
        self._shared_search_note.setWordWrap(True)
        self._setup_controls_layout.addWidget(self._shared_search_note)

        self._mode_toggle_btn = QPushButton()
        self._mode_toggle_btn.setCheckable(True)
        self._mode_toggle_btn.setChecked(False)
        self._mode_toggle_btn.setToolTip("")
        self._mode_toggle_btn.toggled.connect(self._on_optimizer_mode_toggled)
        self._mode_toggle_btn.toggled.connect(lambda _: self._save_session_state())
        self._setup_controls_layout.addWidget(self._mode_toggle_btn)

        self._minimize_variance_checkbox = QPushButton()
        self._minimize_variance_checkbox.setCheckable(True)
        self._minimize_variance_checkbox.setChecked(_saved_optimizer_flag("minimize_variance", True))
        self._bind_persistent_toggle(self._minimize_variance_checkbox, "room_optimizer.toggle.minimize_variance", "minimize_variance")
        self._minimize_variance_checkbox.toggled.connect(lambda _: self._save_session_state())
        self._setup_controls_layout.addWidget(self._minimize_variance_checkbox)

        self._avoid_lovers_checkbox = QPushButton()
        self._avoid_lovers_checkbox.setCheckable(True)
        self._avoid_lovers_checkbox.setChecked(_saved_optimizer_flag("avoid_lovers", True))
        self._avoid_lovers_checkbox.setToolTip(_tr("room_optimizer.tooltip.avoid_lovers"))
        self._bind_persistent_toggle(self._avoid_lovers_checkbox, "room_optimizer.toggle.avoid_lovers", "avoid_lovers")
        self._avoid_lovers_checkbox.toggled.connect(lambda _: self._save_session_state())
        self._setup_controls_layout.addWidget(self._avoid_lovers_checkbox)

        self._prefer_low_aggression_checkbox = QPushButton()
        self._prefer_low_aggression_checkbox.setCheckable(True)
        self._prefer_low_aggression_checkbox.setChecked(_saved_optimizer_flag("prefer_low_aggression", True))
        self._prefer_low_aggression_checkbox.setToolTip(_tr("room_optimizer.tooltip.prefer_low_aggression"))
        self._bind_persistent_toggle(self._prefer_low_aggression_checkbox, "room_optimizer.toggle.prefer_low_aggression", "prefer_low_aggression")
        self._prefer_low_aggression_checkbox.toggled.connect(lambda _: self._save_session_state())
        self._setup_controls_layout.addWidget(self._prefer_low_aggression_checkbox)

        self._prefer_high_libido_checkbox = QPushButton()
        self._prefer_high_libido_checkbox.setCheckable(True)
        self._prefer_high_libido_checkbox.setChecked(_saved_optimizer_flag("prefer_high_libido", True))
        self._prefer_high_libido_checkbox.setToolTip(_tr("room_optimizer.tooltip.prefer_high_libido"))
        self._bind_persistent_toggle(self._prefer_high_libido_checkbox, "room_optimizer.toggle.prefer_high_libido", "prefer_high_libido")
        self._prefer_high_libido_checkbox.toggled.connect(lambda _: self._save_session_state())
        self._setup_controls_layout.addWidget(self._prefer_high_libido_checkbox)

        self._maximize_throughput_checkbox = QPushButton()
        self._maximize_throughput_checkbox.setCheckable(True)
        self._maximize_throughput_checkbox.setChecked(_saved_optimizer_flag("maximize_throughput", False))
        self._maximize_throughput_checkbox.setToolTip(_tr("room_optimizer.tooltip.maximize_throughput"))
        self._bind_persistent_toggle(
            self._maximize_throughput_checkbox,
            "room_optimizer.toggle.maximize_throughput",
            "maximize_throughput",
        )
        self._maximize_throughput_checkbox.toggled.connect(lambda _: self._save_session_state())
        self._setup_controls_layout.addWidget(self._maximize_throughput_checkbox)

        # "Ignore Class Stat Priorities" — skips the per-mode stat priority
        # scoring bonus entirely. Useful when chasing all-7s, where no stat
        # is more valuable than any other.
        self._ignore_stat_priority_checkbox = QPushButton()
        self._ignore_stat_priority_checkbox.setCheckable(True)
        self._ignore_stat_priority_checkbox.setChecked(_saved_optimizer_flag("ignore_stat_priority", False))
        self._ignore_stat_priority_checkbox.setToolTip(
            _tr(
                "room_optimizer.tooltip.ignore_stat_priority",
                default="Disable class stat prioritization when scoring pairs. Use this when chasing all-7 stat lines.",
            )
        )
        self._bind_persistent_toggle(
            self._ignore_stat_priority_checkbox,
            "room_optimizer.toggle.ignore_stat_priority",
            "ignore_stat_priority",
        )
        self._ignore_stat_priority_checkbox.toggled.connect(lambda _: self._save_session_state())
        self._setup_controls_layout.addWidget(self._ignore_stat_priority_checkbox)

        # Kittens can't breed in-game (day 0 / day 1). When enabled, the
        # optimizer routes them to fallback rooms instead of wasting
        # breeding-room capacity on them.
        self._send_kittens_checkbox = QPushButton()
        self._send_kittens_checkbox.setCheckable(True)
        self._send_kittens_checkbox.setChecked(_saved_optimizer_flag("send_kittens_to_fallback", False))
        self._send_kittens_checkbox.setToolTip(
            _tr(
                "room_optimizer.tooltip.send_kittens_to_fallback",
                default="Route kittens (age 0-1) to fallback rooms since they can't breed yet. Eternal-youth cats are unaffected.",
            )
        )
        self._bind_persistent_toggle(
            self._send_kittens_checkbox,
            "room_optimizer.toggle.send_kittens_to_fallback",
            "send_kittens_to_fallback",
        )
        self._send_kittens_checkbox.toggled.connect(lambda _: self._save_session_state())
        self._setup_controls_layout.addWidget(self._send_kittens_checkbox)

        # Avoid placing cats carrying desired mutations into high-Evolution
        # rooms, and cats carrying desired disorders into high-Health rooms —
        # those room effects can strip the desired traits away.
        self._avoid_trait_loss_checkbox = QPushButton()
        self._avoid_trait_loss_checkbox.setCheckable(True)
        self._avoid_trait_loss_checkbox.setChecked(_saved_optimizer_flag("avoid_trait_loss", False))
        self._avoid_trait_loss_checkbox.setToolTip(
            _tr(
                "room_optimizer.tooltip.avoid_trait_loss",
                default="Avoid placing cats with desired mutations into high-Evolution rooms, and cats with desired disorders into high-Health rooms (those effects can strip the traits).",
            )
        )
        self._bind_persistent_toggle(
            self._avoid_trait_loss_checkbox,
            "room_optimizer.toggle.avoid_trait_loss",
            "avoid_trait_loss",
        )
        self._avoid_trait_loss_checkbox.toggled.connect(lambda _: self._save_session_state())
        self._setup_controls_layout.addWidget(self._avoid_trait_loss_checkbox)

        self._setup_controls_layout.addStretch(1)

        self._setup_info_panel = QWidget()
        self._setup_info_panel_layout = QVBoxLayout(self._setup_info_panel)
        self._setup_info_panel_layout.setContentsMargins(0, 0, 0, 0)
        self._setup_info_panel_layout.setSpacing(8)

        self._setup_info_title = QLabel()
        set_role(self._setup_info_title, "heading")
        self._setup_info_title.setWordWrap(True)
        self._setup_info_panel_layout.addWidget(self._setup_info_title)

        self._setup_info_subtitle = QLabel("")
        set_role(self._setup_info_subtitle, "hint")
        self._setup_info_subtitle.setWordWrap(True)
        self._setup_info_panel_layout.addWidget(self._setup_info_subtitle)

        self._setup_info_browser = QTextBrowser()
        self._setup_info_browser.setOpenExternalLinks(False)
        self._setup_info_browser.setFocusPolicy(Qt.NoFocus)
        self._setup_info_browser.setFrameShape(QFrame.NoFrame)
        set_role(self._setup_info_browser, "doc")
        self._setup_info_browser.document().setDefaultStyleSheet(theme.doc_css())
        self._setup_info_panel_layout.addWidget(self._setup_info_browser, 1)

        self._optimize_btn = QPushButton()
        self._optimize_btn.clicked.connect(lambda: self._calculate_optimal_distribution(use_sa=self._deep_optimize_btn.isChecked()))
        self._optimize_btn.setSizePolicy(QSizePolicy.Fixed, QSizePolicy.Fixed)
        set_role(self._optimize_btn, "primary")

        self._deep_optimize_btn = QPushButton()
        self._deep_optimize_btn.setCheckable(True)
        self._deep_optimize_btn.setChecked(_saved_optimizer_flag("use_sa", False))
        self._deep_optimize_btn.setSizePolicy(QSizePolicy.Fixed, QSizePolicy.Fixed)
        self._bind_persistent_toggle(self._deep_optimize_btn, "room_optimizer.toggle.use_sa", "use_sa")
        self._deep_optimize_btn.toggled.connect(lambda _: self._save_session_state())

        self._cancel_btn = QPushButton()
        self._cancel_btn.setText(_tr("room_optimizer.cancel_btn", default="Cancel"))
        self._cancel_btn.setSizePolicy(QSizePolicy.Fixed, QSizePolicy.Fixed)
        set_role(self._cancel_btn, "danger")
        self._cancel_btn.clicked.connect(self._cancel_optimization)
        self._cancel_btn.setVisible(False)

        self._import_planner_btn.setSizePolicy(QSizePolicy.Fixed, QSizePolicy.Fixed)
        self._top_actions_layout.addWidget(self._optimize_btn)
        self._top_actions_layout.addWidget(self._cancel_btn)
        self._top_actions_layout.addWidget(self._deep_optimize_btn)
        self._top_actions_layout.addWidget(self._import_planner_btn)
        self._top_actions_layout.addStretch(1)
        self._setup_splitter.addWidget(controls_wrap)
        self._setup_splitter.addWidget(self._setup_info_panel)
        self._setup_splitter.setStretchFactor(0, 3)
        self._setup_splitter.setStretchFactor(1, 2)
        self._setup_splitter.setSizes([540, 360])

        room_actions_box = QWidget()
        room_actions = QHBoxLayout(room_actions_box)
        room_actions.setContentsMargins(0, 0, 0, 0)
        room_actions.setSpacing(8)

        self._must_breed_action_btn = QPushButton()
        RoomOptimizerView._style_room_action_button(self._must_breed_action_btn)
        self._must_breed_action_btn.clicked.connect(lambda: self._apply_room_action("must_breed"))
        room_actions.addWidget(self._must_breed_action_btn)

        self._breeding_block_action_btn = QPushButton()
        RoomOptimizerView._style_room_action_button(self._breeding_block_action_btn, "danger")
        self._breeding_block_action_btn.clicked.connect(lambda: self._apply_room_action("breeding_block"))
        room_actions.addWidget(self._breeding_block_action_btn)

        self._pin_action_btn = QPushButton()
        RoomOptimizerView._style_room_action_button(self._pin_action_btn)
        self._pin_action_btn.setMinimumWidth(90)
        self._pin_action_btn.clicked.connect(lambda: self._apply_room_action("pin"))
        room_actions.addWidget(self._pin_action_btn)

        room_actions.addStretch()
        root.addWidget(room_actions_box)
        room_actions_box.hide()

        # Splitter to hold table and details pane
        self._splitter = QSplitter(Qt.Vertical)
        self._splitter.setObjectName("room_optimizer_splitter")

        # Results table
        self._table = QTableWidget(0, 7)
        self._table.setIconSize(QSize(60, 20))
        self._table.setHorizontalHeaderLabels([
            _tr("room_optimizer.table.room"),
            _tr("room_optimizer.table.type", default="Type"),
            _tr("room_optimizer.table.cats"),
            _tr("room_optimizer.table.expected_pairs"),
            _tr("room_optimizer.table.avg_stats"),
            _tr("room_optimizer.table.risk"),
            _tr("room_optimizer.table.details"),
        ])
        self._set_room_action_button_texts()
        if hasattr(self, "_details_pane") and self._details_pane is not None:
            self._details_pane.retranslate_ui()
        if hasattr(self, "_cat_locator") and self._cat_locator is not None:
            self._cat_locator.retranslate_ui()
        if hasattr(self, "_stat_priorities_tab") and self._stat_priorities_tab is not None:
            self._stat_priorities_tab.retranslate_ui()
        self._table.verticalHeader().setVisible(False)
        self._table.verticalHeader().setDefaultSectionSize(28)
        self._table.verticalHeader().setMinimumSectionSize(24)
        self._table.setSelectionMode(QAbstractItemView.ExtendedSelection)
        self._table.setSelectionBehavior(QAbstractItemView.SelectRows)
        self._table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self._table.setSortingEnabled(False)

        hh = self._table.horizontalHeader()
        hh.setStretchLastSection(True)
        hh.setSectionResizeMode(0, QHeaderView.Interactive)
        hh.setSectionResizeMode(1, QHeaderView.Interactive)
        hh.setSectionResizeMode(2, QHeaderView.Interactive)
        hh.setSectionResizeMode(3, QHeaderView.Interactive)
        hh.setSectionResizeMode(4, QHeaderView.Interactive)
        hh.setSectionResizeMode(5, QHeaderView.Interactive)
        hh.setSectionResizeMode(6, QHeaderView.Stretch)
        self._table.setColumnWidth(0, 140)
        self._table.setColumnWidth(1, 90)
        self._table.setColumnWidth(2, 290)
        self._table.setColumnWidth(3, 96)
        self._table.setColumnWidth(4, 88)
        self._table.setColumnWidth(5, 72)
        self._table.itemSelectionChanged.connect(self._on_table_selection_changed)

        self._splitter.addWidget(self._table)

        # Bottom tabs: Configure Rooms, Setup, Breeding Pairs, Cat Locator
        self._bottom_tabs = QTabWidget()

        # Tab 0: Configure Rooms
        self._bottom_tabs.addTab(self._configure_rooms_tab, _tr("room_optimizer.tab.configure_rooms"))

        # Tab 1: Class Stats
        self._bottom_tabs.addTab(self._stat_priorities_tab, _tr("room_optimizer.tab.stat_priorities", default="Class Stats"))

        # Tab 2: Setup
        self._bottom_tabs.addTab(self._setup_tab, _tr("room_optimizer.tab.setup"))

        # Tab 3: Breeding Pairs (existing detail panel)
        self._details_pane = RoomOptimizerDetailPanel()
        self._details_pane.set_mode_profiles(self._planner_mode_profiles)
        self._details_pane.set_navigate_to_cat_callback(self._navigate_to_cat_from_breeding_pairs)
        self._bottom_tabs.addTab(self._details_pane, _tr("room_optimizer.tab.breeding_pairs"))

        # Tab 4: Cat Locator
        self._cat_locator = RoomOptimizerCatLocator()
        self._bottom_tabs.addTab(self._cat_locator, _tr("room_optimizer.tab.cat_locator"))
        self._bottom_tabs.setCurrentIndex(3)
        self._bottom_tabs.currentChanged.connect(lambda _: self._save_session_state())

        self._splitter.addWidget(self._bottom_tabs)
        self._splitter.setSizes([180, 420])

        root.addWidget(self._splitter, 1)

        _enforce_min_font_in_widget_tree(self)
        # The shared table setup makes every column interactive; let the last
        # column take up the spare width so the tables fill their panes.
        for table in (self._table, self._details_pane._pairs_table,
                      self._details_pane._excluded_table, self._cat_locator._table):
            table.horizontalHeader().setStretchLastSection(True)
        self.retranslate_ui()
        self._restore_session_state()
        self._pending_initial_restore_run = bool(self._session_state.get("has_run", False))
        self._refresh_room_action_buttons()

    def _on_optimizer_mode_toggled(self, enabled: bool):
        self._set_mode_button_text(enabled)
        self._minimize_variance_checkbox.setChecked(False if enabled else _saved_optimizer_flag("minimize_variance", True))
        self._minimize_variance_checkbox.setEnabled(not enabled)
        self._minimize_variance_checkbox.setToolTip("" if not enabled else _tr("room_optimizer.tooltip.variance"))
        if hasattr(self, "_deep_optimize_btn"):
            self._deep_optimize_btn.setEnabled(True)
            self._deep_optimize_btn.setToolTip(
                _tr("room_optimizer.more_depth_tooltip", default="Use simulated annealing for a slower, deeper search.")
            )
        if hasattr(self, "_maximize_throughput_checkbox"):
            self._maximize_throughput_checkbox.setEnabled(not enabled)
        self._save_session_state()

    def _on_table_selection_changed(self):
        selected_ranges = self._table.selectedRanges()
        if not selected_ranges:
            self._selected_room_data = None
            self._details_pane.show_room(None)
            self._refresh_room_action_buttons()
            return

        row = selected_ranges[0].topRow()
        room_item = self._table.item(row, 0)
        if room_item:
            details_data = room_item.data(Qt.UserRole)
            self._selected_room_data = details_data if isinstance(details_data, dict) else None
            self._details_pane.show_room(self._selected_room_data)
            self._refresh_room_action_buttons()
        else:
            self._selected_room_data = None
            self._details_pane.show_room(None)
            self._refresh_room_action_buttons()

    def set_cats(self, cats: list[Cat], excluded_keys: set[int] = None):
        self._cats = cats
        self._cat_lookup = {cat.db_key: cat for cat in cats}
        # Combine explicit excluded_keys with blacklisted cats
        blacklisted_keys = {c.db_key for c in cats if c.is_blacklisted}
        self._excluded_keys = (excluded_keys or set()) | blacklisted_keys
        alive_count = len([c for c in cats if c.status != 'Gone'])
        excluded_count = len([c for c in cats if c.status != 'Gone' and c.db_key in self._excluded_keys])
        if excluded_count > 0:
            self._summary.setText(_tr("room_optimizer.summary.with_excluded",
                                       alive=alive_count, excluded=excluded_count))
        else:
            self._summary.setText(_tr("room_optimizer.summary.no_excluded",
                                       alive=alive_count))
        self._restore_session_state()
        self._on_planner_traits_changed()
        alive_count = len([c for c in self._cats if c.status != "Gone"])
        if self._session_state.get("has_run") and alive_count >= 2:
            cached = self._load_cached_results()
            if cached is not None:
                self._on_optimizer_result(cached)
                self._pending_initial_restore_run = False
                return
        if self._pending_initial_restore_run and alive_count >= 2:
            self._pending_initial_restore_run = False
            use_sa = bool(self._session_state.get("use_sa", False))
            if self._cache is None:
                self._pending_cache_recalc = True
                self._pending_cache_recalc_sa = use_sa
            else:
                self._calculate_optimal_distribution(use_sa=use_sa)
        elif self._auto_recalculate and self._session_state.get("has_run") and alive_count >= 2:
            use_sa = bool(self._session_state.get("use_sa", False))
            if self._cache is None:
                self._pending_cache_recalc = True
                self._pending_cache_recalc_sa = use_sa
            else:
                self._calculate_optimal_distribution(use_sa=use_sa)

    def set_available_rooms(self, rooms: list[str]):
        ordered = [room for room in ROOM_DISPLAY.keys() if room in set(rooms)]
        self._available_rooms = ordered or list(ROOM_DISPLAY.keys())
        if hasattr(self, "_room_priority_panel") and self._room_priority_panel is not None:
            self._room_priority_panel.set_available_rooms(self._available_rooms)

    def get_available_rooms(self) -> list[str]:
        return list(self._available_rooms)

    def set_navigate_to_pair_callback(self, callback):
        self._details_pane.set_navigate_to_pair_callback(callback)

    def set_room_summaries(self, summaries: list[FurnitureRoomSummary] | dict[str, FurnitureRoomSummary]):
        if isinstance(summaries, dict):
            self._room_summaries = {
                room: summary
                for room, summary in summaries.items()
                if room and isinstance(summary, FurnitureRoomSummary)
            }
        else:
            self._room_summaries = {
                summary.room: summary
                for summary in summaries
                if isinstance(summary, FurnitureRoomSummary) and summary.room
            }
        self._room_priority_panel.set_room_summaries(self._room_summaries)

    @property
    def room_priority_panel(self):
        return self._room_priority_panel

    @property
    def cat_locator(self):
        return self._cat_locator

    @property
    def save_path(self) -> Optional[str]:
        return self._save_path

    def save_session_state(self, **kwargs):
        self._save_session_state(**kwargs)

    def on_planner_traits_changed(self):
        self._on_planner_traits_changed()

    def get_room_config(self) -> list[dict]:
        return self._room_priority_panel.get_config()

    def _navigate_to_cat_from_breeding_pairs(self, cat_name_formatted: str):
        """Navigate to a cat by its formatted name (e.g. 'Fluffy (Female)')."""
        # Extract the cat name part (before the gender)
        cat_name = cat_name_formatted.split(" (")[0] if " (" in cat_name_formatted else cat_name_formatted

        # Find the cat by name
        for cat in self._cats:
            if cat.name == cat_name:
                # Call the cat locator's callback if available
                if self._cat_locator._navigate_to_cat_callback:
                    self._cat_locator._navigate_to_cat_callback(cat.db_key)
                return

    def set_cache(self, cache: Optional['BreedingCache']):
        self._cache = cache
        if cache is not None and self._pending_cache_recalc:
            self._pending_cache_recalc = False
            use_sa = self._pending_cache_recalc_sa
            self._pending_cache_recalc_sa = False
            self._calculate_optimal_distribution(use_sa=use_sa)

    def set_auto_recalculate(self, enabled: bool):
        self._auto_recalculate = bool(enabled)

    def set_save_path(self, save_path: Optional[str], *, refresh_existing: bool = True):
        self._save_path = save_path
        self._room_priority_panel.set_save_path(save_path)
        self._restore_session_state()
        self._pending_initial_restore_run = bool(self._session_state.get("has_run", False))
        self._pending_cache_recalc = False
        if refresh_existing and self._cats:
            self.set_cats(self._cats, self._excluded_keys)
            return
        self._on_planner_traits_changed()

    def set_planner_view(self, planner: 'MutationDisorderPlannerView'):
        if self._planner_view is not None and hasattr(self._planner_view, "traitsChanged"):
            try:
                self._planner_view.traitsChanged.disconnect(self._on_planner_traits_changed)
            except (TypeError, RuntimeError):
                pass
        self._planner_view = planner
        if self._planner_view is not None and hasattr(self._planner_view, "traitsChanged"):
            try:
                self._planner_view.traitsChanged.connect(self._on_planner_traits_changed)
            except (TypeError, RuntimeError):
                pass
        self._on_planner_traits_changed()
