"""Widget construction for MutationDisorderPlannerView."""

from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QComboBox, QLineEdit, QSpinBox,
    QPushButton, QSplitter, QFrame, QScrollArea, QTableWidget, QAbstractItemView,
    QHeaderView,
)
from PySide6.QtCore import Qt, QSize

from mewgenics.utils.localization import _tr
from mewgenics.utils.planner_state import MUTATION_CLASS_MODES, _mutation_class_label


class _MutationPlannerUiMixin:
    """Builds the planner's widget tree."""

    def _build_ui(self):
        root = QVBoxLayout(self)
        root.setContentsMargins(10, 8, 10, 10)
        root.setSpacing(4)

        # Header
        header = QHBoxLayout()
        self._title = QLabel(_tr("mutation_planner.title"))
        self._title.setStyleSheet("color:#efe8d9; font-size:18px; font-weight:bold;")
        header.addWidget(self._title)
        self._mode_label = QLabel("Tree:")
        self._mode_label.setStyleSheet("color:#a0968a; font-size:11px;")
        header.addWidget(self._mode_label)
        self._mode_combo = QComboBox()
        self._mode_combo.setFixedWidth(130)
        self._mode_combo.setStyleSheet(
            "QComboBox { background:#100e0b; color:#cfc6b4; border:1px solid #2c2821;"
            " border-radius:4px; padding:4px 8px; }"
        )
        for mode in MUTATION_CLASS_MODES:
            self._mode_combo.addItem(_mutation_class_label(mode), mode)
        self._mode_combo.currentIndexChanged.connect(self._on_mode_changed)
        header.addWidget(self._mode_combo)
        self._show_tree_summary_btn = QPushButton("View Trees")
        self._show_tree_summary_btn.setFixedWidth(95)
        self._show_tree_summary_btn.clicked.connect(self._open_tree_summary_dialog)
        header.addWidget(self._show_tree_summary_btn)
        header.addStretch()
        root.addLayout(header)

        # Controls row
        controls = QHBoxLayout()
        controls.setSpacing(6)
        self._room_label = QLabel(_tr("mutation_planner.room"))
        self._room_combo = QComboBox()
        self._room_combo.setFixedWidth(200)
        self._room_combo.setStyleSheet(
            "QComboBox { background:#100e0b; color:#cfc6b4; border:1px solid #2c2821;"
            " border-radius:4px; padding:4px 8px; }"
        )
        self._room_combo.currentIndexChanged.connect(self._refresh_table)
        self._room_combo.currentIndexChanged.connect(lambda _: self._save_session_state())
        controls.addStretch()
        self._pair_label = QLabel(_tr("mutation_planner.pair_hint"))
        self._pair_label.setStyleSheet("color:#756d61; font-size:11px;")
        controls.addWidget(self._pair_label)
        root.addLayout(controls)

        # Target trait row
        trait_row = QHBoxLayout()
        trait_row.setSpacing(6)
        self._target_trait_label = QLabel(_tr("mutation_planner.target_trait"))
        trait_row.addWidget(self._target_trait_label)
        self._trait_search = QLineEdit()
        self._trait_search.setPlaceholderText(_tr("mutation_planner.search_placeholder"))
        self._trait_search.setFixedWidth(160)
        self._trait_search.setClearButtonEnabled(True)
        self._trait_search.setStyleSheet(
            "QLineEdit { background:#100e0b; color:#cfc6b4; border:1px solid #2c2821;"
            " border-radius:4px; padding:4px 8px; }"
        )
        self._trait_search.textChanged.connect(self._on_trait_search_changed)
        self._trait_search.textChanged.connect(lambda _: self._save_session_state())
        trait_row.addWidget(self._trait_search)
        self._trait_combo = QComboBox()
        self._trait_combo.setFixedWidth(300)
        self._trait_combo.setStyleSheet(
            "QComboBox { background:#100e0b; color:#cfc6b4; border:1px solid #2c2821;"
            " border-radius:4px; padding:4px 8px; }"
        )
        self._trait_combo.currentIndexChanged.connect(self._on_target_trait_changed)
        self._trait_combo.currentIndexChanged.connect(lambda _: self._save_session_state())
        trait_row.addWidget(self._trait_combo)
        self._trait_combo.setVisible(False)
        self._stimulation_label = QLabel(_tr("mutation_planner.stimulation"))
        trait_row.addWidget(self._stimulation_label)
        self._stim_spin = QSpinBox()
        self._stim_spin.setRange(0, 100)
        self._stim_spin.setValue(10)
        self._stim_spin.setFixedWidth(60)
        self._stim_spin.setStyleSheet(
            "QSpinBox { background:#100e0b; color:#cfc6b4; border:1px solid #2c2821;"
            " border-radius:4px; padding:4px; }"
        )
        self._stim_spin.valueChanged.connect(self._on_stim_changed)
        self._stim_spin.valueChanged.connect(lambda _: self._save_session_state())
        trait_row.addWidget(self._stim_spin)
        # "Add" button to add selected trait to the multi-select list
        self._deselect_traits_btn = QPushButton(_tr("mutation_planner.deselect_traits", default="Deselect"))
        self._deselect_traits_btn.setFixedWidth(90)
        self._deselect_traits_btn.setStyleSheet(
            "QPushButton { background:#2c2821; color:#f0d48f; border:1px solid #6d5520; "
            "border-radius:4px; padding:4px 8px; font-size:11px; font-weight:bold; }"
            "QPushButton:hover { background:#38332a; }"
        )
        self._deselect_traits_btn.clicked.connect(self._on_deselect_traits)
        trait_row.addWidget(self._deselect_traits_btn)
        self._add_trait_btn = QPushButton(_tr("mutation_planner.add_trait", default="Add Desired"))
        self._add_trait_btn.setFixedWidth(120)
        self._add_trait_btn.setStyleSheet(
            "QPushButton { background:#3c5230; color:#efe8d9; border:1px solid #5f7f45; "
            "border-radius:4px; padding:4px 8px; font-size:11px; font-weight:bold; }"
            "QPushButton:hover { background:#5f7f45; }"
        )
        self._add_trait_btn.clicked.connect(self._on_add_trait)
        trait_row.addWidget(self._add_trait_btn)
        self._add_trait_btn.setVisible(True)
        self._add_undesired_btn = QPushButton(_tr("mutation_planner.add_undesired", default="Add Undesired"))
        self._add_undesired_btn.setFixedWidth(120)
        self._add_undesired_btn.setStyleSheet(
            "QPushButton { background:#321f29; color:#eda59c; border:1px solid #6e322b; "
            "border-radius:4px; padding:4px 8px; font-size:11px; font-weight:bold; }"
            "QPushButton:hover { background:#5a3447; }"
        )
        self._add_undesired_btn.clicked.connect(self._on_add_undesired_trait)
        trait_row.addWidget(self._add_undesired_btn)
        self._remove_trait_btn = QPushButton(_tr("mutation_planner.remove_selected_trait", default="Remove Trait"))
        self._remove_trait_btn.setFixedWidth(120)
        self._remove_trait_btn.setStyleSheet(
            "QPushButton { background:#24201a; color:#d9695d; border:1px solid #3b1f1b; "
            "border-radius:4px; padding:4px 8px; font-size:11px; font-weight:bold; }"
            "QPushButton:hover { background:#2c2821; }"
        )
        self._remove_trait_btn.clicked.connect(self._on_remove_selected_trait)
        trait_row.addWidget(self._remove_trait_btn)
        # Master list of (display_text, user_data) for filtering
        self._trait_items_master: list[tuple[str, object]] = []
        self._trait_info_label = QLabel("")
        self._trait_info_label.setStyleSheet("color:#756d61; font-size:11px;")
        trait_row.addWidget(self._trait_info_label)
        self._trait_info_label.setVisible(False)
        trait_row.addStretch()
        root.addLayout(trait_row)

        # Main splitter: trait browser left, cat list + outcome panel right
        splitter = QSplitter(Qt.Horizontal)
        splitter.setObjectName("mutation_planner_main_splitter")
        splitter.setStyleSheet("QSplitter::handle { background:#2c2821; width:3px; }")
        self._splitter = splitter

        # Left: trait browser
        left = QWidget()
        left_layout = QVBoxLayout(left)
        left_layout.setContentsMargins(0, 0, 0, 0)
        left_layout.setSpacing(4)

        trait_detail = QFrame()
        trait_detail.setStyleSheet("QFrame { background:#100e0b; border:1px solid #2c2821; border-radius:4px; }")
        trait_detail_layout = QVBoxLayout(trait_detail)
        trait_detail_layout.setContentsMargins(8, 6, 8, 6)
        trait_detail_layout.setSpacing(3)
        self._trait_detail_title = QLabel(_tr("mutation_planner.target_trait"))
        self._trait_detail_title.setStyleSheet("color:#93b86f; font-size:12px; font-weight:bold;")
        trait_detail_layout.addWidget(self._trait_detail_title)
        self._trait_detail_meta = QLabel("")
        self._trait_detail_meta.setStyleSheet("color:#cfc6b4; font-size:11px;")
        self._trait_detail_meta.setWordWrap(True)
        trait_detail_layout.addWidget(self._trait_detail_meta)
        self._trait_detail_desc = QLabel(_tr("mutation_planner.no_traits_selected"))
        self._trait_detail_desc.setStyleSheet("color:#a0968a; font-size:11px;")
        self._trait_detail_desc.setWordWrap(True)
        trait_detail_layout.addWidget(self._trait_detail_desc)
        left_layout.addWidget(trait_detail)
        trait_detail.setVisible(False)

        self._trait_table = QTableWidget(0, 5)
        self._trait_table.setHorizontalHeaderLabels([
            "Sel",
            "Trait",
            "Type",
            "Cats",
            "Description",
        ])
        self._trait_table.verticalHeader().setVisible(False)
        self._trait_table.setSelectionBehavior(QAbstractItemView.SelectRows)
        self._trait_table.setSelectionMode(QAbstractItemView.ExtendedSelection)
        self._trait_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self._trait_table.setSortingEnabled(True)
        self._trait_table.setAlternatingRowColors(True)
        thh = self._trait_table.horizontalHeader()
        thh.setSectionResizeMode(0, QHeaderView.Fixed)
        thh.setSectionResizeMode(1, QHeaderView.Interactive)
        thh.setSectionResizeMode(2, QHeaderView.Interactive)
        thh.setSectionResizeMode(3, QHeaderView.Fixed)
        thh.setSectionResizeMode(4, QHeaderView.Stretch)
        self._trait_table.setColumnWidth(0, 30)
        self._trait_table.setColumnWidth(1, 160)
        self._trait_table.setColumnWidth(2, 120)
        self._trait_table.setColumnWidth(3, 45)
        self._trait_table.sortByColumn(2, Qt.AscendingOrder)
        self._trait_table.selectionModel().selectionChanged.connect(self._on_trait_table_selection_changed)
        left_layout.addWidget(self._trait_table)
        splitter.addWidget(left)

        # Right: room selector header + vertical splitter with cat list (top),
        # selected traits (middle), outcome (bottom)
        right = QWidget()
        right_layout = QVBoxLayout(right)
        right_layout.setContentsMargins(0, 0, 0, 0)
        right_layout.setSpacing(2)
        right_header = QHBoxLayout()
        right_header.setSpacing(6)
        right_header.addWidget(self._room_label)
        right_header.addWidget(self._room_combo)
        right_header.addStretch()
        right_layout.addLayout(right_header)

        right_splitter = QSplitter(Qt.Vertical)
        right_splitter.setObjectName("mutation_planner_right_splitter")
        right_splitter.setStyleSheet("QSplitter::handle { background:#2c2821; height:3px; }")
        self._right_splitter = right_splitter

        # -- Cat table --
        self._cat_table = QTableWidget(0, 7)
        self._cat_table.setIconSize(QSize(60, 20))
        self._cat_table.setHorizontalHeaderLabels([
            _tr("mutation_planner.table.name"),
            _tr("mutation_planner.table.gender"),
            _tr("mutation_planner.table.age"),
            _tr("mutation_planner.table.sum"),
            _tr("mutation_planner.table.mutations"),
            _tr("mutation_planner.table.passives_disorders"),
            _tr("mutation_planner.table.abilities"),
        ])
        self._cat_table.verticalHeader().setVisible(False)
        self._cat_table.setSelectionBehavior(QAbstractItemView.SelectRows)
        self._cat_table.setSelectionMode(QAbstractItemView.ExtendedSelection)
        self._cat_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self._cat_table.setSortingEnabled(True)
        self._cat_table.setAlternatingRowColors(True)
        hh = self._cat_table.horizontalHeader()
        hh.setSectionResizeMode(0, QHeaderView.Interactive)
        hh.setSectionResizeMode(1, QHeaderView.Interactive)
        hh.setSectionResizeMode(2, QHeaderView.Interactive)
        hh.setSectionResizeMode(3, QHeaderView.Interactive)
        hh.setSectionResizeMode(4, QHeaderView.Stretch)
        hh.setSectionResizeMode(5, QHeaderView.Stretch)
        hh.setSectionResizeMode(6, QHeaderView.Stretch)
        self._cat_table.setColumnWidth(0, 130)
        self._cat_table.setColumnWidth(1, 50)
        self._cat_table.setColumnWidth(2, 40)
        self._cat_table.setColumnWidth(3, 50)
        self._cat_table.sortByColumn(0, Qt.AscendingOrder)
        self._cat_table.selectionModel().selectionChanged.connect(self._on_selection_changed)
        right_splitter.addWidget(self._cat_table)

        # -- Selected traits panel --
        traits_panel = QWidget()
        self._traits_panel = traits_panel
        traits_panel.setStyleSheet("QWidget { background:#100e0b; }")
        traits_panel_layout = QVBoxLayout(traits_panel)
        traits_panel_layout.setContentsMargins(6, 4, 6, 4)
        traits_panel_layout.setSpacing(3)
        traits_header = QHBoxLayout()
        traits_header.setContentsMargins(0, 0, 0, 0)
        self._traits_title = QLabel(_tr("mutation_planner.selected_traits"))
        self._traits_title.setStyleSheet("color:#93b86f; font-size:12px; font-weight:bold;")
        traits_header.addWidget(self._traits_title)
        traits_header.addStretch()
        self._clear_traits_btn = QPushButton(_tr("mutation_planner.clear_all"))
        self._clear_traits_btn.setFixedHeight(22)
        self._clear_traits_btn.setStyleSheet(
            "QPushButton { background:#24201a; color:#d9695d; border:1px solid #3b1f1b; "
            "border-radius:3px; padding:2px 8px; font-size:10px; }"
            "QPushButton:hover { background:#2c2821; }"
        )
        self._clear_traits_btn.clicked.connect(self._on_clear_all_traits)
        traits_header.addWidget(self._clear_traits_btn)
        self._find_pairs_btn = QPushButton(_tr("mutation_planner.find_best_pairs"))
        self._find_pairs_btn.setFixedHeight(22)
        self._find_pairs_btn.setStyleSheet(
            "QPushButton { background:#3c5230; color:#efe8d9; border:1px solid #5f7f45; "
            "border-radius:3px; padding:2px 8px; font-size:10px; font-weight:bold; }"
            "QPushButton:hover { background:#5f7f45; }"
        )
        self._find_pairs_btn.clicked.connect(self._on_find_best_pairs)
        traits_header.addWidget(self._find_pairs_btn)
        traits_panel_layout.addLayout(traits_header)

        # Scroll area for trait rows
        self._traits_list_widget = QWidget()
        self._traits_list_layout = QVBoxLayout(self._traits_list_widget)
        self._traits_list_layout.setContentsMargins(0, 0, 0, 0)
        self._traits_list_layout.setSpacing(2)
        self._traits_list_layout.addStretch()
        traits_scroll = QScrollArea()
        traits_scroll.setWidgetResizable(True)
        traits_scroll.setFrameShape(QFrame.NoFrame)
        traits_scroll.setStyleSheet("QScrollArea { border:none; background:transparent; }")
        traits_scroll.setWidget(self._traits_list_widget)
        traits_panel_layout.addWidget(traits_scroll, 1)
        self._traits_empty_label = QLabel(_tr("mutation_planner.no_traits_selected"))
        self._traits_empty_label.setStyleSheet("color:#4b4539; font-size:10px;")
        self._traits_empty_label.setWordWrap(True)
        traits_panel_layout.addWidget(self._traits_empty_label)
        right_splitter.addWidget(traits_panel)

        # -- Outcome panel --
        self._outcome_scroll = QScrollArea()
        self._outcome_scroll.setWidgetResizable(True)
        self._outcome_scroll.setFrameShape(QFrame.NoFrame)
        self._outcome_scroll.setStyleSheet("QScrollArea { border:none; background:#100e0b; }")
        self._outcome_widget = QWidget()
        self._outcome_layout = QVBoxLayout(self._outcome_widget)
        self._outcome_layout.setContentsMargins(12, 8, 12, 8)
        self._outcome_layout.setSpacing(6)
        self._outcome_placeholder = QLabel(_tr("mutation_planner.outcome.placeholder_initial"))
        self._outcome_placeholder.setStyleSheet("color:#4b4539; font-size:12px;")
        self._outcome_placeholder.setWordWrap(True)
        self._outcome_layout.addWidget(self._outcome_placeholder)
        self._outcome_layout.addStretch()
        self._outcome_scroll.setWidget(self._outcome_widget)
        right_splitter.addWidget(self._outcome_scroll)

        right_splitter.setSizes([260, 180, 360])
        right_layout.addWidget(right_splitter, 1)
        splitter.addWidget(right)

        splitter.setSizes([500, 500])
        root.addWidget(splitter, 1)
        self.retranslate_ui()
