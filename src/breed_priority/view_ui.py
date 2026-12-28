"""Widget construction for BreedPriorityView (top bar, scope/weights panels,
score table, trait tabs, children and risk panels).

Mixin for :class:`breed_priority.BreedPriorityView`; relies on state
initialised in ``BreedPriorityView.__init__``.
"""

from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QSplitter, QSizePolicy, QFrame,
    QScrollArea, QTableWidget, QHeaderView, QAbstractItemView, QListWidget,
    QButtonGroup, QCheckBox, QPushButton, QGridLayout, QTabWidget,
)
from PySide6.QtCore import Qt

from mewgenics.theme import set_role
from mewgenics.utils.styling import _sec

from .collapsible_splitter import LEFT_PANEL_W, CollapseSplitter
from .scoring import WEIGHT_UI_ROWS, SCORE_HEADER_7_COUNT
from .columns import (
    COL_NAME, COL_LOC, COL_INJ, _COL_STAT_START, _NUM_STAT_COLS, _SCORE_COLS,
    _COL_SCORE_START, COL_SCORE, _ALL_HEADERS, _ALL_HEADER_LABELS, _SEP_COLS,
    _SEP_WIDTH, _COL_MIN_WIDTH,
)
from .delegates import (
    _BothModeDelegate, _FastTooltipFilter, _HateRowOverlay, _HeaderTooltipFilter,
    _IntParamSpin, _ListTooltipFilter, _SeparatorDelegate, _SortHighlightHeader,
    _TraitChipDelegate, _TraitNameDelegate, _WeightSpin,
)


def _sentence(text: str) -> str:
    """Sentence-case a short UI label ("Genetic Safety Risk" -> "Genetic safety risk").

    Words that are all capitals (stat names such as CHA) are left alone.
    """
    words = text.split(" ")
    out = []
    for i, w in enumerate(words):
        if i == 0 or not w or w.isupper() or not w[:1].isupper():
            out.append(w)
        else:
            out.append(w[:1].lower() + w[1:])
    return " ".join(out)


class UiBuildMixin:
    """BreedPriorityView: widget construction."""

    # ── UI build ──────────────────────────────────────────────────────────────

    def _make_trait_table(self) -> QTableWidget:
        t = QTableWidget()
        t.setColumnCount(2)
        t.setHorizontalHeaderLabels(["Trait", "Rating"])
        t.setEditTriggers(QAbstractItemView.NoEditTriggers)
        t.setSelectionMode(QAbstractItemView.NoSelection)
        t.verticalHeader().setVisible(False)
        t.setShowGrid(False)
        t.setAlternatingRowColors(True)
        hh = t.horizontalHeader()
        hh.setSectionResizeMode(0, QHeaderView.Interactive)
        hh.setSectionResizeMode(1, QHeaderView.Fixed)
        t.setColumnWidth(0, 180)
        t.setColumnWidth(1, 115)
        _FastTooltipFilter(t)   # fast tooltip on the trait name column
        t.setItemDelegateForColumn(0, _TraitNameDelegate(t))
        return t

    @staticmethod
    def _make_banner(text: str, role: str) -> QWidget:
        """One-line status strip above the score table.

        *role* is a text role ("warn", "body", ...) for the message; the strip
        itself sits on the toolbar ground with a hairline below.
        """
        w = QWidget()
        set_role(w, "toolbar")
        hb = QHBoxLayout(w)
        hb.setContentsMargins(14, 0, 14, 0)
        hb.setSpacing(10)

        text_lbl = QLabel(text)
        text_lbl.setAlignment(Qt.AlignVCenter | Qt.AlignLeft)
        set_role(text_lbl, role)

        hb.addWidget(text_lbl)
        hb.addStretch()
        w.setFixedHeight(30)
        return w

    # ── UI builder helpers ──────────────────────────────────────────────────

    def _build_top_bar(self) -> QWidget:
        """Build the header bar with display mode, heatmap, and show-stats controls."""
        top_bar = QWidget()
        set_role(top_bar, "toolbar")
        top_bar.setFixedHeight(48)
        hb = QHBoxLayout(top_bar)
        hb.setContentsMargins(16, 0, 16, 0)
        hb.setSpacing(8)
        title_lbl = QLabel("Detailed scoring")
        set_role(title_lbl, "title")
        hb.addWidget(title_lbl)
        hb.addSpacing(12)

        self._btn_stats_overview = QPushButton("Current stats…")
        self._btn_stats_overview.setToolTip(
            "Open a window showing all cats' current stats (base + injuries),\n"
            "with a toggle to include or exclude injury modifiers."
        )
        self._btn_stats_overview.clicked.connect(self._open_stats_overview)
        hb.addWidget(self._btn_stats_overview)

        self._btn_complex_weights = QPushButton("Complex weights…")
        self._btn_complex_weights.setToolTip(
            "Define custom scoring rules that add or subtract points\n"
            "when a cat meets a set of conditions. Each enabled rule\n"
            "creates its own column in the scoring table."
        )
        self._btn_complex_weights.clicked.connect(self._open_complex_weights)
        hb.addWidget(self._btn_complex_weights)
        hb.addStretch()

        # Segmented Score / Values / Both control
        self._btn_mode_score   = QPushButton("Score")
        self._btn_mode_values  = QPushButton("Values")
        self._btn_mode_both    = QPushButton("Both")
        for _b in (self._btn_mode_score, self._btn_mode_values, self._btn_mode_both):
            _b.setCheckable(True)
        _mode_init = {"score": self._btn_mode_score, "values": self._btn_mode_values,
                      "both": self._btn_mode_both}
        _mode_init.get(self._display_mode, self._btn_mode_score).setChecked(True)
        self._display_mode_group = QButtonGroup(self)
        self._display_mode_group.setExclusive(True)
        self._display_mode_group.addButton(self._btn_mode_score,   0)
        self._display_mode_group.addButton(self._btn_mode_values,  1)
        self._display_mode_group.addButton(self._btn_mode_both,    2)
        self._display_mode_group.idToggled.connect(self._on_display_mode_changed)
        _seg_w = QWidget()
        _seg_l = QHBoxLayout(_seg_w)
        _seg_l.setSpacing(2)
        _seg_l.setContentsMargins(0, 0, 0, 0)
        for _b in (self._btn_mode_score, self._btn_mode_values, self._btn_mode_both):
            _seg_l.addWidget(_b)
        hb.addWidget(_seg_w)
        hb.addSpacing(10)

        # Separate heatmap toggle button
        self._btn_heatmap_toggle = QPushButton("Heatmap")
        self._btn_heatmap_toggle.setCheckable(True)
        self._btn_heatmap_toggle.setChecked(self._heatmap_on)
        self._btn_heatmap_toggle.toggled.connect(self._on_heatmap_toggled)
        hb.addWidget(self._btn_heatmap_toggle)

        # Heatmap algorithm selector (Column vs Row normalisation)
        self._btn_heat_col = QPushButton("Column")
        self._btn_heat_col.setToolTip(
            "Compare cats against each other within each column.\n"
            "The cat with the best score in a column gets the brightest bar.\n"
            "Good for finding which cats stand out in each category."
        )
        self._btn_heat_row = QPushButton("Row")
        self._btn_heat_row.setToolTip(
            "Compare columns against each other for each cat.\n"
            "The column with the highest score for a cat gets the brightest bar.\n"
            "Good for seeing each cat's strongest and weakest traits at a glance."
        )
        for _hb in (self._btn_heat_col, self._btn_heat_row):
            _hb.setCheckable(True)
        (self._btn_heat_col if self._heat_algo == "column" else self._btn_heat_row).setChecked(True)
        self._heat_algo_group = QButtonGroup(self)
        self._heat_algo_group.setExclusive(True)
        self._heat_algo_group.addButton(self._btn_heat_col, 0)
        self._heat_algo_group.addButton(self._btn_heat_row, 1)
        self._heat_algo_group.idToggled.connect(self._on_heat_algo_changed)
        self._heat_algo_w = QWidget()
        _hal = QHBoxLayout(self._heat_algo_w)
        _hal.setSpacing(2)
        _hal.setContentsMargins(0, 0, 0, 0)
        self._ha_lbl = QLabel("by")
        set_role(self._ha_lbl, "hint")
        _hal.addWidget(self._ha_lbl)
        _hal.addSpacing(4)
        _hal.addWidget(self._btn_heat_col)
        _hal.addWidget(self._btn_heat_row)
        self._update_heat_options_enabled()
        hb.addWidget(self._heat_algo_w)
        hb.addSpacing(10)

        self._chk_show_stats = QCheckBox("Show stats")
        self._chk_show_stats.setToolTip(
            "Show individual STR/DEX/CON/INT/SPD/CHA/LCK stat columns."
        )
        self._chk_show_stats.setChecked(self._show_stats)
        self._chk_show_stats.stateChanged.connect(self._on_show_stats_changed)
        hb.addWidget(self._chk_show_stats)
        return top_bar

    def _build_scope_panel(self, layout):
        """Build the scope + options + filters section into the given layout."""
        layout.addWidget(_sec("Comparison scope"))

        _ac_row = QWidget()
        _ac_h = QHBoxLayout(_ac_row)
        _ac_h.setContentsMargins(0, 0, 0, 0)
        _ac_h.setSpacing(3)
        self._chk_all_cats = QCheckBox("All cats")
        self._chk_all_cats.setChecked(True)
        self._chk_all_cats.stateChanged.connect(self._on_all_cats_changed)
        _ac_h.addWidget(self._chk_all_cats)
        _scope_vsep = QFrame()
        _scope_vsep.setFrameShape(QFrame.VLine)
        _scope_vsep.setFixedWidth(1)
        _ac_h.addWidget(_scope_vsep)
        for _leg_txt, _leg_tip in (("M", "Share of males"), ("F", "Share of females"),
                                   ("?", "Share of unknown gender")):
            _leg = QLabel(_leg_txt)
            _leg.setFixedWidth(38)
            _leg.setToolTip(_leg_tip)
            set_role(_leg, "section")
            _leg.setAlignment(Qt.AlignRight | Qt.AlignVCenter)
            _ac_h.addWidget(_leg)
        _gen_leg = QLabel("Risk")
        _gen_leg.setFixedWidth(44)
        _gen_leg.setToolTip("Average inbreeding risk between cats in the room")
        set_role(_gen_leg, "section")
        _gen_leg.setAlignment(Qt.AlignRight | Qt.AlignVCenter)
        _ac_h.addWidget(_gen_leg)
        layout.addWidget(_ac_row)

        sep = QFrame()
        sep.setFrameShape(QFrame.HLine)
        layout.addWidget(sep)

        self._room_checks_widget = QWidget()
        self._room_checks_vb = QVBoxLayout(self._room_checks_widget)
        self._room_checks_vb.setContentsMargins(6, 0, 0, 0)
        self._room_checks_vb.setSpacing(2)
        layout.addWidget(self._room_checks_widget)

        layout.addSpacing(10)
        layout.addWidget(_sec("Options"))

        self._chk_hide_kittens = QCheckBox("Hide kittens")
        self._chk_hide_kittens.setToolTip(
            "Exclude kittens (age 1) from the list and from scoring comparisons."
        )
        self._chk_hide_kittens.setChecked(self._hide_kittens)
        self._chk_hide_kittens.stateChanged.connect(self._on_hide_kittens_changed)
        layout.addWidget(self._chk_hide_kittens)

        self._chk_hide_out_of_scope = QCheckBox("Hide out-of-scope cats")
        self._chk_hide_out_of_scope.setToolTip(
            "Only show cats that are within the current comparison scope."
        )
        self._chk_hide_out_of_scope.setChecked(self._hide_out_of_scope)
        self._chk_hide_out_of_scope.stateChanged.connect(self._on_hide_out_of_scope_changed)
        layout.addWidget(self._chk_hide_out_of_scope)

        self._chk_use_current_stats = QCheckBox("Use current stats")
        self._chk_use_current_stats.setToolTip(
            "Score and display using current stats (base + modifiers/injuries)\n"
            "instead of base genetic stats only."
        )
        self._chk_use_current_stats.setChecked(self._use_current_stats)
        self._chk_use_current_stats.stateChanged.connect(self._on_use_current_stats_changed)
        layout.addWidget(self._chk_use_current_stats)

        self._chk_add_mutation_stats = QCheckBox("Add mutation stats")
        self._chk_add_mutation_stats.setToolTip(
            "Add each mutation's stat bonuses (e.g. STR+2, DEX-1) on top of\n"
            "the selected stat source when scoring and displaying."
        )
        self._chk_add_mutation_stats.setChecked(self._add_mutation_stats)
        self._chk_add_mutation_stats.stateChanged.connect(self._on_add_mutation_stats_changed)
        layout.addWidget(self._chk_add_mutation_stats)

        layout.addSpacing(6)
        _filter_row = QHBoxLayout()
        _filter_row.setContentsMargins(0, 0, 0, 0)
        _filter_row.setSpacing(4)
        self._filter_btn = QPushButton("Filters…")
        self._filter_btn.setToolTip("Open filter settings to hide cats that don't match criteria.")
        self._filter_btn.clicked.connect(self._open_filters)
        _filter_row.addWidget(self._filter_btn)

        self._filter_toggle = QPushButton("On")
        self._filter_toggle.setCheckable(True)
        self._filter_toggle.setChecked(bool(self._filters_enabled))
        self._filter_toggle.setFixedWidth(48)
        self._filter_toggle.setToolTip("Toggle filters on/off without clearing them.")
        self._filter_toggle.clicked.connect(self._on_filter_toggle)
        _filter_row.addWidget(self._filter_toggle)

        layout.addLayout(_filter_row)
        self._update_filter_btn()

    def _build_weights_panel(self, layout):
        """Build the weights grid + reset/info buttons into the given layout."""
        layout.addSpacing(10)
        layout.addWidget(_sec("Weights"))

        weights_widget = QWidget()
        wg = QGridLayout(weights_widget)
        wg.setContentsMargins(0, 0, 0, 0)
        wg.setHorizontalSpacing(4)
        wg.setVerticalSpacing(3)
        # (Step sizes are on the arrow tooltips: small steps left, 5 right.)
        r = 1   # grid row index (separators consume a row too)
        for key, label in WEIGHT_UI_ROWS:
            if key is None:
                # Thin separator line spanning both columns
                _sep = QFrame()
                _sep.setFrameShape(QFrame.HLine)
                wg.addWidget(_sep, r, 0, 1, 2)
                r += 1
                continue
            if isinstance(label, tuple):
                # Paired option: group name left, sub-label right (e.g. "Aggro | High")
                group_text, sub_text = label
                lbl = QWidget()
                _lh = QHBoxLayout(lbl)
                _lh.setContentsMargins(0, 0, 0, 0)
                _lh.setSpacing(2)
                _grp = QLabel(_sentence(group_text))
                set_role(_grp, "body")
                _lh.addWidget(_grp)
                _lh.addStretch()
                _sub = QLabel(_sentence(sub_text))
                set_role(_sub, "hint")
                _lh.addWidget(_sub)
            else:
                # Sub-items ("  └ threshold") are indented instead of drawn
                # with a box-drawing glyph.
                is_subitem = label.startswith("  └")
                if is_subitem:
                    lbl = QLabel(_sentence(label.replace("└", "").strip()))
                    lbl.setIndent(14)
                    set_role(lbl, "hint")
                else:
                    lbl = QLabel(_sentence(label))
                    set_role(lbl, "body")
            _INT_PARAM_RANGES = {
                "stat_7_threshold":      (1, 20),
                "age_threshold":         (1, 30),
                "seven_sub_threshold":   (1, 20),
                "gene_risk_threshold":   (0, 50),
                "gene_risk_penalty_scale": (1, 100),
            }
            if key in _INT_PARAM_RANGES:
                _mn, _mx = _INT_PARAM_RANGES[key]
                spin = _IntParamSpin(int(round(self._weights[key])), min_val=_mn, max_val=_mx)
            else:
                spin = _WeightSpin(self._weights[key])
            spin.valueChanged.connect(lambda val, k=key: self._on_weight_changed(k, val))
            wg.addWidget(lbl,  r, 0)
            wg.addWidget(spin, r, 1)
            self._weight_spins[key] = spin
            r += 1

        reset_btn = QPushButton("Reset")
        reset_btn.setToolTip("Reset all weights to defaults")
        reset_btn.clicked.connect(self._reset_weights)

        info_btn = QPushButton("Reference")
        info_btn.setToolTip("Show scoring weights reference")
        info_btn.clicked.connect(self._show_weights_popup)

        btn_row = r
        wg.addWidget(reset_btn, btn_row, 0)
        wg.addWidget(info_btn,  btn_row, 1)
        layout.addWidget(weights_widget)

    def _build_score_table_section(self) -> QWidget:
        """Build the score table with profile bar, banners, and delegates."""
        self._score_table = QTableWidget()
        self._score_table.setColumnCount(len(_ALL_HEADERS))
        shh = _SortHighlightHeader(self._score_table)
        shh.setSectionsClickable(True)
        self._score_table.setHorizontalHeader(shh)
        self._score_table.setHorizontalHeaderLabels(_ALL_HEADER_LABELS)
        # Column header tooltips
        _HEADER_TIPS_TEXT = {
            "Name":    "Cat name",
            "Age":     "Age in days",
            "Loc":     "Current room",
            "Inj":     "Active injuries",
            "STR":     "Strength",
            "DEX":     "Dexterity",
            "CON":     "Constitution",
            "INT":     "Intelligence",
            "SPD":     "Speed",
            "CHA":     "Charisma",
            "LCK":     "Luck",
            "Sum":     "Stat sum score. Percentile vs scope: full weight if top 10%, −1 per quartile drop, 0 below median.",
            "7rare":  "Rare 7s. Per stat at 7: full weight up to threshold owners; scaled down beyond; 2× if sole owner.",
            SCORE_HEADER_7_COUNT: "Stat-Count — flat weight × number of stats at or above the configured threshold.",
            "Trait":   "Trait score. Top Priority and Desirable use separate weights; Undesirable uses its own penalty weight.",
            "Aggro":   "Aggression — flat weight if High or Low.",
            "Gender": "Gender — M/F shown; ? (unknown) gets a flat score weight.",
            "Lib":  "Libido — flat weight if High or Low.",
            "Sex":  "Sexuality — flat Gay or Bi weight (straight = no score).",
            "Gene":    "Genetic Safety — average in-scope inbreeding risk; penalties start above 2% baseline.",
            "Age":     "Age penalty. No penalty at/below threshold. Each 3 years over = +1× multiplier (1 over=1×, 4 over=2×, 7 over=3×…).",
            "💗": "Love: a \"scope\" chip is a love interest in scope (flat weight); a \"room\" chip is a love interest in the same room. Both directions.",
            "💥": "Rivals: a \"scope\" chip is a rival in scope (per rival, both directions); a \"room\" chip is a rival in the same room. Both directions.",
            "Score":   "Total weighted score — sum of all column scores.",
            "7sub":   "7-Subset: cats in scope whose stat-7 set strictly contains this cat's (\"N above\" = dominated by N cats). Score = (count above threshold) × weight.",
        }
        _col_tips = {ci: _HEADER_TIPS_TEXT[hdr]
                     for ci, hdr in enumerate(_ALL_HEADERS) if hdr in _HEADER_TIPS_TEXT}
        _HeaderTooltipFilter(shh, _col_tips)
        self._score_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self._score_table.setSelectionBehavior(QAbstractItemView.SelectRows)
        self._score_table.setSelectionMode(QAbstractItemView.SingleSelection)
        self._score_table.verticalHeader().setVisible(False)
        self._score_table.setShowGrid(False)
        self._score_table.setAlternatingRowColors(True)
        self._score_table.setSortingEnabled(True)
        shh.setSectionResizeMode(QHeaderView.Interactive)
        shh.setMinimumSectionSize(_COL_MIN_WIDTH)
        self._score_table.setColumnWidth(COL_NAME, 120)
        self._score_table.setColumnWidth(COL_LOC, 112)
        self._score_table.setColumnWidth(COL_INJ, 100)
        for ci in range(_COL_STAT_START, _COL_STAT_START + _NUM_STAT_COLS):
            self._score_table.setColumnWidth(ci, 36)
        for ci in range(_COL_SCORE_START, _COL_SCORE_START + len(_SCORE_COLS)):
            self._score_table.setColumnWidth(ci, 52)
        _sex_col = _COL_SCORE_START + _SCORE_COLS.index("Sex")
        self._score_table.setColumnWidth(_sex_col, 72)
        _age_col = _COL_SCORE_START + _SCORE_COLS.index("Age")
        self._score_table.setColumnWidth(_age_col, 46)
        _loves_col = _COL_SCORE_START + _SCORE_COLS.index("💗")
        self._score_table.setColumnWidth(_loves_col, 96)
        _hates_col = _COL_SCORE_START + _SCORE_COLS.index("💥")
        self._score_table.setColumnWidth(_hates_col, 96)
        _7sub_col = _COL_SCORE_START + _SCORE_COLS.index("7sub")
        self._score_table.setColumnWidth(_7sub_col, 52)
        self._score_table.setColumnWidth(COL_SCORE, 55)
        # Separator columns
        _sep_delegate = _SeparatorDelegate(self._score_table)
        for _sep_ci in _SEP_COLS:
            self._score_table.setColumnWidth(_sep_ci, _SEP_WIDTH)
            self._score_table.setItemDelegateForColumn(_sep_ci, _sep_delegate)
        # Chip delegates
        _chip_delegate = _TraitChipDelegate(self._score_table)
        for _stat_ci in range(_COL_STAT_START, _COL_STAT_START + _NUM_STAT_COLS):
            self._score_table.setItemDelegateForColumn(_stat_ci, _chip_delegate)
        _trait_col   = _COL_SCORE_START + _SCORE_COLS.index("Trait")
        _rare7_col   = _COL_SCORE_START + _SCORE_COLS.index("7rare")
        self._score_table.setItemDelegateForColumn(_trait_col,    _chip_delegate)
        self._score_table.setItemDelegateForColumn(_rare7_col,    _chip_delegate)
        for _ehdr in ("Sex", "💗", "💥",
                       "Lib", "Age", "Gene", "Gender", "Sum", SCORE_HEADER_7_COUNT):
            _ecol = _COL_SCORE_START + _SCORE_COLS.index(_ehdr)
            self._score_table.setItemDelegateForColumn(_ecol, _chip_delegate)
        # Default delegate for "both" mode
        self._both_delegate = _BothModeDelegate(self._score_table)
        self._score_table.setItemDelegate(self._both_delegate)
        # Apply saved column widths
        _mode_widths = self._col_widths.get(self._display_mode, {})
        for ci, w in _mode_widths.items():
            self._score_table.setColumnWidth(ci, w)
        self._apply_stat_column_visibility()
        shh.sortIndicatorChanged.connect(self._on_sort_indicator_changed)
        shh.sectionResized.connect(self._on_col_resized)

        # Wrap table + profile bar + banners in a container
        score_container = QWidget()
        sc_vb = QVBoxLayout(score_container)
        sc_vb.setContentsMargins(0, 0, 0, 0)
        sc_vb.setSpacing(0)
        sc_vb.addWidget(self._build_profile_bar())

        self._filters_active_lbl = self._make_banner(
            "Filters are on: some cats are hidden", "body",
        )
        self._filters_active_lbl.setVisible(False)
        sc_vb.addWidget(self._filters_active_lbl)

        self._no_scope_banner = self._make_banner(
            "No comparison scope selected: scores are unavailable", "warn",
        )
        self._no_scope_banner.setVisible(False)
        sc_vb.addWidget(self._no_scope_banner)
        sc_vb.addWidget(self._score_table)

        self._score_table.itemSelectionChanged.connect(self._on_cat_selected)
        _FastTooltipFilter(self._score_table)
        self._hate_overlay = _HateRowOverlay(self._score_table)
        self._update_sort_label()
        self._rebuild_cw_columns()
        return score_container

    def _make_abilities_tab_widget(self) -> QTabWidget:
        """Three-tab widget: Active | Passive | Disorder, each backed by a trait table."""
        tw = QTabWidget()
        tw.setDocumentMode(True)
        self._active_abilities_table = self._make_trait_table()
        self._passive_abilities_table = self._make_trait_table()
        self._disorders_table = self._make_trait_table()
        tw.addTab(self._active_abilities_table, "Active")
        tw.addTab(self._passive_abilities_table, "Passive")
        tw.addTab(self._disorders_table, "Disorder")
        return tw

    def _make_mutations_tab_widget(self) -> QTabWidget:
        """Two-tab widget: Mutations | Defects, each backed by a trait table."""
        tw = QTabWidget()
        tw.setDocumentMode(True)
        self._good_mutations_table = self._make_trait_table()
        self._defects_table = self._make_trait_table()
        tw.addTab(self._good_mutations_table, "Mutations")
        tw.addTab(self._defects_table, "Defects")
        return tw

    def _build_trait_section(self) -> QWidget:
        """Four equal panes: ABILITIES | MUTATIONS | CHILDREN | TOP BREEDING RISKS."""
        self._bottom_hs = QSplitter(Qt.Horizontal)
        self._bottom_hs.setHandleWidth(6)
        self._bottom_hs.addWidget(self._make_abilities_tab_widget())
        self._bottom_hs.addWidget(self._make_mutations_tab_widget())
        self._bottom_hs.addWidget(self._make_children_panel())
        self._bottom_hs.addWidget(self._make_risk_panel())
        self._bottom_hs.setSizes(self._bottom_pane_sizes or [210, 210, 220, 220])
        self._bottom_hs.splitterMoved.connect(lambda *_: self._col_save_timer.start())

        _all_trait_tables = (
            self._active_abilities_table, self._passive_abilities_table, self._disorders_table,
            self._good_mutations_table, self._defects_table,
        )
        for tbl in _all_trait_tables:
            if self._trait_col_widths:
                for col_idx, width in self._trait_col_widths.items():
                    tbl.setColumnWidth(col_idx, width)
            tbl.horizontalHeader().sectionResized.connect(self._on_trait_col_resized)

        return self._bottom_hs

    def _build_ui(self):
        vb = QVBoxLayout(self)
        vb.setContentsMargins(0, 0, 0, 0)
        vb.setSpacing(0)

        vb.addWidget(self._build_top_bar())

        hs = CollapseSplitter(Qt.Horizontal)
        hs.setHandleWidth(14)
        self._main_hs = hs
        vb.addWidget(hs)

        # Left: scope + weights panel (scrollable for short displays)
        left = QWidget()
        left.setObjectName("breed_priority_left_panel")
        lv = QVBoxLayout(left)
        lv.setContentsMargins(12, 12, 8, 12)
        lv.setSpacing(4)
        self._build_scope_panel(lv)
        self._build_weights_panel(lv)
        lv.addStretch()
        left_scroll = QScrollArea()
        left_scroll.setMinimumWidth(LEFT_PANEL_W)
        left_scroll.setWidget(left)
        left_scroll.setWidgetResizable(True)
        left_scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        left_scroll.setVerticalScrollBarPolicy(Qt.ScrollBarAsNeeded)
        hs.addWidget(left_scroll)

        # Right: score table (top) + trait editor (bottom)
        vs = QSplitter(Qt.Vertical)
        vs.setHandleWidth(6)
        self._right_vs = vs
        hs.addWidget(vs)
        hs.setCollapsible(0, True)
        hs.setCollapsible(1, False)
        hs.setStretchFactor(0, 0)
        hs.setStretchFactor(1, 1)
        hs.setSizes(self._main_splitter_sizes or [LEFT_PANEL_W, 10000])

        vs.addWidget(self._build_score_table_section())
        vs.addWidget(self._build_trait_section())
        vs.setSizes(self._vert_splitter_sizes or [500, 220])
        vs.setStretchFactor(0, 1)
        vs.setStretchFactor(1, 0)

        # Persist splitter drags (debounced via _col_save_timer)
        hs.splitterMoved.connect(lambda *_: self._col_save_timer.start())
        vs.splitterMoved.connect(lambda *_: self._col_save_timer.start())

        # Final pass: sync banner/button state now that all widgets exist
        self._update_filter_btn()

    # ── Children panel ────────────────────────────────────────────────────────

    def _make_children_panel(self) -> QWidget:
        self._children_filter = "all"   # "all" | "scope" | "room"
        w = QWidget()
        vb = QVBoxLayout(w)
        vb.setContentsMargins(8, 6, 8, 6)
        vb.setSpacing(4)

        # Header row: label + count
        hdr = QHBoxLayout()
        self._children_hdr_lbl = QLabel("Children")
        set_role(self._children_hdr_lbl, "section")
        self._children_hdr_lbl.setSizePolicy(QSizePolicy.Preferred, QSizePolicy.Fixed)
        hdr.addWidget(self._children_hdr_lbl)
        hdr.addStretch()
        self._children_count_lbl = QLabel("")
        set_role(self._children_count_lbl, "muted")
        self._children_count_lbl.setSizePolicy(QSizePolicy.Preferred, QSizePolicy.Fixed)
        hdr.addWidget(self._children_count_lbl)
        vb.addLayout(hdr)

        # Filter toggle: All | In scope | Same room
        btn_all   = QPushButton("All")
        btn_scope = QPushButton("In scope")
        btn_room  = QPushButton("Same room")
        for btn in (btn_all, btn_scope, btn_room):
            set_role(btn, "ghost")
            btn.setCheckable(True)
            btn.setSizePolicy(QSizePolicy.Preferred, QSizePolicy.Fixed)
        btn_all.setChecked(True)
        grp = QButtonGroup(w)
        grp.setExclusive(True)
        grp.addButton(btn_all,   0)
        grp.addButton(btn_scope, 1)
        grp.addButton(btn_room,  2)
        _fmap = {0: "all", 1: "scope", 2: "room"}

        def _on_toggle(bid: int, checked: bool):
            if checked:
                self._children_filter = _fmap[bid]
                self._refresh_children_panel()

        grp.idToggled.connect(_on_toggle)

        toggle_row = QHBoxLayout()
        toggle_row.setSpacing(2)
        toggle_row.setContentsMargins(0, 0, 0, 0)
        toggle_row.addWidget(btn_all)
        toggle_row.addWidget(btn_scope)
        toggle_row.addWidget(btn_room)
        toggle_row.addStretch()
        vb.addLayout(toggle_row)

        self._children_list = QListWidget()
        self._children_list.setSelectionMode(QAbstractItemView.NoSelection)
        _ListTooltipFilter(self._children_list)
        vb.addWidget(self._children_list, stretch=1)
        return w

    # ── Top breeding-risk panel ───────────────────────────────────────────────

    def _make_risk_panel(self) -> QWidget:
        w = QWidget()
        vb = QVBoxLayout(w)
        vb.setContentsMargins(8, 6, 8, 6)
        vb.setSpacing(4)

        hdr = QHBoxLayout()
        self._risk_hdr_lbl = QLabel("Top breeding risks")
        set_role(self._risk_hdr_lbl, "section")
        self._risk_hdr_lbl.setSizePolicy(QSizePolicy.Preferred, QSizePolicy.Fixed)
        hdr.addWidget(self._risk_hdr_lbl)
        hdr.addStretch()
        self._risk_count_lbl = QLabel("")
        set_role(self._risk_count_lbl, "muted")
        self._risk_count_lbl.setSizePolicy(QSizePolicy.Preferred, QSizePolicy.Fixed)
        hdr.addWidget(self._risk_count_lbl)
        vb.addLayout(hdr)

        self._risk_list = QListWidget()
        self._risk_list.setSelectionMode(QAbstractItemView.NoSelection)
        _ListTooltipFilter(self._risk_list)
        vb.addWidget(self._risk_list, stretch=1)
        return w
