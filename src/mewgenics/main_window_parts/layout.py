"""MainWindow mixin: Widget construction: main layout, sidebar, header/table content area, room buttons."""
from error_logging import log_suppressed
from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QTableView, QPushButton, QLabel, QHeaderView,
    QAbstractItemView, QSplitter, QScrollArea, QLineEdit, QProgressBar,
)
from PySide6.QtCore import Qt
from PySide6.QtGui import QFont
from save_parser import Cat
from mewgenics.constants import (
    COL_NAME, COL_TAGS, COL_AGE, COL_GEN, COL_ROOM, COL_STAT, COL_ADV, COL_BL, COL_MB, COL_PIN,
    STAT_COLS, COL_SUM, COL_AGG, COL_LIB, COL_INBRD, COL_SEXUALITY, COL_RELNS, COL_REL,
    COL_ABIL, COL_MUTS, COL_GEN_DEPTH, COL_SRC, COL_CLASS, _W_STATUS, _W_STAT, _W_GEN, _W_TRAIT,
    _W_TRAIT_NARROW,
)
from mewgenics.utils.paths import APP_VERSION
from mewgenics.utils.config import _bind_splitter_persistence
from mewgenics.utils.localization import ROOM_DISPLAY, _tr
from mewgenics.utils.thresholds import _current_threshold_summary
from mewgenics.utils.planner_state import _planner_import_traits_summary
from mewgenics.utils.cat_analysis import _is_exceptional_breeder, _is_donation_candidate
from mewgenics.utils.styling import (
    _enforce_min_font_in_widget_tree, _apply_font_offset_to_tree, _hsep, _sidebar_btn,
)
from mewgenics.models.cat_table_model import TagStripDelegate, CatTableModel, VisualIconDelegate
from mewgenics.models.room_filter_model import RoomFilterModel
from mewgenics.panels.cat_detail import CatDetailPanel


class LayoutMixin:
    """Widget construction: main layout, sidebar, header/table content area, room buttons."""

    # ── Layout ────────────────────────────────────────────────────────────

    def _build_ui(self):
        central = QWidget()
        self.setCentralWidget(central)
        rl = QHBoxLayout(central)
        rl.setContentsMargins(0, 0, 0, 0)
        rl.setSpacing(0)

        hs = QSplitter(Qt.Horizontal)
        hs.setObjectName("main_window_sidebar_splitter")
        self._sidebar_splitter = hs
        rl.addWidget(hs)
        hs.addWidget(self._build_sidebar())
        hs.addWidget(self._build_content())
        hs.setStretchFactor(0, 0)
        hs.setStretchFactor(1, 1)
        hs.setSizes([190, 1250])
        _enforce_min_font_in_widget_tree(central)
        # Snapshot all stylesheet font sizes before any offset is applied,
        # so _apply_font_offset_to_tree always scales from the true originals.
        _apply_font_offset_to_tree(central, 0)
        _bind_splitter_persistence(self)
        self._restore_roster_table_defaults()

    def _restore_roster_table_defaults(self):
        if not hasattr(self, "_table") or self._table is None or self._table.model() is None:
            return
        col_count = self._table.model().columnCount()
        for col in range(col_count):
            self._table.setColumnHidden(col, col in (COL_GEN_DEPTH, COL_SRC, COL_CLASS))
        self._pin_roster_special_columns()

    def _pin_roster_special_columns(self):
        if not hasattr(self, "_table") or self._table is None or self._table.model() is None:
            return
        header = self._table.horizontalHeader()
        col_count = self._table.model().columnCount()
        if COL_TAGS < col_count:
            try:
                tags_visual = header.visualIndex(COL_TAGS)
                if tags_visual >= 0 and tags_visual != 0:
                    header.moveSection(tags_visual, 0)
            except Exception:
                log_suppressed()
        if COL_ADV < col_count:
            try:
                adv_visual = header.visualIndex(COL_ADV)
                if adv_visual >= 0 and adv_visual != header.count() - 1:
                    header.moveSection(adv_visual, header.count() - 1)
            except Exception:
                log_suppressed()

    # ── Sidebar ────────────────────────────────────────────────────────────

    def _build_sidebar(self) -> QWidget:
        scroll = QScrollArea()
        scroll.setFixedWidth(self._base_sidebar_width)
        scroll.setWidgetResizable(True)
        scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        scroll.setVerticalScrollBarPolicy(Qt.ScrollBarAsNeeded)
        scroll.setStyleSheet(
            "QScrollArea { background:#14142a; border:none; }"
            "QScrollBar:vertical { background:#14142a; width:6px; }"
            "QScrollBar::handle:vertical { background:#2a2a4a; border-radius:3px; }"
            "QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical { height:0; }"
        )
        w = QWidget()
        self._sidebar = w
        w.setStyleSheet("background:#14142a;")
        vb = QVBoxLayout(w)
        vb.setContentsMargins(8, 14, 8, 12)
        vb.setSpacing(2)

        def sl(text):
            l = QLabel(text)
            # letter-spacing is not supported by Qt QSS — apply via QFont
            # to avoid "Could not parse stylesheet" warnings.
            l.setStyleSheet("color:#444; font-size:10px; font-weight:bold;"
                            " padding:8px 4px 4px 4px;")
            f = l.font()
            f.setLetterSpacing(QFont.AbsoluteSpacing, 1.0)
            l.setFont(f)
            return l

        self._filters_section_label = sl(_tr("sidebar.section.filters"))
        vb.addWidget(self._filters_section_label)
        self._btn_everyone = _sidebar_btn(_tr("sidebar.button.all_cats"))
        self._btn_everyone.clicked.connect(
            lambda: self._filter("__all__", self._btn_everyone))
        vb.addWidget(self._btn_everyone)
        self._room_btns["__all__"] = self._btn_everyone

        self._btn_all = _sidebar_btn(_tr("sidebar.button.alive_cats"))
        self._btn_all.setChecked(True)
        self._active_btn = self._btn_all
        self._btn_all.clicked.connect(lambda: self._filter(None, self._btn_all))
        vb.addWidget(self._btn_all)
        self._room_btns[None] = self._btn_all

        self._btn_exceptional = _sidebar_btn("")
        self._btn_exceptional.setToolTip("")
        self._btn_exceptional.clicked.connect(
            lambda: self._filter("__exceptional__", self._btn_exceptional)
        )
        vb.addWidget(self._btn_exceptional)
        self._room_btns["__exceptional__"] = self._btn_exceptional

        self._btn_donation = _sidebar_btn("")
        self._btn_donation.setToolTip("")
        self._btn_donation.clicked.connect(
            lambda: self._filter("__donation__", self._btn_donation)
        )
        vb.addWidget(self._btn_donation)
        self._room_btns["__donation__"] = self._btn_donation

        self._btn_fight_club = _sidebar_btn(_tr("sidebar.button.fight_club", default="Fight Club"))
        self._btn_fight_club.clicked.connect(lambda: self._filter("__fight_club__", self._btn_fight_club))
        vb.addWidget(self._btn_fight_club)
        self._room_btns["__fight_club__"] = self._btn_fight_club

        vb.addWidget(_hsep())
        self._sorting_section_label = sl(_tr("sidebar.section.cat_sorting", default="CAT SCORING"))
        vb.addWidget(self._sorting_section_label)
        self._btn_manual_scoring = _sidebar_btn(_tr("sidebar.button.manual_scoring", default="Simple Scoring"))
        self._btn_manual_scoring.clicked.connect(self._open_manual_scoring_view)
        vb.addWidget(self._btn_manual_scoring)
        self._btn_breed_priority = _sidebar_btn(_tr("sidebar.button.breed_priority", default="Detailed Scoring"))
        self._btn_breed_priority.clicked.connect(self._open_breed_priority_view)
        vb.addWidget(self._btn_breed_priority)

        vb.addWidget(_hsep())
        self._breeding_section_label = sl(_tr("sidebar.section.breeding"))
        vb.addWidget(self._breeding_section_label)
        self._btn_room_optimizer = _sidebar_btn(_tr("sidebar.button.room_optimizer"))
        self._btn_room_optimizer.clicked.connect(self._open_room_optimizer)
        vb.addWidget(self._btn_room_optimizer)
        self._btn_perfect_planner = _sidebar_btn(_tr("sidebar.button.perfect_7_planner"))
        self._btn_perfect_planner.clicked.connect(self._open_perfect_planner_view)
        vb.addWidget(self._btn_perfect_planner)
        self._btn_mutation_planner = _sidebar_btn(_tr("sidebar.button.mutation_planner"))
        self._btn_mutation_planner.clicked.connect(self._open_mutation_planner_view)
        vb.addWidget(self._btn_mutation_planner)
        self._btn_safe_breeding_view = _sidebar_btn(_tr("sidebar.button.mating_pair_search", default="Mating Pair Search"))
        self._btn_safe_breeding_view.clicked.connect(self._open_safe_breeding_view)
        vb.addWidget(self._btn_safe_breeding_view)
        self._btn_breeding_partners_view = _sidebar_btn(_tr("sidebar.button.breeding_partners"))
        self._btn_breeding_partners_view.clicked.connect(self._open_breeding_partners_view)
        vb.addWidget(self._btn_breeding_partners_view)

        vb.addWidget(_hsep())
        self._info_section_label = sl(_tr("sidebar.section.info"))
        vb.addWidget(self._info_section_label)
        self._btn_tree_view = _sidebar_btn(_tr("sidebar.button.family_tree_view"))
        self._btn_tree_view.clicked.connect(self._open_tree_browser)
        vb.addWidget(self._btn_tree_view)
        self._btn_furniture_view = _sidebar_btn(_tr("sidebar.button.furniture", default="Furniture"))
        self._btn_furniture_view.clicked.connect(self._open_furniture_view)
        vb.addWidget(self._btn_furniture_view)
        self._btn_calibration = _sidebar_btn(_tr("sidebar.button.calibration"))
        self._btn_calibration.clicked.connect(self._open_calibration_view)
        vb.addWidget(self._btn_calibration)

        vb.addWidget(_hsep())
        self._rooms_section_label = sl(_tr("sidebar.section.rooms"))
        vb.addWidget(self._rooms_section_label)
        self._rooms_vb = QVBoxLayout(); self._rooms_vb.setSpacing(2)
        vb.addLayout(self._rooms_vb)
        vb.addWidget(_hsep())

        self._other_section_label = sl(_tr("sidebar.section.other"))
        vb.addWidget(self._other_section_label)
        self._btn_adventure = _sidebar_btn(_tr("sidebar.button.on_adventure"))
        self._btn_gone      = _sidebar_btn(_tr("sidebar.button.gone"))
        self._btn_adventure.clicked.connect(
            lambda: self._filter("__adventure__", self._btn_adventure))
        self._btn_gone.clicked.connect(
            lambda: self._filter("__gone__", self._btn_gone))
        vb.addWidget(self._btn_adventure)
        vb.addWidget(self._btn_gone)
        self._room_btns["__adventure__"] = self._btn_adventure
        self._room_btns["__gone__"]      = self._btn_gone

        vb.addStretch()

        self._version_lbl = QLabel(f'<a href="whats-new://{APP_VERSION}">v{APP_VERSION}</a>')
        self._version_lbl.setTextFormat(Qt.RichText)
        self._version_lbl.setTextInteractionFlags(Qt.TextBrowserInteraction)
        self._version_lbl.setOpenExternalLinks(False)
        self._version_lbl.linkActivated.connect(lambda _link: self._show_whats_new_dialog())
        self._version_lbl.setStyleSheet("color:#666; font-size:10px; padding:0 4px 2px 4px;")
        self._version_lbl.setToolTip(f"Click to view release notes for {APP_VERSION}")
        vb.addWidget(self._version_lbl)

        self._save_lbl = QLabel(_tr("sidebar.no_save_loaded"))
        self._save_lbl.setStyleSheet("color:#444; font-size:10px;")
        self._save_lbl.setWordWrap(True)
        vb.addWidget(self._save_lbl)

        self._reload_btn = QPushButton(_tr("sidebar.button.reload"))
        self._reload_btn.setStyleSheet("QPushButton { color:#888; background:#1a1a32;"
                         " border:1px solid #2a2a4a; padding:7px;"
                         " border-radius:4px; font-size:11px; }"
                         "QPushButton:hover { background:#222244; }")
        self._reload_btn.clicked.connect(self._reload)
        vb.addWidget(self._reload_btn)
        self._refresh_filter_button_counts()
        scroll.setWidget(w)
        return scroll

    def _rebuild_room_buttons(self, cats: list[Cat]):
        # Capture the active room key BEFORE destroying buttons so we can
        # repoint `_active_btn` at the replacement for the same room. Without
        # this rescue, `_active_btn` keeps pointing at a deleted C++ widget,
        # and the next `_filter()` call raises RuntimeError on setChecked()
        # mid-handler — leaving the clicked room button highlighted but the
        # actual filter unchanged. See the "menu tab won't switch after an
        # in-game day" regression.
        active_room_key = self._active_room_key()
        while self._rooms_vb.count():
            item = self._rooms_vb.takeAt(0)
            if item.widget():
                item.widget().deleteLater()
        # Drop stale room entries — rooms that no longer exist (e.g., last
        # cat moved out of Attic) would otherwise leak deleted-widget
        # references in `_room_btns` forever.  Preserve permanent filter
        # entries (None, "__all__", "__exceptional__", …) so that
        # _active_room_key(), _current_room_key(), and nav restore keep
        # working after a rebuild.
        if active_room_key is not None and active_room_key in self._room_btns:
            # Null out first so `_active_btn` doesn't briefly point at a
            # dangling entry while we rebuild.
            self._active_btn = None
        _PERMANENT_KEYS = {
            None, "__all__", "__exceptional__", "__donation__",
            "__fight_club__", "__adventure__", "__gone__",
        }
        stale = [k for k in self._room_btns if k not in _PERMANENT_KEYS]
        for k in stale:
            del self._room_btns[k]
        _ROOM_ORDER = {
            "Attic": 0,
            "Floor2_Large": 1, "Floor2_Small": 2,
            "Floor1_Large": 3, "Floor1_Small": 4,
        }
        rooms = sorted(
            {c.room for c in cats if c.status == "In House" and c.room},
            key=lambda r: _ROOM_ORDER.get(r, 99),
        )
        for room in rooms:
            count = sum(1 for c in cats if c.room == room)
            display = ROOM_DISPLAY.get(room, room)
            btn = _sidebar_btn(f"{display}  ({count})")
            btn.clicked.connect(lambda _, r=room, b=btn: self._filter(r, b))
            self._rooms_vb.addWidget(btn)
            self._room_btns[room] = btn
        # Repoint `_active_btn` at the rebuilt button for the previously
        # active room (if that room still exists after the refresh).
        if active_room_key is not None and active_room_key in self._room_btns:
            self._active_btn = self._room_btns[active_room_key]
            self._active_btn.setChecked(True)

    def _refresh_filter_button_counts(self):
        total = len(self._cats)
        alive = sum(1 for c in self._cats if c.status != "Gone")
        exceptional = sum(1 for c in self._cats if c.status != "Gone" and _is_exceptional_breeder(c))
        donation = sum(1 for c in self._cats if c.status != "Gone" and _is_donation_candidate(c))
        fight_club = sum(
            1 for c in self._cats
            if c.status != "Gone"
            and not c.has_adventured
            and c.db_key in self._accessible_cat_keys
        )
        adv = sum(1 for c in self._cats if c.status == "Adventure")
        gone = sum(1 for c in self._cats if c.status == "Gone")

        self._btn_everyone.setText(f"{_tr('sidebar.button.all_cats')}  ({total})" if total else _tr("sidebar.button.all_cats"))
        self._btn_all.setText(f"{_tr('sidebar.button.alive_cats')}  ({alive})" if total else _tr("sidebar.button.alive_cats"))
        self._btn_exceptional.setText(f"{_tr('sidebar.button.exceptional')}  ({exceptional})")
        self._btn_donation.setText(f"{_tr('sidebar.button.donation_candidates')}  ({donation})")
        if hasattr(self, "_btn_fight_club"):
            self._btn_fight_club.setText(
                f"{_tr('sidebar.button.fight_club', default='Fight Club')}  ({fight_club})"
                if total else _tr("sidebar.button.fight_club", default="Fight Club")
            )
        self._btn_adventure.setText(f"{_tr('sidebar.button.on_adventure')}  ({adv})" if total else _tr("sidebar.button.on_adventure"))
        self._btn_gone.setText(f"{_tr('sidebar.button.gone')}  ({gone})" if total else _tr("sidebar.button.gone"))
        self._btn_room_optimizer.setText(_tr("sidebar.button.room_optimizer"))
        self._btn_perfect_planner.setText(_tr("sidebar.button.perfect_7_planner"))
        self._btn_mutation_planner.setText(_tr("sidebar.button.mutation_planner"))
        self._btn_safe_breeding_view.setText(_tr("sidebar.button.mating_pair_search", default="Mating Pair Search"))
        self._btn_breeding_partners_view.setText(_tr("sidebar.button.breeding_partners"))
        self._btn_tree_view.setText(_tr("sidebar.button.family_tree_view"))
        self._btn_calibration.setText(_tr("sidebar.button.calibration"))
        self._btn_furniture_view.setText(_tr("sidebar.button.furniture", default="Furniture"))
        self._update_threshold_button_copy()

    def _update_threshold_button_copy(self):
        if not hasattr(self, "_btn_exceptional") or not hasattr(self, "_btn_donation"):
            return
        summary = _current_threshold_summary(self._cats)
        exceptional = summary["exceptional"]
        donation = summary["donation"]
        top_stat = summary["top_stat"]
        avg_sum = summary["avg_sum"]
        base_exceptional = summary["base_exceptional"]
        base_donation = summary["base_donation"]
        adaptive = summary["adaptive_enabled"]
        planner_traits = self._mutation_planner_view.get_selected_traits() if self._mutation_planner_view is not None else []
        mutation_ability_traits = [t for t in planner_traits if t.get("category") in {"mutation", "ability"}]
        planner_note = ""
        if summary.get("donation_missing_planner_traits"):
            if mutation_ability_traits:
                planner_note = (
                    " Donation candidates are cats missing selected mutation/ability traits and still under the stat floor"
                    f" ({_planner_import_traits_summary(mutation_ability_traits)})."
                )
            else:
                planner_note = (
                    " Donation candidates are cats missing selected mutation/ability traits and still under the stat floor."
                )
        from mewgenics.utils.thresholds import (
            SCORE_SOURCE, DETAILED_EXCEPTIONAL_THRESHOLD, DETAILED_DONATION_THRESHOLD,
            _detailed_scores_ready,
        )
        if SCORE_SOURCE == "detailed" and _detailed_scores_ready():
            self._btn_exceptional.setToolTip(
                f"Exceptional breeders: Detailed Scoring total >= {DETAILED_EXCEPTIONAL_THRESHOLD:+.1f}."
            )
            self._btn_donation.setToolTip(
                "Donation candidates: Detailed Scoring total "
                f"<= {DETAILED_DONATION_THRESHOLD:+.1f}, and/or high aggression." + planner_note
            )
        elif adaptive:
            self._btn_exceptional.setToolTip(
                "Exceptional breeders follow the living-cat average curve: "
                f"base {base_exceptional}, reference avg {summary['adaptive_reference_avg_sum']:.1f}, "
                f"curve {summary['adaptive_curve_strength']:.2f}, current avg {avg_sum:.1f} -> {exceptional}."
            )
            self._btn_donation.setToolTip(
                "Donation candidates follow the living-cat average curve: "
                f"base {base_donation}, reference avg {summary['adaptive_reference_avg_sum']:.1f}, "
                f"curve {summary['adaptive_curve_strength']:.2f}, current avg {avg_sum:.1f} -> {donation}, "
                f"top stat cap {top_stat}." + planner_note
            )
        else:
            self._btn_exceptional.setToolTip(
                f"Exceptional breeders: base stat sum >= {exceptional}."
            )
            self._btn_donation.setToolTip(
                "Donation candidates use documented heuristics: "
                f"base stat sum <= {donation}, "
                f"top stat <= {top_stat}, and/or high aggression." + planner_note
            )

    # ── Content ────────────────────────────────────────────────────────────

    def _build_content(self) -> QWidget:
        w  = QWidget()
        vb = QVBoxLayout(w)
        vb.setContentsMargins(0, 0, 0, 0)
        vb.setSpacing(0)

        # Header
        hdr = QWidget()
        self._header = hdr
        hdr.setStyleSheet("background:#16213e; border-bottom:1px solid #1e1e38;")
        hdr.setFixedHeight(self._base_header_height)
        hb = QHBoxLayout(hdr); hb.setContentsMargins(14, 0, 14, 0)
        self._header_lbl = QLabel(_tr("header.filter.all_cats"))
        self._header_lbl.setStyleSheet("color:#eee; font-size:15px; font-weight:bold;")
        self._mode_badge_lbl = QLabel(_tr("header.badge.total_stats", default="TOTAL STATS"))
        self._mode_badge_lbl.setVisible(False)
        self._mode_badge_lbl.setStyleSheet(
            "QLabel { color:#ffe8a3; background:#5a4516; border:1px solid #9f7b2c;"
            " border-radius:10px; padding:2px 8px; font-size:10px; font-weight:bold; }"
        )
        # letter-spacing isn't a Qt QSS property — apply via QFont instead.
        _badge_font = self._mode_badge_lbl.font()
        _badge_font.setLetterSpacing(QFont.AbsoluteSpacing, 0.8)
        self._mode_badge_lbl.setFont(_badge_font)
        self._count_lbl = QLabel("")
        self._count_lbl.setStyleSheet("color:#555; font-size:12px; padding-left:8px;")
        self._summary_lbl = QLabel("")
        self._summary_lbl.setStyleSheet("color:#4a7a9a; font-size:11px;")
        self._bulk_blacklist_btn = QPushButton()
        self._bulk_blacklist_btn.setCheckable(True)
        self._bulk_blacklist_btn.setMinimumWidth(130)
        self._bulk_blacklist_btn.setStyleSheet(
            "QPushButton { background:#5a2d22; color:#f1dfda; border:1px solid #8b4c3e;"
            " border-radius:4px; padding:4px 10px; font-size:11px; font-weight:bold; }"
            "QPushButton:hover { background:#6c382a; }"
            "QPushButton:pressed { background:#4c241b; }"
            "QPushButton:checked { background:#7a3626; border:1px solid #b35b48; }"
        )
        self._set_bulk_toggle_label(self._bulk_blacklist_btn, _tr("bulk.breeding_block"), False)
        self._bulk_blacklist_btn.clicked.connect(self._toggle_blacklist_filtered_cats)
        self._bulk_must_breed_btn = QPushButton()
        self._bulk_must_breed_btn.setCheckable(True)
        self._bulk_must_breed_btn.setMinimumWidth(110)
        self._bulk_must_breed_btn.setStyleSheet(
            "QPushButton { background:#3b355f; color:#ece8fb; border:1px solid #5d58a0;"
            " border-radius:4px; padding:4px 10px; font-size:11px; font-weight:bold; }"
            "QPushButton:hover { background:#49417a; }"
            "QPushButton:pressed { background:#312c4f; }"
            "QPushButton:checked { background:#514890; border:1px solid #7d73c7; }"
        )
        self._set_bulk_toggle_label(self._bulk_must_breed_btn, _tr("bulk.must_breed"), False)
        self._bulk_must_breed_btn.clicked.connect(self._toggle_must_breed_filtered_cats)
        bulk_container = QWidget()
        self._bulk_actions_layout = QHBoxLayout(bulk_container)
        self._bulk_actions_layout.setContentsMargins(0, 0, 0, 0)
        self._bulk_actions_layout.setSpacing(8)
        self._bulk_pin_btn = QPushButton()
        self._bulk_pin_btn.setCheckable(True)
        self._bulk_pin_btn.setMinimumWidth(90)
        self._bulk_pin_btn.setStyleSheet(
            "QPushButton { background:#2a3a2a; color:#c8dcc8; border:1px solid #4a6a4a;"
            " border-radius:4px; padding:4px 10px; font-size:11px; font-weight:bold; }"
            "QPushButton:hover { background:#3a4a3a; }"
            "QPushButton:pressed { background:#1e2e1e; }"
            "QPushButton:checked { background:#3a5a3a; border:1px solid #5a8a5a; }")
        self._set_bulk_toggle_label(self._bulk_pin_btn, _tr("bulk.pin", default="Pin"), False)
        self._bulk_pin_btn.clicked.connect(self._toggle_pin_filtered_cats)
        self._bulk_actions_layout.addWidget(self._bulk_must_breed_btn)
        self._bulk_actions_layout.addWidget(self._bulk_blacklist_btn)
        self._bulk_actions_layout.addWidget(self._bulk_pin_btn)

        self._room_actions_box = QWidget()
        room_actions = QHBoxLayout(self._room_actions_box)
        room_actions.setContentsMargins(0, 0, 0, 0)
        room_actions.setSpacing(8)

        self._room_must_breed_btn = QPushButton()
        self._style_room_action_button(self._room_must_breed_btn, "#3b355f", "#5d58a0", "#49417a")
        self._room_must_breed_btn.clicked.connect(lambda: self._toggle_room_must_breed(self._active_room_key()))
        room_actions.addWidget(self._room_must_breed_btn)

        self._room_breeding_block_btn = QPushButton()
        self._style_room_action_button(self._room_breeding_block_btn, "#5a2d22", "#8b4c3e", "#6c382a")
        self._room_breeding_block_btn.clicked.connect(lambda: self._toggle_room_breeding_block(self._active_room_key()))
        room_actions.addWidget(self._room_breeding_block_btn)

        self._room_pin_btn = QPushButton()
        self._style_room_action_button(self._room_pin_btn, "#2a3a2a", "#4a6a4a", "#3a4a3a", width=90)
        self._room_pin_btn.clicked.connect(lambda: self._toggle_room_pin(self._active_room_key()))
        room_actions.addWidget(self._room_pin_btn)

        room_actions.addStretch()
        self._set_room_action_button_texts()
        self._search = QLineEdit()
        self._search.setPlaceholderText(_tr("header.search_placeholder"))
        self._search.setClearButtonEnabled(True)
        self._search.setFixedWidth(self._base_search_width)
        self._search.setStyleSheet(
            "QLineEdit { background:#0d0d1c; color:#ccc; border:1px solid #2a2a4a;"
            " border-radius:4px; padding:3px 8px; font-size:12px; }"
            "QLineEdit:focus { border-color:#3a3a7a; }")
        self._fight_club_abilities_filter = QLineEdit()
        self._fight_club_abilities_filter.setPlaceholderText(_tr("header.filter.abilities", default="Abilities"))
        self._fight_club_abilities_filter.setClearButtonEnabled(True)
        self._fight_club_abilities_filter.setFixedWidth(132)
        self._fight_club_abilities_filter.setVisible(False)
        self._fight_club_abilities_filter.setStyleSheet(
            "QLineEdit { background:#0d0d1c; color:#ccc; border:1px solid #2a2a4a;"
            " border-radius:4px; padding:3px 8px; font-size:12px; }"
            "QLineEdit:focus { border-color:#3a3a7a; }")
        self._fight_club_mutations_filter = QLineEdit()
        self._fight_club_mutations_filter.setPlaceholderText(_tr("header.filter.mutations", default="Mutations"))
        self._fight_club_mutations_filter.setClearButtonEnabled(True)
        self._fight_club_mutations_filter.setFixedWidth(132)
        self._fight_club_mutations_filter.setVisible(False)
        self._fight_club_mutations_filter.setStyleSheet(
            "QLineEdit { background:#0d0d1c; color:#ccc; border:1px solid #2a2a4a;"
            " border-radius:4px; padding:3px 8px; font-size:12px; }"
            "QLineEdit:focus { border-color:#3a3a7a; }")
        self._suggest_party_btn = QPushButton(_tr("header.suggest_party", default="Suggest Party"))
        self._suggest_party_btn.setToolTip(_tr(
            "header.suggest_party_tooltip",
            default="Pick 4 cats from this list and a different class for each.",
        ))
        self._suggest_party_btn.setVisible(False)
        self._suggest_party_btn.setStyleSheet(
            "QPushButton { background:#2a2350; color:#ddd; border:1px solid #4a3f8a;"
            " border-radius:4px; padding:3px 10px; font-size:11px; font-weight:bold; }"
            "QPushButton:hover { background:#3a3070; }")
        self._suggest_party_btn.clicked.connect(self._suggest_fight_club_party)
        self._pin_toggle = QPushButton(_tr("header.pin_toggle", default="📌"))
        self._pin_toggle.setCheckable(True)
        self._pin_toggle.setToolTip(_tr("header.pin_toggle_tooltip", default="Show only pinned cats"))
        self._pin_toggle.setStyleSheet(
            "QPushButton { background:#1a1a32; color:#888; border:1px solid #2a2a4a;"
            " border-radius:4px; padding:3px 8px; font-size:12px; min-width:28px; }"
            "QPushButton:hover { background:#222244; }"
            "QPushButton:checked { background:#2a2a5a; color:#eee; border-color:#4a4a8a; }")
        self._pin_toggle.toggled.connect(self._on_pin_toggle)

        self._tags_btn = QPushButton("Tags")
        self._tags_btn.setToolTip("Apply tags to selected cats")
        self._tags_btn.setStyleSheet(
            "QPushButton { background:#1a1a32; color:#aaa; border:1px solid #2a2a4a;"
            " border-radius:4px; padding:3px 10px; font-size:11px; font-weight:bold; }"
            "QPushButton:hover { background:#252545; color:#ddd; }"
            "QPushButton::menu-indicator { image:none; }")
        self._tags_btn.clicked.connect(self._show_tags_menu)

        hb.addWidget(self._header_lbl)
        hb.addWidget(self._mode_badge_lbl)
        hb.addWidget(self._count_lbl)
        hb.addStretch()
        hb.addWidget(self._room_actions_box)
        hb.addSpacing(8)
        hb.addWidget(bulk_container)
        hb.addSpacing(10)
        hb.addWidget(self._tags_btn)
        hb.addSpacing(4)
        hb.addWidget(self._pin_toggle)
        hb.addSpacing(4)
        hb.addWidget(self._search)
        hb.addSpacing(6)
        hb.addWidget(self._fight_club_abilities_filter)
        hb.addSpacing(4)
        hb.addWidget(self._fight_club_mutations_filter)
        hb.addSpacing(4)
        hb.addWidget(self._suggest_party_btn)
        hb.addSpacing(12)
        hb.addWidget(self._summary_lbl)
        vb.addWidget(hdr)

        # Vertical splitter: table on top, detail panel on bottom (user-resizable)
        vs = QSplitter(Qt.Vertical)
        vs.setObjectName("main_window_detail_splitter")
        vs.setHandleWidth(4)
        vs.setStyleSheet("QSplitter::handle:vertical { background:#1e1e38; }")
        self._detail_splitter = vs
        self._table_view_container = vs
        vb.addWidget(vs)

        # Table
        self._source_model = CatTableModel()
        self._source_model.blacklistChanged.connect(self._on_blacklist_changed)
        self._proxy_model  = RoomFilterModel()
        self._proxy_model.setSourceModel(self._source_model)
        self._proxy_model.set_accessible_cats(set())
        self._proxy_model.modelReset.connect(self._update_count)
        self._proxy_model.rowsInserted.connect(self._update_count)
        self._proxy_model.rowsRemoved.connect(self._update_count)

        self._table = QTableView()
        self._table.setModel(self._proxy_model)
        self._table.setProperty("_keep_adv_ready_last", True)
        self._table.setProperty("_keep_tags_first", True)
        self._table.setProperty("_min_tags_width", 122)
        # v3: added COL_CLASS; older saved header layouts have one column fewer.
        self._table.setProperty("_table_state_version", 3)
        self._table.setSortingEnabled(True)
        self._table.sortByColumn(COL_NAME, Qt.AscendingOrder)
        self._table.setSelectionBehavior(QAbstractItemView.SelectRows)
        self._table.setSelectionMode(QAbstractItemView.ExtendedSelection)
        self._table.setAlternatingRowColors(True)
        self._table.verticalHeader().setVisible(False)
        self._table.setShowGrid(False)
        self._table.setWordWrap(False)
        # Checkbox columns are toggled explicitly in _on_table_clicked.
        self._table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        hh = self._table.horizontalHeader()
        hh.setStretchLastSection(False)  # we control stretch manually

        # Name: interactive so the user can resize it; not Stretch so it
        # doesn't eat the blank space that should sit at the right edge.
        hh.setSectionResizeMode(COL_TAGS, QHeaderView.Interactive)
        self._table.setColumnWidth(COL_TAGS, self._base_col_widths[COL_TAGS])

        hh.setSectionResizeMode(COL_NAME, QHeaderView.Interactive)
        self._table.setColumnWidth(COL_NAME, self._base_col_widths[COL_NAME])
        self._tag_strip_delegate = TagStripDelegate(self._table)
        self._table.setItemDelegateForColumn(COL_TAGS, self._tag_strip_delegate)

        # Visual-mode delegates: these forward to the default text
        # rendering in compact mode, and paint icons in visual mode.
        self._abilities_visual_delegate = VisualIconDelegate("abilities", self._table)
        self._mutations_visual_delegate = VisualIconDelegate("mutations", self._table)
        self._table.setItemDelegateForColumn(COL_ABIL, self._abilities_visual_delegate)
        self._table.setItemDelegateForColumn(COL_MUTS, self._mutations_visual_delegate)

        # Room: size to content so it adapts to room name length
        hh.setSectionResizeMode(COL_ROOM, QHeaderView.ResizeToContents)

        # Narrow columns keep today's defaults but can now be widened for translated text.
        for col, width in [
            (COL_GEN, _W_GEN),
            (COL_STAT, _W_STATUS),
            (COL_ADV, 72),
            (COL_CLASS, 92),
            (COL_BL, 34),
            (COL_MB, 34),
            (COL_PIN, 34),
            (COL_SUM, 38),
            (COL_AGG, _W_TRAIT_NARROW),
            (COL_LIB, _W_TRAIT_NARROW),
            (COL_INBRD, _W_TRAIT_NARROW),
            (COL_SEXUALITY, _W_TRAIT),
        ] + [(c, _W_STAT) for c in STAT_COLS]:
            hh.setSectionResizeMode(col, QHeaderView.Interactive)
            self._table.setColumnWidth(col, width)

        # Abilities: interactive — user drags to taste
        hh.setSectionResizeMode(COL_ABIL, QHeaderView.Interactive)
        self._table.setColumnWidth(COL_ABIL, self._base_col_widths[COL_ABIL])

        # Mutations: interactive
        hh.setSectionResizeMode(COL_MUTS, QHeaderView.Interactive)
        self._table.setColumnWidth(COL_MUTS, self._base_col_widths[COL_MUTS])

        # Relations: interactive
        hh.setSectionResizeMode(COL_RELNS, QHeaderView.Interactive)
        self._table.setColumnWidth(COL_RELNS, self._base_col_widths[COL_RELNS])

        # Narrow auxiliary columns keep their defaults but can be widened manually.
        hh.setSectionResizeMode(COL_REL, QHeaderView.Interactive)
        self._table.setColumnWidth(COL_REL, self._base_col_widths[COL_REL])

        hh.setSectionResizeMode(COL_AGE, QHeaderView.Interactive)
        self._table.setColumnWidth(COL_AGE, self._base_col_widths[COL_AGE])

        hh.setSectionResizeMode(COL_GEN_DEPTH, QHeaderView.Interactive)
        self._table.setColumnWidth(COL_GEN_DEPTH, _W_GEN)
        self._table.setColumnHidden(COL_GEN_DEPTH, True)

        # Source: Stretch — absorbs blank space, hidden by default (behind lineage toggle)
        hh.setSectionResizeMode(COL_SRC, QHeaderView.Stretch)
        self._table.setColumnHidden(COL_SRC, True)
        self._table.setContextMenuPolicy(Qt.CustomContextMenu)
        self._table.customContextMenuRequested.connect(self._on_table_context_menu)

        self._table.setStyleSheet("""
            QTableView {
                background:#0d0d1c; alternate-background-color:#131326;
                color:#ddd; border:none; font-size:12px;
                selection-background-color:#1e3060;
            }
            QTableView::item { padding:3px 4px; }
            QTableView::item:selected { color:#fff; }
            QHeaderView::section {
                background:#16213e; color:#888; padding:5px 4px;
                border:none; border-bottom:1px solid #1e1e38;
                border-right:1px solid #2a2a50;
                font-size:11px; font-weight:bold;
            }
            QScrollBar:vertical { background:#0d0d1c; width:10px; }
            QScrollBar::handle:vertical {
                background:#252545; border-radius:5px; min-height:20px;
            }
        """)

        self._table.selectionModel().selectionChanged.connect(self._on_selection)
        self._table.clicked.connect(self._on_table_clicked)
        self._search.textChanged.connect(self._proxy_model.set_name_filter)
        self._search.textChanged.connect(self._update_count)
        self._search.textChanged.connect(lambda _: self._refresh_bulk_view_buttons())
        self._fight_club_abilities_filter.textChanged.connect(self._proxy_model.set_abilities_filter)
        self._fight_club_abilities_filter.textChanged.connect(self._update_count)
        self._fight_club_abilities_filter.textChanged.connect(lambda _: self._refresh_bulk_view_buttons())
        self._fight_club_mutations_filter.textChanged.connect(self._proxy_model.set_mutations_filter)
        self._fight_club_mutations_filter.textChanged.connect(self._update_count)
        self._fight_club_mutations_filter.textChanged.connect(lambda _: self._refresh_bulk_view_buttons())
        vs.addWidget(self._table)

        # Detail panel
        self._detail = CatDetailPanel()
        self._detail.set_generation_source(lambda: self._source_model.data_generation)
        vs.addWidget(self._detail)
        vs.setStretchFactor(0, 1)
        vs.setStretchFactor(1, 0)

        # Build all secondary views eagerly so every tab is ready when
        # the user clicks it — no freeze on first navigation.
        self._content_vb = vb
        self._build_all_views()

        # Loading overlay — shown during background save parse, dismissed before UI population
        self._loading_overlay = QWidget(w)
        self._loading_overlay.setStyleSheet("background:#0a0a18;")
        lo_vb = QVBoxLayout(self._loading_overlay)
        lo_vb.setAlignment(Qt.AlignCenter)
        self._loading_label = QLabel(_tr("loading.save_file"))
        self._loading_label.setStyleSheet("color:#aaa; font-size:15px; font-weight:bold;")
        self._loading_label.setAlignment(Qt.AlignCenter)
        self._loading_bar = QProgressBar()
        self._loading_bar.setFixedWidth(320)
        self._loading_bar.setFixedHeight(16)
        self._loading_bar.setRange(0, 0)  # indeterminate pulse
        self._loading_bar.setTextVisible(False)
        self._loading_bar.setStyleSheet(
            "QProgressBar { background:#1a1a32; border:1px solid #2a2a4a; border-radius:4px; }"
            "QProgressBar::chunk { background:#3f8f72; border-radius:3px; }"
        )
        lo_vb.addWidget(self._loading_label)
        lo_vb.addSpacing(10)
        lo_vb.addWidget(self._loading_bar, 0, Qt.AlignCenter)
        self._loading_overlay.hide()

        return w
