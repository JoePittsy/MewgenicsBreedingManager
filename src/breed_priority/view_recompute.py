"""Cat-list ingestion and background scoring orchestration for BreedPriorityView.

Mixin for :class:`breed_priority.BreedPriorityView`; relies on state
initialised in ``BreedPriorityView.__init__``.
"""

from PySide6.QtWidgets import QWidget, QHBoxLayout, QLabel, QFrame, QCheckBox
from PySide6.QtCore import Qt

from save_parser import risk_percent, can_breed

from .filters import cat_passes_filter
from .scoring import (
    TRAIT_LOW_THRESHOLD, TRAIT_HIGH_THRESHOLD, ability_base, is_basic_trait,
)
from .theme import (
    CLR_DESIRABLE, CLR_UNDESIRABLE, CLR_GENDER_MALE, CLR_GENDER_FEMALE,
    CLR_GENDER_UNKNOWN, CLR_TEXT_UI_LABEL, CLR_TEXT_COUNT, CLR_SURFACE_SEPARATOR,
)
from .columns import COL_NAME
from .scoring_worker import _BreedPriorityScoringWorker


class RecomputeMixin:
    """BreedPriorityView: cat ingestion and scoring orchestration."""

    # ── Data ─────────────────────────────────────────────────────────────────

    def set_cats(self, cats: list):
        self._cats = cats
        alive = [c for c in cats if c.status == "In House"]
        _risk_memo: dict = {}

        saved_rooms = self._saved_scope.get("rooms", {})
        self._chk_all_cats.blockSignals(True)
        self._chk_all_cats.setChecked(self._saved_scope.get("all_cats", True))
        self._chk_all_cats.blockSignals(False)
        while self._room_checks_vb.count():
            item = self._room_checks_vb.takeAt(0)
            if item.widget():
                item.widget().deleteLater()
        self._room_checks.clear()

        _ROOM_ORDER = {
            "Attic": 0,
            "Floor2_Large": 1, "Floor2_Small": 2,
            "Floor1_Large": 3, "Floor1_Small": 4,
        }
        rooms = sorted(
            {c.room for c in alive if c.room},
            key=lambda r: _ROOM_ORDER.get(r, 99),
        )
        _all_cats_on = self._chk_all_cats.isChecked()
        # Gender colors matching the table's Gender column chips
        _GC_M = CLR_GENDER_MALE
        _GC_F = CLR_GENDER_FEMALE
        _GC_U = CLR_GENDER_UNKNOWN
        for room in rooms:
            room_cats = [c for c in alive if c.room == room]
            # For risk calculation, exclude kittens when the option is on.
            risk_cats = [c for c in room_cats if not self._is_kitten(c)] \
                if self._hide_kittens else room_cats
            _n = len(room_cats)
            _nm = sum(1 for c in room_cats if getattr(c, 'gender_display', '?') in ('M', 'Male'))
            _nf = sum(1 for c in room_cats if getattr(c, 'gender_display', '?') in ('F', 'Female'))
            _nu = _n - _nm - _nf
            _room_avg_r = 0.0
            if len(risk_cats) > 1:
                _per_cat = []
                for _cat in risk_cats:
                    _vals = [
                        float(risk_percent(_cat, _other, _risk_memo))
                        for _other in risk_cats
                        if _other is not _cat and can_breed(_cat, _other)[0]
                    ]
                    if _vals:
                        _per_cat.append(sum(_vals) / len(_vals))
                if _per_cat:
                    _room_avg_r = sum(_per_cat) / len(_per_cat)

            row_w = QWidget()
            row_w.setStyleSheet("background:transparent;")
            row_h = QHBoxLayout(row_w)
            row_h.setContentsMargins(0, 0, 0, 0)
            row_h.setSpacing(3)

            chk = QCheckBox(self._room_display.get(room, room))
            chk.setStyleSheet(f"color:{CLR_TEXT_UI_LABEL}; font-size:13px;")
            # If All Cats is on, all room boxes start checked; otherwise restore saved state
            chk.setChecked(_all_cats_on or saved_rooms.get(room, False))
            chk.stateChanged.connect(self._on_room_changed)
            row_h.addWidget(chk)
            _row_vsep = QFrame()
            _row_vsep.setFrameShape(QFrame.VLine)
            _row_vsep.setStyleSheet(f"color:{CLR_SURFACE_SEPARATOR};")
            _row_vsep.setFixedWidth(1)
            row_h.addWidget(_row_vsep)

            if _n > 0:
                for _cnt, _gc in ((_nm, _GC_M), (_nf, _GC_F), (_nu, _GC_U)):
                    _pct = round(_cnt / _n * 100)
                    _glbl = QLabel(f"{_pct}%")
                    _glbl.setFixedWidth(32)   # fixed width keeps columns vertically aligned
                    _glbl.setStyleSheet(
                        f"color:{CLR_TEXT_COUNT if _pct == 0 else _gc}; font-size:14px;"
                    )
                    _glbl.setAlignment(Qt.AlignRight | Qt.AlignVCenter)
                    row_h.addWidget(_glbl)
                _r_lbl = QLabel(f"R{_room_avg_r:.1f}")
                _r_lbl.setFixedWidth(44)
                if _room_avg_r <= 2.0:
                    _r_color = CLR_DESIRABLE
                elif _room_avg_r <= 4.0:
                    _r_color = "#b0a040"
                elif _room_avg_r <= 8.0:
                    _r_color = "#e08030"
                else:
                    _r_color = CLR_UNDESIRABLE
                _r_lbl.setStyleSheet(f"color:{_r_color}; font-size:14px;")
                _r_lbl.setAlignment(Qt.AlignRight | Qt.AlignVCenter)
                row_h.addWidget(_r_lbl)

            self._room_checks_vb.addWidget(row_w)
            self._room_checks[room] = chk

        self._all_active_abilities = sorted({
            ability_base(a)
            for c in alive for a in c.abilities
            if not is_basic_trait(a)
        })
        self._all_passive_abilities = sorted({
            ability_base(a)
            for c in alive for a in c.passive_abilities
            if not is_basic_trait(a)
        })
        self._all_disorders = sorted({
            ability_base(a)
            for c in alive for a in getattr(c, 'disorders', [])
            if not is_basic_trait(a)
        })
        # Full union kept for scoring and Complex Weights
        self._all_abilities = sorted(
            set(self._all_active_abilities) | set(self._all_passive_abilities) | set(self._all_disorders)
        )
        self._all_good_mutations = sorted({
            m for c in alive for m in c.mutations
            if not is_basic_trait(m)
        })
        self._all_defects = sorted({
            m for c in alive for m in getattr(c, 'defects', [])
            if not is_basic_trait(m)
        })
        # Full union kept for scoring and Complex Weights
        self._all_mutations = sorted(set(self._all_good_mutations) | set(self._all_defects))
        # Track which mutation names are birth defects (for auto-defaulting to undesirable)
        self._defect_names: set[str] = {
            d for c in alive for d in getattr(c, 'defects', [])
        }
        self._mutation_tips: dict[str, str] = {}
        for c in alive:
            for text, tip in getattr(c, "mutation_chip_items", []):
                if tip and text not in self._mutation_tips:
                    self._mutation_tips[text] = tip
            for text, tip in getattr(c, "defect_chip_items", []):
                if tip and text not in self._mutation_tips:
                    self._mutation_tips[text] = tip
        # Auto-default defects to undesirable
        for defect in self._defect_names:
            if defect not in self._ma_ratings:
                self._ma_ratings[defect] = -1
        self._selected_cat = None
        self._populate_trait_table(self._active_abilities_table, self._all_active_abilities)
        self._populate_trait_table(self._passive_abilities_table, self._all_passive_abilities)
        self._populate_trait_table(self._disorders_table, self._all_disorders)
        self._populate_trait_table(self._good_mutations_table, self._all_good_mutations)
        self._populate_trait_table(self._defects_table, self._all_defects)
        if self._cw_dialog is not None and self._cw_dialog.isVisible():
            self._cw_dialog.refresh_traits(self._all_abilities + self._all_mutations)
        self.recompute()

    def recompute(self, *_):
        if self._populating:
            return
        # Defer until the view is actually visible — avoids burning CPU
        # re-scoring every time cats change while the user is on another tab.
        if not self.isVisible():
            self._scoring_stale = True
            return
        self._scoring_stale = False
        _restore_name = self._selected_cat.name if self._selected_cat else None

        scope_cats = self._get_scope_cats()
        _no_scope = len(scope_cats) == 0
        self._no_scope_banner.setVisible(_no_scope)

        alive = [c for c in self._cats if c.status == "In House"]
        if self._hide_kittens:
            alive = [c for c in alive if not self._is_kitten(c)]
        if self._hide_out_of_scope and not _no_scope:
            scope_set = {id(c) for c in scope_cats}
            alive = [c for c in alive if id(c) in scope_set]

        scope_set = {id(c) for c in scope_cats}

        # ── Dispatch the heavy score computation to a background thread ──
        # Retire any previous worker so only the most recent request wins.
        self._scoring_revision += 1
        self._cancel_scoring_worker()

        worker = _BreedPriorityScoringWorker(
            alive=alive,
            all_cats=self._cats,
            scope_cats=scope_cats,
            scope_set=scope_set,
            ma_ratings=self._ma_ratings,
            stat_names=self._stat_names,
            weights=self._weights,
            display_name_fn=self._display_name,
            use_current_stats=self._use_current_stats,
            add_mutation_stats=self._add_mutation_stats,
            run_revision=self._scoring_revision,
        )
        # Stash the main-thread state needed to render when the worker returns.
        worker._render_ctx = {
            "restore_name": _restore_name,
            "no_scope": _no_scope,
        }
        worker.finished_with_data.connect(self._on_scoring_finished)
        self._scoring_worker = worker
        worker.start()

    def _cancel_scoring_worker(self):
        """Interrupt and detach the current worker so stale results are ignored."""
        w = self._scoring_worker
        if w is None:
            return
        w.requestInterruption()
        try:
            w.finished_with_data.disconnect(self._on_scoring_finished)
        except (TypeError, RuntimeError):
            pass  # already disconnected or C++ object gone
        w.finished_with_data.connect(w.deleteLater)
        self._scoring_worker = None

    def _finalize_recompute(self, alive, results, children_in_scope_fn, restore_name):
        """Sort, filter, restore selection, and sync overlays after table population."""
        self._score_table.setSortingEnabled(True)
        shh = self._score_table.horizontalHeader()
        shh.blockSignals(True)
        self._score_table.sortItems(self._sort_col, self._sort_order)
        shh.blockSignals(False)

        # Apply row filters
        if self._filters_enabled and self._filters.is_any_active():
            _alive_by_name = {c.name: c for c in alive}
            _passes = {
                id(cat): cat_passes_filter(
                    cat, results[id(cat)], children_in_scope_fn(cat),
                    self._filters, TRAIT_LOW_THRESHOLD, TRAIT_HIGH_THRESHOLD,
                    self._room_display,
                )
                for cat in alive
            }
            for _r in range(self._score_table.rowCount()):
                _ni = self._score_table.item(_r, COL_NAME)
                if _ni:
                    _cat = _alive_by_name.get(_ni.text())
                    self._score_table.setRowHidden(_r, not (_cat and _passes.get(id(_cat), True)))
        else:
            for _r in range(self._score_table.rowCount()):
                self._score_table.setRowHidden(_r, False)

        if restore_name:
            for r in range(self._score_table.rowCount()):
                item = self._score_table.item(r, 0)
                if item and item.text() == restore_name:
                    self._score_table.blockSignals(True)
                    self._score_table.selectRow(r)
                    self._score_table.blockSignals(False)
                    break

        self._hate_overlay.update()
        self._refresh_children_panel()
        self._refresh_risk_panel()
