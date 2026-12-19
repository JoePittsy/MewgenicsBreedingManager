"""PerfectCatPlannerView: stage-based planner for building perfect 7-base-stat lines."""
from __future__ import annotations

from typing import TYPE_CHECKING, Optional

from PySide6.QtWidgets import (
    QAbstractItemView, QFrame, QHBoxLayout, QHeaderView, QLabel, QLineEdit, QPushButton,
    QScrollArea, QSpinBox, QSplitter, QProgressBar, QTableWidget, QTabWidget,
    QVBoxLayout, QWidget,
)
from PySide6.QtCore import Qt, QSize, QTimer

from save_parser import Cat
from room_optimizer import (
    best_breeding_room_stimulation, build_room_configs,
)

from mewgenics.utils.localization import _tr
from mewgenics.utils.config import (
    _saved_optimizer_flag, _set_optimizer_flag,
)
from mewgenics.utils.planner_state import (
    _load_planner_state_value, _planner_import_traits_summary,
    _planner_import_traits_tooltip,
)
from mewgenics.utils.styling import _enforce_min_font_in_widget_tree

from .detail_panel import PerfectPlannerDetailPanel
from .guide_panel import PerfectPlannerGuidePanel
from .offspring_tracker import PerfectPlannerOffspringTracker
from .foundation_pairs import PerfectPlannerFoundationPairsPanel
from .session import _PerfectPlannerSessionMixin
from .calculation import _PerfectPlannerCalculationMixin

if TYPE_CHECKING:
    from mewgenics.models.breeding_cache import BreedingCache
    from mewgenics.views.mutation_planner import MutationDisorderPlannerView


class PerfectCatPlannerView(_PerfectPlannerSessionMixin, _PerfectPlannerCalculationMixin, QWidget):
    """Stage-based planner for building perfect 7-base-stat lines."""

    @staticmethod
    def _set_toggle_button_label(btn: QPushButton, label: str):
        state = _tr("common.on") if btn.isChecked() else _tr("common.off")
        btn.setText(_tr("bulk.label_template", label=label, state=state))

    @staticmethod
    def _bind_persistent_toggle(btn: QPushButton, label_key: str, key: str, *, default: Optional[str] = None):
        PerfectCatPlannerView._set_toggle_button_label(btn, _tr(label_key, default=default))
        btn.toggled.connect(lambda checked: _set_optimizer_flag(key, checked))
        btn.toggled.connect(lambda _: PerfectCatPlannerView._set_toggle_button_label(btn, _tr(label_key, default=default)))

    def __init__(self, parent=None):
        super().__init__(parent)
        # Deferred import to avoid circular dependency
        from mewgenics.views.room_optimizer import RoomOptimizerCatLocator
        self.setStyleSheet(
            "QWidget { background:#100e0b; }"
            "QLabel { color:#cfc6b4; }"
            "QTableWidget { background:#16140f; color:#efe8d9; border:1px solid #2c2821; }"
            "QHeaderView::section { background:#1c1914; color:#82a9c8; border:none; padding:4px; font-weight:bold; }"
            "QPushButton { background:#1c1914; color:#a0968a; border:1px solid #2c2821; "
            "border-radius:4px; padding:6px 12px; font-size:11px; }"
            "QPushButton:hover { background:#2c2821; color:#efe8d9; }"
            "QSpinBox, QDoubleSpinBox { background:#100e0b; color:#cfc6b4; border:1px solid #2c2821; "
            "border-radius:4px; padding:3px 6px; }"
        )
        self._cats: list[Cat] = []
        self._excluded_keys: set[int] = set()
        self._cache: Optional[BreedingCache] = None
        self._mutation_planner_view: Optional['MutationDisorderPlannerView'] = None
        self._mutation_planner_traits: list[dict] = []
        self._pending_stage_context: Optional[str] = None
        self._save_path: Optional[str] = None
        self._session_state: dict = _load_planner_state_value("perfect_planner_state", {})
        self._restoring_session_state = False
        self._import_mutation_btn: Optional[QPushButton] = None

        root = QVBoxLayout(self)
        root.setContentsMargins(12, 12, 12, 12)
        root.setSpacing(12)

        header = QHBoxLayout()
        self._title = QLabel(_tr("perfect_planner.title"))
        self._title.setStyleSheet("color:#efe8d9; font-size:18px; font-weight:bold;")
        self._summary = QLabel("")
        self._summary.setStyleSheet("color:#756d61; font-size:11px;")
        header.addWidget(self._title)
        header.addStretch()
        header.addWidget(self._summary)
        self._loading_bar = QProgressBar()
        self._loading_bar.setRange(0, 0)
        self._loading_bar.setFixedWidth(110)
        self._loading_bar.setFixedHeight(10)
        self._loading_bar.setTextVisible(False)
        self._loading_bar.setStyleSheet(
            "QProgressBar { background:#16140f; border:1px solid #2c2821; border-radius:4px; }"
            "QProgressBar::chunk { background:#4b6d89; border-radius:4px; }"
        )
        self._loading_bar.hide()
        header.addWidget(self._loading_bar)
        root.addLayout(header)

        self._desc = QLabel()
        self._desc.setWordWrap(True)
        self._desc.setStyleSheet("color:#82a9c8; font-size:11px;")
        root.addWidget(self._desc)

        controls_wrap = QScrollArea()
        controls_wrap.setWidgetResizable(True)
        controls_wrap.setHorizontalScrollBarPolicy(Qt.ScrollBarAsNeeded)
        controls_wrap.setVerticalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        controls_wrap.setFrameShape(QFrame.NoFrame)
        controls_wrap.setStyleSheet("QScrollArea { border:none; background:transparent; }")
        controls_box = QWidget()
        controls = QHBoxLayout(controls_box)
        controls.setSpacing(8)
        controls.setContentsMargins(0, 0, 0, 0)

        self._min_stats_label = QLabel(_tr("perfect_planner.min_stats"))
        self._min_stats_label.setStyleSheet("color:#a0968a; font-size:11px;")
        controls.addWidget(self._min_stats_label)

        self._min_stats_input = QLineEdit()
        self._min_stats_input.setPlaceholderText(_tr("perfect_planner.placeholder.min_stats"))
        self._min_stats_input.setFixedWidth(60)
        self._min_stats_input.setStyleSheet(
            "QLineEdit { background:#100e0b; color:#cfc6b4; border:1px solid #2c2821;"
            " border-radius:4px; padding:4px 8px; }"
        )
        self._min_stats_input.textChanged.connect(lambda _: self._save_session_state())
        controls.addWidget(self._min_stats_input)

        controls.addSpacing(12)

        self._max_risk_label = QLabel(_tr("perfect_planner.max_risk"))
        self._max_risk_label.setStyleSheet("color:#a0968a; font-size:11px;")
        controls.addWidget(self._max_risk_label)

        self._max_risk_input = QLineEdit()
        self._max_risk_input.setPlaceholderText(_tr("perfect_planner.placeholder.max_risk"))
        self._max_risk_input.setFixedWidth(60)
        self._max_risk_input.setStyleSheet(
            "QLineEdit { background:#100e0b; color:#cfc6b4; border:1px solid #2c2821;"
            " border-radius:4px; padding:4px 8px; }"
        )
        self._max_risk_input.textChanged.connect(lambda _: self._save_session_state())
        controls.addWidget(self._max_risk_input)

        controls.addSpacing(12)

        self._min_compat_label = QLabel(_tr(
            "perfect_planner.min_compat", default="Min breed %"
        ))
        self._min_compat_label.setStyleSheet("color:#a0968a; font-size:11px;")
        controls.addWidget(self._min_compat_label)

        self._min_compat_input = QSpinBox()
        self._min_compat_input.setRange(0, 100)
        self._min_compat_input.setValue(15)
        self._min_compat_input.setSuffix("%")
        self._min_compat_input.setFixedWidth(70)
        self._min_compat_input.setToolTip(_tr(
            "perfect_planner.min_compat_tooltip",
            default=(
                "Minimum per-roll breeding compatibility to keep a pair "
                "(wiki formula: 0.15 × CHA × libido × lover × sexuality).  "
                "The game auto-rejects pairs below 5%.  Default 15% filters "
                "out weak pairs while keeping reasonable options."
            ),
        ))
        self._min_compat_input.valueChanged.connect(lambda _: self._save_session_state())
        controls.addWidget(self._min_compat_input)

        controls.addSpacing(12)

        self._starter_label = QLabel(_tr("perfect_planner.start_pairs"))
        self._starter_label.setStyleSheet("color:#a0968a; font-size:11px;")
        controls.addWidget(self._starter_label)
        self._starter_pairs_input = QSpinBox()
        self._starter_pairs_input.setRange(1, 12)
        self._starter_pairs_input.setValue(4)
        self._starter_pairs_input.setFixedWidth(60)
        self._starter_pairs_input.setToolTip(_tr("perfect_planner.start_pairs_tooltip"))
        self._starter_pairs_input.valueChanged.connect(lambda _: self._save_session_state())
        controls.addWidget(self._starter_pairs_input)

        controls.addSpacing(12)

        self._stimulation_label = QLabel(_tr("perfect_planner.stimulation"))
        self._stimulation_label.setStyleSheet("color:#a0968a; font-size:11px;")
        controls.addWidget(self._stimulation_label)
        self._stimulation_input = QSpinBox()
        self._stimulation_input.setRange(0, 200)
        self._stimulation_input.setValue(50)
        self._stimulation_input.setFixedWidth(70)
        self._stimulation_input.setToolTip(_tr("perfect_planner.stimulation_tooltip"))
        self._stimulation_input.valueChanged.connect(lambda _: self._save_session_state())
        controls.addWidget(self._stimulation_input)

        controls.addSpacing(12)

        self._plan_btn = QPushButton(_tr("perfect_planner.build_plan"))
        self._plan_btn.setStyleSheet(
            "QPushButton { background:#3c5230; color:#efe8d9; border:1px solid #5f7f45; "
            "border-radius:4px; padding:6px 14px; font-size:11px; font-weight:bold; }"
            "QPushButton:hover { background:#5f7f45; }"
            "QPushButton:pressed { background:#3c5230; }"
        )
        self._plan_btn.clicked.connect(self._calculate_plan)
        controls.addWidget(self._plan_btn)

        controls.addSpacing(12)

        self._deep_optimize_btn = QPushButton()
        self._deep_optimize_btn.setCheckable(True)
        self._deep_optimize_btn.setChecked(_saved_optimizer_flag("perfect_planner_use_sa", False))
        self._deep_optimize_btn.setToolTip(_tr("perfect_planner.more_depth_tooltip", default="Use simulated annealing for a slower, deeper search."))
        self._deep_optimize_btn.setStyleSheet(
            "QPushButton { background:#2c2821; color:#b9d0e2; border:1px solid #6d3b23; "
            "border-radius:4px; padding:6px 12px; font-size:11px; font-weight:bold; }"
            "QPushButton:hover { background:#6d3b23; color:#efe8d9; }"
            "QPushButton:checked { background:#6d3b23; color:#efe8d9; border-color:#4b6d89; }"
            "QPushButton:pressed { background:#24201a; }"
            "QPushButton:disabled { background:#1c1914; color:#4b4539; border-color:#2c2821; }"
        )
        self._bind_persistent_toggle(
            self._deep_optimize_btn,
            "perfect_planner.more_depth",
            "perfect_planner_use_sa",
            default="More Depth",
        )
        self._deep_optimize_btn.toggled.connect(lambda _: self._save_session_state())
        controls.addWidget(self._deep_optimize_btn)

        self._import_mutation_btn = QPushButton(_tr(
            "perfect_planner.import_mutation.button",
            default="Import Mutation Planner",
        ))
        self._import_mutation_btn.setMinimumWidth(182)
        self._import_mutation_btn.clicked.connect(self._import_mutation_traits)
        controls.addWidget(self._import_mutation_btn)
        self._sync_mutation_import_button_state()

        self._avoid_lovers_checkbox = QPushButton()
        self._avoid_lovers_checkbox.setCheckable(True)
        self._avoid_lovers_checkbox.setChecked(_saved_optimizer_flag("perfect_planner_avoid_lovers", False))
        self._avoid_lovers_checkbox.setStyleSheet(
            "QPushButton { background:#1c1914; color:#a0968a; border:1px solid #2c2821; "
            "border-radius:4px; padding:6px 12px; font-size:11px; }"
            "QPushButton:checked { background:#6d3b23; color:#efe8d9; border:1px solid #a85a35; }"
            "QPushButton:hover { background:#2c2821; color:#efe8d9; }"
        )
        self._bind_persistent_toggle(self._avoid_lovers_checkbox, "perfect_planner.toggle.avoid_lovers", "perfect_planner_avoid_lovers")
        self._avoid_lovers_checkbox.toggled.connect(lambda _: self._save_session_state())
        controls.addWidget(self._avoid_lovers_checkbox)

        self._prefer_low_aggression_checkbox = QPushButton()
        self._prefer_low_aggression_checkbox.setCheckable(True)
        self._prefer_low_aggression_checkbox.setChecked(_saved_optimizer_flag("prefer_low_aggression", True))
        self._prefer_low_aggression_checkbox.setStyleSheet(
            "QPushButton { background:#1c1914; color:#a0968a; border:1px solid #2c2821; "
            "border-radius:4px; padding:6px 12px; font-size:11px; }"
            "QPushButton:checked { background:#3b1f1b; color:#efe8d9; border:1px solid #a54b40; }"
            "QPushButton:hover { background:#2c2821; color:#efe8d9; }"
        )
        self._bind_persistent_toggle(
            self._prefer_low_aggression_checkbox,
            "perfect_planner.toggle.prefer_low_aggression",
            "prefer_low_aggression",
        )
        self._prefer_low_aggression_checkbox.toggled.connect(lambda _: self._save_session_state())
        controls.addWidget(self._prefer_low_aggression_checkbox)

        self._prefer_high_libido_checkbox = QPushButton()
        self._prefer_high_libido_checkbox.setCheckable(True)
        self._prefer_high_libido_checkbox.setChecked(_saved_optimizer_flag("prefer_high_libido", True))
        self._prefer_high_libido_checkbox.setStyleSheet(
            "QPushButton { background:#1c1914; color:#a0968a; border:1px solid #2c2821; "
            "border-radius:4px; padding:6px 12px; font-size:11px; }"
            "QPushButton:checked { background:#3c5230; color:#efe8d9; border:1px solid #5f7f45; }"
            "QPushButton:hover { background:#2c2821; color:#efe8d9; }"
        )
        self._bind_persistent_toggle(
            self._prefer_high_libido_checkbox,
            "perfect_planner.toggle.prefer_high_libido",
            "prefer_high_libido",
        )
        self._prefer_high_libido_checkbox.toggled.connect(lambda _: self._save_session_state())
        controls.addWidget(self._prefer_high_libido_checkbox)

        controls.addStretch()

        controls_wrap.setWidget(controls_box)
        root.addWidget(controls_wrap)

        self._splitter = QSplitter(Qt.Vertical)
        self._splitter.setObjectName("perfect_planner_main_splitter")
        self._splitter.setStyleSheet("QSplitter::handle:vertical { background:#24201a; }")
        self._selected_stage_row = 0
        self._plan_refresh_timer = QTimer(self)
        self._plan_refresh_timer.setSingleShot(True)
        self._plan_refresh_timer.timeout.connect(self._calculate_plan)

        self._table = QTableWidget(0, 6)
        self._table.setIconSize(QSize(60, 20))
        self._table.setHorizontalHeaderLabels([
            _tr("perfect_planner.table.stage"),
            _tr("perfect_planner.table.goal"),
            _tr("perfect_planner.table.pairs"),
            _tr("perfect_planner.table.coverage"),
            _tr("perfect_planner.table.risk"),
            _tr("perfect_planner.table.details"),
        ])
        self._table.verticalHeader().setVisible(False)
        self._table.setSelectionMode(QAbstractItemView.SingleSelection)
        self._table.setSelectionBehavior(QAbstractItemView.SelectRows)
        self._table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        hh = self._table.horizontalHeader()
        hh.setStretchLastSection(False)
        hh.setSectionResizeMode(0, QHeaderView.Interactive)
        hh.setSectionResizeMode(1, QHeaderView.Interactive)
        hh.setSectionResizeMode(2, QHeaderView.Interactive)
        hh.setSectionResizeMode(3, QHeaderView.Interactive)
        hh.setSectionResizeMode(4, QHeaderView.Interactive)
        hh.setSectionResizeMode(5, QHeaderView.Interactive)
        self._table.setColumnWidth(0, 100)
        self._table.setColumnWidth(1, 260)
        self._table.setColumnWidth(2, 60)
        self._table.setColumnWidth(3, 60)
        self._table.setColumnWidth(4, 70)
        self._table.setColumnWidth(5, 400)
        self._table.itemSelectionChanged.connect(self._on_table_selection_changed)
        self._table.cellClicked.connect(self._on_stage_cell_clicked)
        self._splitter.addWidget(self._table)

        self._details_pane = PerfectPlannerDetailPanel()
        self._details_pane.setMinimumWidth(500)
        self._detail_actions_header = self._details_pane._actions_table.horizontalHeader()
        self._detail_actions_header.sectionResized.connect(lambda *_: self._save_session_state())
        self._detail_actions_header.sectionMoved.connect(lambda *_: self._save_session_state())
        self._detail_actions_header.sortIndicatorChanged.connect(lambda *_: self._save_session_state())
        self._bottom_splitter = QSplitter(Qt.Horizontal)
        self._bottom_splitter.setObjectName("perfect_planner_bottom_splitter")
        self._bottom_splitter.setStyleSheet("QSplitter::handle:horizontal { background:#24201a; }")
        self._bottom_splitter.setChildrenCollapsible(False)
        self._bottom_splitter.addWidget(self._details_pane)

        self._bottom_tabs = QTabWidget()
        self._bottom_tabs.setStyleSheet(
            "QTabWidget::pane { border:1px solid #24201a; background:#100e0b; }"
            "QTabBar::tab { background:#16140f; color:#a0968a; padding:6px 14px; border:1px solid #24201a;"
            " border-bottom:none; margin-right:2px; font-size:11px; }"
            "QTabBar::tab:selected { background:#1c1914; color:#efe8d9; font-weight:bold; }"
            "QTabBar::tab:hover { background:#24201a; color:#cfc6b4; }"
        )

        self._guide_panel = PerfectPlannerGuidePanel()
        self._bottom_tabs.addTab(self._guide_panel, _tr("perfect_planner.tab.planner_guide", default="Planner Guide"))

        self._foundation_panel = PerfectPlannerFoundationPairsPanel()
        self._foundation_panel.configChanged.connect(self._request_plan_refresh)
        self._bottom_tabs.addTab(self._foundation_panel, _tr("perfect_planner.tab.foundation_pairs", default="Foundation Pairs"))

        self._offspring_tracker = PerfectPlannerOffspringTracker()
        self._offspring_tracker._select_offspring_callback = self._on_offspring_selected
        self._bottom_tabs.addTab(
            self._offspring_tracker,
            _tr("perfect_planner.tab.offspring_tracker", default="Offspring Tracker"),
        )
        self._cat_locator = RoomOptimizerCatLocator()
        self._bottom_tabs.addTab(self._cat_locator, _tr("perfect_planner.tab.cat_locator"))
        self._bottom_tabs.setCurrentIndex(0)

        self._bottom_splitter.addWidget(self._bottom_tabs)
        self._bottom_splitter.setStretchFactor(0, 3)
        self._bottom_splitter.setStretchFactor(1, 2)
        self._bottom_splitter.setSizes([760, 520])
        self._splitter.addWidget(self._bottom_splitter)
        self._splitter.setSizes([200, 520])
        self._splitter.splitterMoved.connect(lambda *_: self._save_session_state())
        self._bottom_splitter.splitterMoved.connect(lambda *_: self._save_session_state())
        root.addWidget(self._splitter, 1)

        self.retranslate_ui()
        PerfectCatPlannerView._restore_session_state(self)
        _enforce_min_font_in_widget_tree(self)

    def set_loading_state(self, loading: bool):
        self._loading_bar.setVisible(bool(loading))

    def retranslate_ui(self):
        self._title.setText(_tr("perfect_planner.title"))
        self._desc.setText(_tr("perfect_planner.description"))
        self._min_stats_label.setText(_tr("perfect_planner.min_stats"))
        self._min_stats_input.setPlaceholderText(_tr("perfect_planner.placeholder.min_stats"))
        self._max_risk_label.setText(_tr("perfect_planner.max_risk"))
        self._max_risk_input.setPlaceholderText(_tr("perfect_planner.placeholder.max_risk"))
        self._starter_label.setText(_tr("perfect_planner.start_pairs"))
        self._starter_pairs_input.setToolTip(_tr("perfect_planner.start_pairs_tooltip"))
        self._stimulation_label.setText(_tr("perfect_planner.stimulation"))
        self._stimulation_input.setToolTip(_tr("perfect_planner.stimulation_tooltip"))
        self._plan_btn.setText(_tr("perfect_planner.build_plan"))
        self._import_mutation_btn.setText(_tr(
            "perfect_planner.import_mutation.button",
            default="Import Mutation Planner",
        ))
        self._set_toggle_button_label(self._deep_optimize_btn, _tr("perfect_planner.more_depth", default="More Depth"))
        self._deep_optimize_btn.setToolTip(_tr("perfect_planner.more_depth_tooltip", default="Use simulated annealing for a slower, deeper search."))
        self._sync_mutation_import_button_state()
        self._table.setHorizontalHeaderLabels([
            _tr("perfect_planner.table.stage"),
            _tr("perfect_planner.table.goal"),
            _tr("perfect_planner.table.pairs"),
            _tr("perfect_planner.table.coverage"),
            _tr("perfect_planner.table.risk"),
            _tr("perfect_planner.table.details"),
        ])
        self._bottom_tabs.setTabText(0, _tr("perfect_planner.tab.planner_guide", default="Planner Guide"))
        self._bottom_tabs.setTabText(1, _tr("perfect_planner.tab.foundation_pairs", default="Foundation Pairs"))
        self._bottom_tabs.setTabText(2, _tr("perfect_planner.tab.offspring_tracker", default="Offspring Tracker"))
        self._bottom_tabs.setTabText(3, _tr("perfect_planner.tab.cat_locator"))
        self._guide_panel.retranslate_ui()
        self._foundation_panel.retranslate_ui()
        self._set_toggle_button_label(self._avoid_lovers_checkbox, _tr("perfect_planner.toggle.avoid_lovers"))
        self._set_toggle_button_label(self._prefer_low_aggression_checkbox, _tr("perfect_planner.toggle.prefer_low_aggression"))
        self._set_toggle_button_label(self._prefer_high_libido_checkbox, _tr("perfect_planner.toggle.prefer_high_libido"))
        self._details_pane.retranslate_ui()
        self._details_pane.show_stage(None)
        self._cat_locator.retranslate_ui()
        self._offspring_tracker.retranslate_ui()

    def _request_plan_refresh(self):
        if not self._cats:
            return
        self._plan_refresh_timer.start(80)

    def _stage_data_for_row(self, row: int) -> Optional[dict]:
        if not (0 <= row < self._table.rowCount()):
            return None
        stage_item = self._table.item(row, 0)
        if stage_item is None:
            return None
        data = stage_item.data(Qt.UserRole)
        return data if isinstance(data, dict) else None

    def _show_stage_row(self, row: int, context_note: Optional[str] = None):
        data = self._stage_data_for_row(row)
        if isinstance(data, dict):
            self._details_pane.show_stage(data, context_note=context_note)
        else:
            self._details_pane.show_stage(None)

    def _on_table_selection_changed(self):
        selected_ranges = self._table.selectedRanges()
        if not selected_ranges:
            self._details_pane.show_stage(None)
            self._pending_stage_context = None
            return
        row = selected_ranges[0].topRow()
        self._selected_stage_row = row
        self._show_stage_row(row, context_note=self._pending_stage_context)
        self._pending_stage_context = None

    def _on_stage_cell_clicked(self, row: int, column: int):
        if not (0 <= row < self._table.rowCount()):
            return
        self._selected_stage_row = row
        self._table.selectRow(row)
        self._show_stage_row(row, context_note=self._pending_stage_context)
        self._pending_stage_context = None

    def _on_offspring_selected(self, row: dict):
        if not row:
            return
        if self._table.rowCount() <= 0:
            return
        pair_row = row.get("pair", row)
        children = pair_row.get("known_offspring", [])
        if children:
            offspring_names = ", ".join(child.name for child in children[:3])
            if len(children) > 3:
                offspring_names += f" +{len(children) - 3} more"
        else:
            offspring_names = "No tracked offspring"
        selected_child = row.get("child")
        selected_child_text = f" | Selected: {selected_child.name}" if selected_child is not None else ""
        context_note = (
            f"Selected offspring pair: {pair_row['cat_a'].name} x {pair_row['cat_b'].name}"
            f"{selected_child_text} | "
            f"Offspring: {offspring_names}"
        )
        self._pending_stage_context = context_note
        self._show_stage_row(self._selected_stage_row, context_note=context_note)
        self._request_plan_refresh()

    @property
    def cat_locator(self):
        return self._cat_locator

    @property
    def offspring_tracker(self):
        return self._offspring_tracker

    def sync_mutation_traits(self):
        self._sync_mutation_traits()

    def sync_mutation_import_button_state(self):
        self._sync_mutation_import_button_state()

    def save_session_state(self, **kwargs):
        self._save_session_state(**kwargs)

    def set_cats(self, cats: list[Cat], excluded_keys: set[int] = None):
        self.set_loading_state(True)
        try:
            self._cats = cats
            blacklisted_keys = {c.db_key for c in cats if c.is_blacklisted}
            self._excluded_keys = (excluded_keys or set()) | blacklisted_keys
            alive_count = len([c for c in cats if c.status != "Gone"])
            excluded_count = len([c for c in cats if c.status != "Gone" and c.db_key in self._excluded_keys])
            if excluded_count > 0:
                self._summary.setText(_tr("perfect_planner.summary.with_excluded", alive=alive_count, excluded=excluded_count))
            else:
                self._summary.setText(_tr("perfect_planner.summary.no_excluded", alive=alive_count))
            self._sync_mutation_traits()
            self._foundation_panel.set_cats([c for c in cats if c.status != "Gone" and c.db_key not in self._excluded_keys])
            if self._session_state.get("has_run") and len([c for c in cats if c.status != "Gone" and c.db_key not in self._excluded_keys]) >= 2:
                cached = self._load_cached_results()
                if cached is not None:
                    self._restore_from_cached_results(cached)
                else:
                    self._calculate_plan()
        finally:
            self.set_loading_state(False)

    def set_cache(self, cache: Optional[BreedingCache]):
        self._cache = cache

    def sync_from_room_config(self, room_config: list[dict], available_rooms: list[str] | None = None):
        room_configs = build_room_configs(room_config, available_rooms=available_rooms)
        if not room_configs:
            return

        stim = best_breeding_room_stimulation(room_configs, fallback=float(self._stimulation_input.value() or 50))
        stim_value = max(0, min(200, int(round(float(stim)))))

        self._stimulation_input.blockSignals(True)
        try:
            self._stimulation_input.setValue(stim_value)
        finally:
            self._stimulation_input.blockSignals(False)
        self._stimulation_input.setToolTip(
            f"{_tr('perfect_planner.stimulation_tooltip')} Current room default: {stim_value}"
        )

        self._save_session_state()

    def set_mutation_planner_view(self, planner: Optional['MutationDisorderPlannerView']):
        if self._mutation_planner_view is not None and hasattr(self._mutation_planner_view, "traitsChanged"):
            try:
                self._mutation_planner_view.traitsChanged.disconnect(self._on_mutation_traits_changed)
            except (TypeError, RuntimeError):
                pass
        self._mutation_planner_view = planner
        if self._mutation_planner_view is not None and hasattr(self._mutation_planner_view, "traitsChanged"):
            try:
                self._mutation_planner_view.traitsChanged.connect(self._on_mutation_traits_changed)
            except (TypeError, RuntimeError):
                pass
        self._sync_mutation_traits()
        self._sync_mutation_import_button_state()
        if self.isVisible() and self._cats:
            self._request_plan_refresh()

    def set_save_path(self, save_path: Optional[str], *, refresh_existing: bool = True):
        self._save_path = save_path
        self._foundation_panel.set_save_path(save_path, refresh_existing=refresh_existing)
        self._offspring_tracker.set_save_path(save_path, refresh_existing=refresh_existing)
        if refresh_existing and self._cats:
            self.set_cats(self._cats, self._excluded_keys)
            return
        self._restore_session_state()
        self._sync_mutation_traits()
        self._sync_mutation_import_button_state()

    def _sync_mutation_traits(self) -> bool:
        if self._mutation_planner_view is None:
            traits = []
        elif hasattr(self._mutation_planner_view, "get_traits_for_mode"):
            try:
                traits = self._mutation_planner_view.get_traits_for_mode("best_pairs")
            except Exception:
                traits = self._mutation_planner_view.get_selected_traits()
        else:
            traits = self._mutation_planner_view.get_selected_traits()
        normalized = [dict(t) for t in traits]
        if normalized == self._mutation_planner_traits:
            return False
        self._mutation_planner_traits = normalized
        return True

    def _mutation_import_button_label(self) -> str:
        if not self._mutation_planner_traits:
            return _tr("perfect_planner.import_mutation.none", default="No Best Pairs Mutations Imported")
        summary = _planner_import_traits_summary(self._mutation_planner_traits)
        return _tr("perfect_planner.import_mutation.imported", summary=summary, default=f"Best Pairs: {summary}")

    def _mutation_import_button_tooltip(self) -> str:
        tooltip = _planner_import_traits_tooltip(
            self._mutation_planner_traits,
            empty_text=_tr(
                "perfect_planner.import_mutation.tooltip_empty",
                default="Select Best Pairs traits in the mutation planner first.",
            ),
        )
        if self._mutation_planner_traits:
            return _tr(
                "perfect_planner.import_mutation.tooltip_prefix",
                default="Best Pairs mutations:\n{tooltip}",
            ).format(tooltip=tooltip)
        return tooltip

    def _on_mutation_traits_changed(self):
        changed = self._sync_mutation_traits()
        self._sync_mutation_import_button_state()
        if changed and self.isVisible():
            self._request_plan_refresh()

    def _sync_mutation_import_button_state(self):
        if self._import_mutation_btn is None:
            return
        active = bool(self._mutation_planner_traits)
        self._import_mutation_btn.setText(self._mutation_import_button_label())
        # Deferred import to avoid circular dependency
        from mewgenics.views.room_optimizer import RoomOptimizerView
        RoomOptimizerView._style_import_planner_button(self._import_mutation_btn, active=active)
        self._import_mutation_btn.setEnabled(True)
        self._import_mutation_btn.setToolTip(self._mutation_import_button_tooltip())

    def _import_mutation_traits(self):
        if not self._sync_mutation_traits():
            # Even if nothing changed, the user explicitly requested a refresh.
            pass
        if not self._mutation_planner_traits:
            return
        self._sync_mutation_import_button_state()
        self._request_plan_refresh()
