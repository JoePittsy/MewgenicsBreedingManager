"""Control handlers for BreedPriorityView: scope, weights, display mode, heatmap,
column widths/visibility, sorting, filters, complex weights and popups.

Mixin for :class:`breed_priority.BreedPriorityView`; relies on state
initialised in ``BreedPriorityView.__init__``.
"""

from PySide6.QtWidgets import QTableWidgetItem
from PySide6.QtCore import Qt

from .filters import FilterDialog
from .scoring import BREED_PRIORITY_WEIGHTS
from .theme import (
    CLR_LABEL_SUBDUED, CLR_TEXT_UI_LABEL, CLR_TEXT_COUNT, CLR_BG_ALT,
    CLR_BG_SCORE_AREA, CLR_BG_HEADER_BDR, CLR_SURFACE_SEPARATOR,
)
from .styles import (
    SEGMENTED_CONTROL_BUTTON_STYLE, ACTION_BUTTON_PRIMARY_EMPHASIS_STYLE,
    ACTION_BUTTON_PRIMARY_STYLE, ACTION_BUTTON_SECONDARY_STYLE,
    TOGGLE_BUTTON_INACTIVE_STYLE,
)
from .columns import (
    _COL_STAT_START, _NUM_STAT_COLS, COL_CW_SECTION_START, _SEP_COLS, _SEP_MIN_WIDTH,
    _SINGLE_VALUE_CENTER_SCORE_COLS, _MULTI_VALUE_LEFT_SCORE_COLS,
)
from .complex_weights import ComplexWeightsDialog
from .weight_popup import show_weights_popup
from .stats_overview import show_stats_overview
from .delegates import _CWDelegate, _SortHighlightHeader


class ControlsMixin:
    """BreedPriorityView: control handlers, filters and popups."""

    # ── Scope helpers ─────────────────────────────────────────────────────────

    def _is_kitten(self, cat) -> bool:
        age = getattr(cat, 'age', None)
        return age is not None and age <= 1

    def _get_scope_cats(self) -> list:
        alive = [c for c in self._cats if c.status == "In House"]
        if self._hide_kittens:
            alive = [c for c in alive if not self._is_kitten(c)]
        if self._chk_all_cats.isChecked():
            return alive
        selected = {r for r, chk in self._room_checks.items() if chk.isChecked()}
        if not selected:
            return []   # empty scope - no rooms selected
        return [c for c in alive if c.room in selected]

    def _on_weight_changed(self, key: str, val: float):
        self._weights[key] = val
        self._save_ratings()
        self.recompute()

    def _reset_weights(self):
        for key, val in BREED_PRIORITY_WEIGHTS.items():
            self._weights[key] = val
            if key in self._weight_spins:
                self._weight_spins[key].blockSignals(True)
                self._weight_spins[key].setValue(val)
                self._weight_spins[key].blockSignals(False)
        self._save_ratings()
        self.recompute()

    def _on_all_cats_changed(self, *_):
        """Checking All Cats → check every room; unchecking → uncheck every room."""
        checked = self._chk_all_cats.isChecked()
        for chk in self._room_checks.values():
            chk.blockSignals(True)
            chk.setChecked(checked)
            chk.blockSignals(False)
        self._scope_commit()

    def _on_room_changed(self, *_):
        """Any individual room toggle → uncheck All Cats, then recompute."""
        self._chk_all_cats.blockSignals(True)
        self._chk_all_cats.setChecked(False)
        self._chk_all_cats.blockSignals(False)
        self._scope_commit()

    def _scope_commit(self):
        self._saved_scope = {
            "all_cats": self._chk_all_cats.isChecked(),
            "rooms": {r: chk.isChecked() for r, chk in self._room_checks.items()},
        }
        self._save_ratings()
        self.recompute()

    def _on_hide_kittens_changed(self, *_):
        self._hide_kittens = self._chk_hide_kittens.isChecked()
        self._save_ratings()
        self.recompute()

    def _on_hide_out_of_scope_changed(self, *_):
        self._hide_out_of_scope = self._chk_hide_out_of_scope.isChecked()
        self._save_ratings()
        self.recompute()

    def _on_use_current_stats_changed(self, *_):
        self._use_current_stats = self._chk_use_current_stats.isChecked()
        self._save_ratings()
        self.recompute()

    def _on_add_mutation_stats_changed(self, *_):
        self._add_mutation_stats = self._chk_add_mutation_stats.isChecked()
        self._save_ratings()
        self.recompute()

    def _on_display_mode_changed(self, btn_id: int, checked: bool):
        if not checked:
            return
        _old_mode = self._display_mode
        self._display_mode = ("score", "values", "both")[btn_id]
        # Snapshot current column widths for the old mode before switching
        self._snapshot_col_widths(_old_mode)
        # Apply saved column widths for the new mode
        self._apply_mode_col_widths()
        self._save_ratings()
        self.recompute()

    def _snapshot_col_widths(self, mode: str):
        """Capture static column widths into the per-mode dict.

        CW columns (>= COL_CW_SECTION_START) are excluded — they reset to
        their default width each time _rebuild_cw_columns() runs.
        """
        widths = {}
        for ci in range(COL_CW_SECTION_START):  # static columns only
            if ci in _SEP_COLS:
                continue
            w = self._score_table.columnWidth(ci)
            if w > 0:
                widths[ci] = w
        self._col_widths[mode] = widths

    def _apply_mode_col_widths(self):
        """Apply saved column widths for the current display mode, or keep defaults."""
        _mode_w = self._col_widths.get(self._display_mode, {})
        if not _mode_w:
            return
        shh = self._score_table.horizontalHeader()
        shh.blockSignals(True)
        for ci in range(self._score_table.columnCount()):
            if ci in _SEP_COLS:
                continue  # separator columns have fixed width
            if ci in _mode_w:
                self._score_table.setColumnWidth(ci, _mode_w[ci])
        shh.blockSignals(False)

    def _on_heatmap_toggled(self, checked: bool):
        self._heatmap_on = checked
        self._update_heat_options_enabled()
        self._save_ratings()
        self.recompute()

    def _update_heat_options_enabled(self):
        """Enable/disable heat algo buttons based on heatmap toggle state."""
        _on = self._heatmap_on
        _disabled_style = """
            QPushButton {{
                color: {fg}; background: {bg}; border: 1px solid {border};
                padding: 1px 7px; font-size: 12px; border-radius: 0px;
            }}
            QPushButton:checked {{
                color: {fg_checked}; background: {bg_checked}; border-color: {border_checked};
            }}
        """.format(
            fg=CLR_TEXT_COUNT,
            bg=CLR_BG_SCORE_AREA,
            border=CLR_SURFACE_SEPARATOR,
            fg_checked=CLR_TEXT_UI_LABEL,
            bg_checked=CLR_BG_ALT,
            border_checked=CLR_BG_HEADER_BDR,
        )
        for _hb in (self._btn_heat_col, self._btn_heat_row):
            _hb.setEnabled(_on)
            _hb.setStyleSheet(SEGMENTED_CONTROL_BUTTON_STYLE if _on else _disabled_style)
        self._ha_lbl.setStyleSheet(
            f"color:{CLR_LABEL_SUBDUED}; font-size:12px;" if _on
            else f"color:{CLR_TEXT_COUNT}; font-size:12px;")

    def _on_heat_algo_changed(self, btn_id: int, checked: bool):
        if not checked:
            return
        self._heat_algo = ("column", "row")[btn_id]
        self._save_ratings()
        self.recompute()

    def _on_show_stats_changed(self, *_):
        self._show_stats = self._chk_show_stats.isChecked()
        self._save_ratings()
        self._apply_stat_column_visibility()

    def _apply_stat_column_visibility(self):
        _STAT_DEFAULT_W = 36
        for ci in range(_COL_STAT_START, _COL_STAT_START + _NUM_STAT_COLS):
            if self._show_stats:
                self._score_table.showColumn(ci)
                # showColumn() may restore Qt's internal pre-hide width which
                # can be wrong; explicitly apply the saved or default width.
                _mode_w = self._col_widths.get(self._display_mode, {})
                self._score_table.setColumnWidth(
                    ci, _mode_w.get(ci, _STAT_DEFAULT_W)
                )
            else:
                self._score_table.hideColumn(ci)

    @staticmethod
    def _score_col_alignment(col_idx: int):
        if col_idx in _MULTI_VALUE_LEFT_SCORE_COLS:
            return Qt.AlignLeft | Qt.AlignVCenter
        if col_idx in _SINGLE_VALUE_CENTER_SCORE_COLS:
            return Qt.AlignCenter
        return Qt.AlignCenter

    def _on_col_resized(self, logical_idx: int, _old: int, new_size: int):
        if new_size == 0:
            return  # hideColumn() fires sectionResized(0) - don't save that
        if logical_idx in _SEP_COLS:
            if new_size < _SEP_MIN_WIDTH:
                self._score_table.setColumnWidth(logical_idx, _SEP_MIN_WIDTH)
            return
        mode = self._display_mode
        if mode not in self._col_widths:
            self._col_widths[mode] = {}
        self._col_widths[mode][logical_idx] = new_size
        self._col_save_timer.start()  # debounced - saves 600ms after last drag

    def _on_sort_indicator_changed(self, col_idx: int, order):
        if col_idx in _SEP_COLS:
            return  # don't sort on separator columns
        self._sort_col = col_idx
        self._sort_order = order
        self._update_sort_label()
        self._save_ratings()

    def _update_sort_label(self):
        """Drive the header highlight - the label is gone, the column speaks for itself."""
        hh = self._score_table.horizontalHeader()
        if isinstance(hh, _SortHighlightHeader):
            hh.set_sort(self._sort_col, self._sort_order)

    _FILTER_BTN_ACTIVE = ACTION_BUTTON_PRIMARY_EMPHASIS_STYLE
    _FILTER_BTN_INACTIVE = ACTION_BUTTON_SECONDARY_STYLE
    _FILTER_TOGGLE_ON = ACTION_BUTTON_PRIMARY_STYLE
    _FILTER_TOGGLE_OFF = TOGGLE_BUTTON_INACTIVE_STYLE

    def _update_filter_btn(self):
        active = self._filters.is_any_active()
        effectively_on = active and self._filters_enabled
        self._filter_btn.setText("Filters ●" if active else "Filters…")
        self._filter_btn.setStyleSheet(
            self._FILTER_BTN_ACTIVE if active else self._FILTER_BTN_INACTIVE
        )
        # Toggle button: only visible when filters are configured
        if hasattr(self, '_filter_toggle'):
            self._filter_toggle.setVisible(active)
            self._filter_toggle.blockSignals(True)
            self._filter_toggle.setChecked(self._filters_enabled)
            self._filter_toggle.blockSignals(False)
            self._filter_toggle.setText("On" if self._filters_enabled else "Off")
            self._filter_toggle.setStyleSheet(
                self._FILTER_TOGGLE_ON if self._filters_enabled else self._FILTER_TOGGLE_OFF
            )
        if hasattr(self, '_filters_active_lbl'):
            self._filters_active_lbl.setVisible(effectively_on)

    def _on_filter_toggle(self):
        self._filters_enabled = self._filter_toggle.isChecked()
        self._save_ratings()
        self._update_filter_btn()
        self.recompute()

    def _open_filters(self):
        _avail_rooms = sorted({
            self._room_display.get(c.room, c.room or "")
            for c in self._cats
            if c.room
        })
        dlg = FilterDialog(self, self._filters, _avail_rooms)
        if dlg.exec():
            new_state = dlg.applied_state()
            if new_state is not None:
                self._filters = new_state
                self._save_ratings()
                self._update_filter_btn()
                self.recompute()

    # ── Complex Weights ───────────────────────────────────────────────────────

    def _open_complex_weights(self):
        if self._cw_dialog is None or not self._cw_dialog.isVisible():
            self._cw_dialog = ComplexWeightsDialog(
                self,
                self._complex_weights,
                all_traits=self._all_abilities + self._all_mutations,
                stat_names=self._stat_names,
            )
            self._cw_dialog.cw_changed.connect(self._on_cw_changed)
            self._cw_dialog.show()
        else:
            self._cw_dialog.raise_()
            self._cw_dialog.activateWindow()

    def _on_cw_changed(self):
        self._save_ratings()
        self._rebuild_cw_columns()
        self.recompute()

    def _rebuild_cw_columns(self):
        """Sync table column count, headers, and delegates for enabled CWs."""
        enabled_cws = [cw for cw in self._complex_weights if cw.enabled]
        total_cols = COL_CW_SECTION_START + len(enabled_cws)

        shh = self._score_table.horizontalHeader()
        shh.blockSignals(True)
        self._score_table.setColumnCount(total_cols)
        _cw_delegate = _CWDelegate(self._score_table)
        for i, cw in enumerate(enabled_cws):
            cw_col = COL_CW_SECTION_START + i
            item = QTableWidgetItem(cw.name[:10])
            self._score_table.setHorizontalHeaderItem(cw_col, item)
            self._score_table.setColumnWidth(cw_col, 58)
            self._score_table.setItemDelegateForColumn(cw_col, _cw_delegate)
        shh.blockSignals(False)

    # ── Weights popup ─────────────────────────────────────────────────────────

    def _show_weights_popup(self):
        show_weights_popup(self, self._weights)

    def _open_stats_overview(self):
        """Open (or raise) the current-stats overview window."""
        dlg = getattr(self, '_stats_overview_dlg', None)
        if dlg is None or not dlg.isVisible():
            self._stats_overview_dlg = show_stats_overview(
                self, self._cats, self._stat_names,
                room_display=self._room_display,
            )
        else:
            self._stats_overview_dlg.refresh(self._cats)
            self._stats_overview_dlg.raise_()
