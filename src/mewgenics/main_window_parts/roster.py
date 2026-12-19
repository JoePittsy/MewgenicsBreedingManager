"""MainWindow mixin: Roster table: selection -> detail panel, room filters, header/count, bulk and per-cat toggles."""
from PySide6.QtWidgets import QPushButton, QMenu
from PySide6.QtCore import Qt, QModelIndex
from save_parser import Cat, _is_hater_pair
from mewgenics.constants import (
    COL_NAME, COL_AGE, COL_ROOM, COL_BL, COL_MB, COL_PIN, COL_SUM, COL_GEN_DEPTH, COL_SRC,
)
from mewgenics.utils.config import _save_current_view
from mewgenics.utils.localization import ROOM_DISPLAY, _tr
from mewgenics.utils.thresholds import _current_threshold_summary
from mewgenics.utils.cat_persistence import (
    _save_blacklist, _save_must_breed, _save_pinned, _save_tags, _save_not_adventured,
)


class RosterMixin:
    """Roster table: selection -> detail panel, room filters, header/count, bulk and per-cat toggles."""

    @staticmethod
    def _set_bulk_toggle_label(btn: QPushButton, label: str, enabled: bool):
        btn.setText(_tr("bulk.label_template", label=label, state=_tr("common.on" if enabled else "common.off")))

    @staticmethod
    def _style_room_action_button(btn: QPushButton, background: str, border: str, hover_background: str, width: int = 110):
        btn.setCheckable(False)
        btn.setMinimumWidth(width)
        btn.setStyleSheet(
            "QPushButton { "
            f"background:{background}; color:#f1f1f1; border:1px solid {border}; "
            "border-radius:4px; padding:4px 10px; font-size:11px; font-weight:bold; }"
            f"QPushButton:hover {{ background:{hover_background}; }}"
            "QPushButton:pressed { background:#1a1a1a; }"
        )

    def _set_room_action_button_texts(self):
        self._room_must_breed_btn.setText(_tr("bulk.toggle_must_breed"))
        self._room_must_breed_btn.setToolTip(_tr("bulk.toggle_must_breed.tooltip"))
        self._room_breeding_block_btn.setText(_tr("bulk.toggle_breeding_block"))
        self._room_breeding_block_btn.setToolTip(_tr("bulk.toggle_breeding_block.tooltip"))
        self._room_pin_btn.setText(_tr("bulk.toggle_pin", default="Toggle Pin"))
        self._room_pin_btn.setToolTip(_tr("bulk.toggle_pin.tooltip", default="Toggle pin for selected cats"))

    def _room_view_target_cats(self, room_key=None) -> list[Cat]:
        if room_key in (None, "__all__"):
            return self._selected_cats()
        return self._visible_filtered_cats()

    def _active_room_key(self):
        if self._active_btn is not None:
            for key, btn in self._room_btns.items():
                if btn is self._active_btn:
                    return key
        return None

    def _toggle_room_view_boolean(self, attr: str, room_key=None) -> int:
        cats = self._room_view_target_cats(room_key)
        mw_status = self.statusBar()
        if not cats:
            if room_key in (None, "__all__"):
                mw_status.showMessage("Select cats first, then click a room action.")
            else:
                mw_status.showMessage("No cats in the current room view needed a change.")
            return 0

        current = [bool(getattr(cat, attr, False)) for cat in cats]
        target_state = not all(current)
        changed = 0
        for cat in cats:
            if attr == "is_pinned":
                if cat.is_pinned == target_state:
                    continue
                cat.is_pinned = target_state
                changed += 1
                continue
            if attr == "must_breed":
                if cat.must_breed == target_state:
                    continue
                cat.must_breed = target_state
                if target_state:
                    cat.is_blacklisted = False
                changed += 1
                continue
            if attr == "is_blacklisted":
                if cat.is_blacklisted == target_state and (not target_state or not cat.must_breed):
                    continue
                cat.is_blacklisted = target_state
                if target_state:
                    cat.must_breed = False
                changed += 1

        if changed == 0:
            mw_status.showMessage("No cats in view needed a change.")
            return 0
        self._emit_bulk_toggle_refresh()
        return changed

    def _toggle_room_must_breed(self, room_key=None):
        changed = self._toggle_room_view_boolean("must_breed", room_key)
        if changed:
            self.statusBar().showMessage(_tr("bulk.status.toggled_must_breed", default="Toggled must breed for {count} selected cats", count=changed))

    def _toggle_room_breeding_block(self, room_key=None):
        changed = self._toggle_room_view_boolean("is_blacklisted", room_key)
        if changed:
            self.statusBar().showMessage(_tr("bulk.status.toggled_breeding_block", default="Toggled breeding block for {count} selected cats", count=changed))

    def _toggle_room_pin(self, room_key=None):
        changed = self._toggle_room_view_boolean("is_pinned", room_key)
        if changed:
            self.statusBar().showMessage(_tr("bulk.status.toggled_pin", default="Toggled pin for {count} selected cats", count=changed))

    # ── Selection → detail ────────────────────────────────────────────────

    def _on_selection(self):
        rows = list({
            self._proxy_model.mapToSource(idx).row()
            for idx in self._table.selectionModel().selectedRows()
        })
        cats = [c for r in rows[:2] if (c := self._source_model.cat_at(r)) is not None]
        room_key = self._current_room_key()
        if room_key == "__fight_club__" and len(cats) > 1:
            cats = cats[:1]
        elif len(cats) == 2 and _is_hater_pair(cats[0], cats[1]) and not self._pair_detail_override:
            cats = cats[:1]
        was_collapsed = self._detail.maximumHeight() == 0
        self._detail.show_cats(cats, defer=True)
        if cats and was_collapsed:
            total   = self._detail_splitter.height()
            panel_h = 200 if len(cats) == 1 else 300
            self._detail_splitter.setSizes([max(10, total - panel_h), panel_h])

        # Highlight compatibility: dim incompatible cats when 1 is selected.
        # Fight Club isn't a breeding view, so skip the dimming there.
        focus = cats[0] if len(cats) == 1 else None
        is_fight_club = room_key == "__fight_club__" or getattr(self, "_fight_club_layout_active", False)
        table_focus = None if is_fight_club else focus
        self._source_model.set_focus_cat(table_focus)
        if self._tree_view is not None and self._tree_view.isVisible() and focus is not None:
            self._tree_view.select_cat(focus)
        if self._safe_breeding_view is not None and self._safe_breeding_view.isVisible() and focus is not None:
            self._safe_breeding_view.select_cat(focus)

    def _on_table_clicked(self, proxy_index: QModelIndex):
        if not proxy_index.isValid() or proxy_index.column() not in (COL_BL, COL_MB, COL_PIN):
            return
        src_index = self._proxy_model.mapToSource(proxy_index)
        if not src_index.isValid():
            return
        current = self._source_model.data(src_index, Qt.CheckStateRole)
        next_state = Qt.Unchecked if current == Qt.Checked else Qt.Checked
        if self._source_model.setData(src_index, next_state, Qt.CheckStateRole):
            self._on_selection()

    def _on_table_context_menu(self, pos):
        index = self._table.indexAt(pos)
        selection_model = self._table.selectionModel()
        if index.isValid() and selection_model is not None and not selection_model.isSelected(index):
            self._table.clearSelection()
            self._table.selectRow(index.row())
        cats = self._selected_cats()
        if not cats and index.isValid():
            src_index = self._proxy_model.mapToSource(index)
            if src_index.isValid():
                cat = self._source_model.cat_at(src_index.row())
                cats = [cat] if cat is not None else []
        if not cats:
            return
        cat = cats[0]

        menu = QMenu(self)
        find_best = menu.addAction(_tr("menu.context.find_best_pair", default="Find Best Pair"))
        open_tree = menu.addAction(_tr("menu.context.open_tree", default="Open Family Tree"))
        jump_planner = menu.addAction(_tr("menu.context.jump_planner", default="Jump to Planner"))
        menu.addSeparator()
        toggle_pin = menu.addAction(_tr("menu.context.toggle_pin", default="Toggle Pin"))
        toggle_mb = menu.addAction(_tr("menu.context.toggle_must_breed", default="Toggle Must Breed"))
        toggle_block = menu.addAction(_tr("menu.context.toggle_block", default="Toggle Block"))
        toggle_not_adv = menu.addAction(_tr("menu.context.toggle_not_adventured", default="Toggle Not Adventured"))

        find_best.triggered.connect(lambda: self._open_safe_breeding_for_cat(cat, quality=True))
        open_tree.triggered.connect(lambda: self._open_tree_for_cat(cat))
        jump_planner.triggered.connect(lambda: self._open_perfect_planner_for_cat(cat))
        toggle_pin.triggered.connect(self._toggle_pin_filtered_cats)
        toggle_mb.triggered.connect(self._toggle_must_breed_filtered_cats)
        toggle_block.triggered.connect(self._toggle_blacklist_filtered_cats)
        toggle_not_adv.triggered.connect(self._toggle_not_adventured_filtered_cats)

        # ── Tag submenu ──
        menu.addSeparator()
        tag_menu = menu.addMenu(_tr("menu.context.tag_submenu", default="Tag"))
        self._populate_tag_context_submenu(tag_menu, cats)

        menu.exec(self._table.viewport().mapToGlobal(pos))

    # ── Filtering ──────────────────────────────────────────────────────────

    def _filter(self, room_key, btn: QPushButton):
        self._push_nav_history()
        if not getattr(self, "_save_view_disabled", False):
            _save_current_view("table")
        self._show_table_view()
        if self._active_btn and self._active_btn is not btn:
            self._active_btn.setChecked(False)
        btn.setChecked(True)
        self._active_btn = btn
        # Room filter and multi-column sort (donation candidates, exceptional
        # breeders, Fight Club) are set together: one re-filter and re-sort.
        if room_key == "__fight_club__":
            sort_columns = [
                (COL_SUM, Qt.DescendingOrder),
                (COL_NAME, Qt.AscendingOrder),
            ]
        elif room_key in ("__donation__", "__exceptional__"):
            sort_columns = [
                (COL_ROOM, Qt.AscendingOrder),
                (COL_AGE, Qt.AscendingOrder),
                (COL_NAME, Qt.AscendingOrder),
            ]
        else:
            sort_columns = []
        self._proxy_model.set_room_and_sort_columns(room_key, sort_columns)

        self._apply_fight_club_layout(room_key == "__fight_club__")
        if room_key != "__fight_club__":
            self._restore_roster_table_defaults()
        self._refresh_bulk_view_buttons(room_key)
        self._update_header(room_key)
        self._update_count()
        self._detail.show_cats([])
        self._source_model.set_focus_cat(None)

    def _visible_filtered_cats(self) -> list[Cat]:
        cats: list[Cat] = []
        for row in range(self._proxy_model.rowCount()):
            src_idx = self._proxy_model.mapToSource(self._proxy_model.index(row, 0))
            if not src_idx.isValid():
                continue
            cat = self._source_model.cat_at(src_idx.row())
            if cat is not None:
                cats.append(cat)
        return cats

    def _selected_cats(self) -> list[Cat]:
        cats: list[Cat] = []
        for idx in self._table.selectionModel().selectedRows():
            src_idx = self._proxy_model.mapToSource(idx)
            if not src_idx.isValid():
                continue
            cat = self._source_model.cat_at(src_idx.row())
            if cat is not None:
                cats.append(cat)
        return cats

    def _refresh_bulk_view_buttons(self, room_key=None):
        if room_key is None and self._active_btn is not None:
            for key, btn in self._room_btns.items():
                if btn is self._active_btn:
                    room_key = key
                    break
        fight_club_view = room_key == "__fight_club__"
        room_visible = room_key in (None, "__all__") or room_key in ROOM_DISPLAY
        bulk_visible = room_key in ("__donation__", "__exceptional__")
        donation_view = room_key == "__donation__"
        exceptional_view = room_key == "__exceptional__"
        alive_view = room_key is None
        if hasattr(self, "_bulk_actions_layout"):
            while self._bulk_actions_layout.count():
                item = self._bulk_actions_layout.takeAt(0)
                if item.widget():
                    item.widget().setParent(None)
            if bulk_visible and donation_view:
                self._bulk_actions_layout.addWidget(self._bulk_blacklist_btn)
                self._bulk_actions_layout.addWidget(self._bulk_must_breed_btn)
            elif bulk_visible:
                self._bulk_actions_layout.addWidget(self._bulk_must_breed_btn)
                self._bulk_actions_layout.addWidget(self._bulk_blacklist_btn)
            elif fight_club_view:
                self._bulk_actions_layout.addWidget(self._bulk_pin_btn)
            if bulk_visible:
                self._bulk_actions_layout.addWidget(self._bulk_pin_btn)
        if hasattr(self, "_bulk_blacklist_btn"):
            self._bulk_blacklist_btn.setVisible(bulk_visible)
        if hasattr(self, "_bulk_must_breed_btn"):
            self._bulk_must_breed_btn.setVisible(bulk_visible)
        if hasattr(self, "_bulk_pin_btn"):
            self._bulk_pin_btn.setVisible(bulk_visible or fight_club_view)
        if hasattr(self, "_room_actions_box"):
            self._room_actions_box.setVisible(room_visible)
        if not (bulk_visible or room_visible or fight_club_view):
            return
        if room_visible:
            self._set_room_action_button_texts()
            return
        if fight_club_view:
            self._bulk_pin_btn.blockSignals(True)
            self._bulk_pin_btn.setChecked(False)
            self._bulk_pin_btn.setCheckable(False)
            self._bulk_pin_btn.setEnabled(True)
            self._bulk_pin_btn.setText(_tr("bulk.toggle_pin", default="Toggle Pin"))
            self._bulk_pin_btn.setToolTip(_tr("bulk.toggle_pin.tooltip", default="Toggle pin on selected cats"))
            self._bulk_pin_btn.blockSignals(False)
            return
        if alive_view:
            self._bulk_blacklist_btn.blockSignals(True)
            try:
                self._bulk_blacklist_btn.setCheckable(False)
                self._bulk_blacklist_btn.setText(_tr("bulk.toggle_breeding_block"))
                self._bulk_blacklist_btn.setEnabled(True)
                self._bulk_blacklist_btn.setToolTip(_tr("bulk.toggle_breeding_block.tooltip"))
            finally:
                self._bulk_blacklist_btn.blockSignals(False)
            self._bulk_must_breed_btn.blockSignals(True)
            try:
                self._bulk_must_breed_btn.setCheckable(False)
                self._bulk_must_breed_btn.setText(_tr("bulk.toggle_must_breed"))
                self._bulk_must_breed_btn.setEnabled(True)
                self._bulk_must_breed_btn.setToolTip(_tr("bulk.toggle_must_breed.tooltip"))
            finally:
                self._bulk_must_breed_btn.blockSignals(False)
            self._bulk_pin_btn.blockSignals(True)
            try:
                self._bulk_pin_btn.setCheckable(False)
                self._bulk_pin_btn.setText(_tr("bulk.toggle_pin", default="Toggle Pin"))
                self._bulk_pin_btn.setEnabled(True)
                self._bulk_pin_btn.setToolTip(_tr("bulk.toggle_pin.tooltip", default="Toggle pin for selected cats"))
            finally:
                self._bulk_pin_btn.blockSignals(False)
            return
        cats = self._visible_filtered_cats()
        all_blocked = bool(cats) and all(cat.is_blacklisted for cat in cats)
        all_must_breed = bool(cats) and all(cat.must_breed for cat in cats)
        self._bulk_blacklist_btn.setCheckable(True)
        self._bulk_blacklist_btn.blockSignals(True)
        if exceptional_view:
            any_blocked = any(cat.is_blacklisted for cat in cats)
            self._bulk_blacklist_btn.setChecked(False)
            self._bulk_blacklist_btn.setEnabled(any_blocked)
            self._bulk_blacklist_btn.setText(_tr("bulk.clear_breeding_block"))
            self._bulk_blacklist_btn.setToolTip(_tr("bulk.clear_breeding_block.tooltip"))
        else:
            self._bulk_blacklist_btn.setChecked(all_blocked)
            self._bulk_blacklist_btn.setEnabled(True)
            self._set_bulk_toggle_label(self._bulk_blacklist_btn, _tr("bulk.breeding_block"), all_blocked)
            self._bulk_blacklist_btn.setToolTip("")
        self._bulk_blacklist_btn.blockSignals(False)
        self._bulk_must_breed_btn.setCheckable(True)
        self._bulk_must_breed_btn.blockSignals(True)
        if donation_view:
            any_must_breed = any(cat.must_breed for cat in cats)
            self._bulk_must_breed_btn.setChecked(False)
            self._bulk_must_breed_btn.setEnabled(any_must_breed)
            self._bulk_must_breed_btn.setText(_tr("bulk.clear_must_breed"))
            self._bulk_must_breed_btn.setToolTip(_tr("bulk.clear_must_breed.tooltip"))
        else:
            self._bulk_must_breed_btn.setChecked(all_must_breed)
            self._bulk_must_breed_btn.setEnabled(True)
            self._set_bulk_toggle_label(self._bulk_must_breed_btn, _tr("bulk.must_breed"), all_must_breed)
            self._bulk_must_breed_btn.setToolTip("")
        self._bulk_must_breed_btn.blockSignals(False)
        all_pinned = bool(cats) and all(cat.is_pinned for cat in cats)
        self._bulk_pin_btn.setCheckable(True)
        self._bulk_pin_btn.blockSignals(True)
        self._bulk_pin_btn.setChecked(all_pinned)
        self._bulk_pin_btn.setEnabled(True)
        self._set_bulk_toggle_label(self._bulk_pin_btn, _tr("bulk.pin", default="Pin"), all_pinned)
        self._bulk_pin_btn.setToolTip("")
        self._bulk_pin_btn.blockSignals(False)

    def _toggle_blacklist_filtered_cats(self):
        room_key = self._active_room_key()
        alive_view = room_key is None
        exceptional_view = room_key == "__exceptional__"
        if alive_view:
            cats = self._selected_cats()
            if not cats:
                self.statusBar().showMessage(_tr("bulk.status.select_toggle_breeding_block", default="Select cats first, then click Toggle Breeding Block"))
                return
            changed = 0
            for cat in cats:
                cat.is_blacklisted = not cat.is_blacklisted
                if cat.is_blacklisted:
                    cat.must_breed = False
                changed += 1
            self._emit_bulk_toggle_refresh()
            self.statusBar().showMessage(_tr("bulk.status.toggled_breeding_block", default="Toggled breeding block for {count} selected cats", count=changed))
            return
        target_state = False if exceptional_view else self._bulk_blacklist_btn.isChecked()
        changed = 0
        for cat in self._visible_filtered_cats():
            if cat.is_blacklisted == target_state and (not target_state or not cat.must_breed):
                continue
            cat.is_blacklisted = target_state
            if target_state:
                cat.must_breed = False
            changed += 1
        self._refresh_bulk_view_buttons()
        if changed == 0:
            self.statusBar().showMessage(_tr("bulk.status.no_breeding_block_change", default="No cats in view needed a breeding-block change"))
            return
        self._emit_bulk_toggle_refresh()
        if exceptional_view:
            self.statusBar().showMessage(_tr("bulk.status.cleared_breeding_block_exceptional", default="Cleared breeding block for {count} cats in the current exceptional view", count=changed))
        else:
            state_text = _tr("common.on", default="on") if target_state else _tr("common.off", default="off")
            self.statusBar().showMessage(_tr("bulk.status.turned_breeding_block", default="Turned breeding block {state} for {count} cats in the current view", state=state_text, count=changed))

    def _toggle_not_adventured_filtered_cats(self):
        cats = self._selected_cats()
        if not cats:
            self.statusBar().showMessage(_tr("bulk.status.select_toggle_not_adventured", default="Select cats first, then click Toggle Not Adventured"))
            return
        changed = 0
        for cat in cats:
            cat.not_adventured_override = not getattr(cat, "not_adventured_override", False)
            changed += 1
        if self._current_save:
            _save_not_adventured(self._current_save, self._cats)
        self._emit_bulk_toggle_refresh()
        self.statusBar().showMessage(_tr("bulk.status.toggled_not_adventured", default="Toggled not-adventured override for {count} selected cats", count=changed))

    def _toggle_must_breed_filtered_cats(self):
        room_key = self._active_room_key()
        alive_view = room_key is None
        donation_view = room_key == "__donation__"
        if alive_view:
            cats = self._selected_cats()
            if not cats:
                self.statusBar().showMessage(_tr("bulk.status.select_toggle_must_breed", default="Select cats first, then click Toggle Must Breed"))
                return
            changed = 0
            for cat in cats:
                cat.must_breed = not cat.must_breed
                if cat.must_breed:
                    cat.is_blacklisted = False
                changed += 1
            self._emit_bulk_toggle_refresh()
            self.statusBar().showMessage(_tr("bulk.status.toggled_must_breed", default="Toggled must breed for {count} selected cats", count=changed))
            return
        target_state = False if donation_view else self._bulk_must_breed_btn.isChecked()
        changed = 0
        for cat in self._visible_filtered_cats():
            if cat.must_breed == target_state and (not target_state or not cat.is_blacklisted):
                continue
            cat.must_breed = target_state
            if target_state:
                cat.is_blacklisted = False
            changed += 1
        self._refresh_bulk_view_buttons()
        if changed == 0:
            self.statusBar().showMessage(_tr("bulk.status.no_must_breed_change", default="No cats in view needed a must-breed change"))
            return
        self._emit_bulk_toggle_refresh()
        if donation_view:
            self.statusBar().showMessage(_tr("bulk.status.cleared_must_breed_donation", default="Cleared Must Breed for {count} cats in the current donation-candidates view", count=changed))
        else:
            state_text = _tr("common.on", default="on") if target_state else _tr("common.off", default="off")
            self.statusBar().showMessage(_tr("bulk.status.turned_must_breed", default="Turned must breed {state} for {count} cats in the current view", state=state_text, count=changed))

    def _toggle_pin_filtered_cats(self):
        room_key = self._active_room_key()
        alive_view = room_key is None
        fight_club_view = room_key == "__fight_club__"
        if alive_view or fight_club_view:
            cats = self._selected_cats()
            if not cats:
                self.statusBar().showMessage(_tr("bulk.status.select_toggle_pin", default="Select cats first, then click Toggle Pin"))
                return
            changed = 0
            for cat in cats:
                cat.is_pinned = not cat.is_pinned
                changed += 1
            self._emit_bulk_toggle_refresh()
            self.statusBar().showMessage(_tr("bulk.status.toggled_pin", default="Toggled pin for {count} selected cats", count=changed))
            return
        target_state = self._bulk_pin_btn.isChecked()
        changed = 0
        for cat in self._visible_filtered_cats():
            if cat.is_pinned == target_state:
                continue
            cat.is_pinned = target_state
            changed += 1
        self._refresh_bulk_view_buttons()
        if changed == 0:
            self.statusBar().showMessage(_tr("bulk.status.no_pin_change", default="No cats in view needed a pin change"))
            return
        self._emit_bulk_toggle_refresh()
        state_text = _tr("common.on", default="on") if target_state else _tr("common.off", default="off")
        self.statusBar().showMessage(_tr("bulk.status.turned_pin", default="Turned pin {state} for {count} cats in the current view", state=state_text, count=changed))

    def _emit_bulk_toggle_refresh(self):
        if self._source_model.rowCount() == 0:
            return
        top_left = self._source_model.index(0, COL_BL)
        bottom_right = self._source_model.index(max(0, self._source_model.rowCount() - 1), COL_PIN)
        self._source_model.dataChanged.emit(
            top_left,
            bottom_right,
            [Qt.DisplayRole, Qt.CheckStateRole, Qt.ToolTipRole],
        )
        self._proxy_model.invalidate()
        self._source_model.blacklistChanged.emit()
        self._update_count()
        self._refresh_bulk_view_buttons()

    def _blacklist_filtered_cats(self):
        changed = 0
        for row in range(self._proxy_model.rowCount()):
            proxy_idx = self._proxy_model.index(row, COL_BL)
            if not proxy_idx.isValid():
                continue
            src_idx = self._proxy_model.mapToSource(proxy_idx)
            if not src_idx.isValid():
                continue
            cat = self._source_model.cat_at(src_idx.row())
            if cat is None or cat.is_blacklisted:
                continue
            cat.is_blacklisted = True
            changed += 1
        if changed == 0:
            self.statusBar().showMessage(_tr("bulk.status.no_additional_blacklist", default="No additional cats in view were added to the breeding blacklist"))
            return

        top_left = self._source_model.index(0, COL_BL)
        bottom_right = self._source_model.index(max(0, self._source_model.rowCount() - 1), COL_BL)
        self._source_model.dataChanged.emit(
            top_left,
            bottom_right,
            [Qt.DisplayRole, Qt.CheckStateRole, Qt.ToolTipRole],
        )
        self._source_model.blacklistChanged.emit()
        self._update_count()
        self.statusBar().showMessage(_tr("bulk.status.excluded_donation", default="Excluded {count} cats in the current donation-candidates view from breeding", count=changed))

    def _clear_must_breed_filtered_cats(self):
        changed = 0
        for row in range(self._proxy_model.rowCount()):
            proxy_idx = self._proxy_model.index(row, COL_MB)
            if not proxy_idx.isValid():
                continue
            src_idx = self._proxy_model.mapToSource(proxy_idx)
            if not src_idx.isValid():
                continue
            cat = self._source_model.cat_at(src_idx.row())
            if cat is None or not cat.must_breed:
                continue
            cat.must_breed = False
            changed += 1
        if changed == 0:
            self.statusBar().showMessage("No cats in view had Must Breed set")
            return

        top_left = self._source_model.index(0, COL_MB)
        bottom_right = self._source_model.index(max(0, self._source_model.rowCount() - 1), COL_MB)
        self._source_model.dataChanged.emit(
            top_left,
            bottom_right,
            [Qt.DisplayRole, Qt.CheckStateRole, Qt.ToolTipRole],
        )
        self._source_model.blacklistChanged.emit()
        self._update_count()
        self.statusBar().showMessage(f"Cleared Must Breed for {changed} cats in the current donation-candidates view")

    def _update_header(self, room_key):
        if room_key == "__all__":
            self._header_lbl.setText(_tr("header.filter.all_cats"))
            self._mode_badge_lbl.setVisible(False)
        elif room_key is None:
            self._header_lbl.setText(_tr("header.filter.alive"))
            total_stats_mode = hasattr(self, "_source_model") and self._source_model is not None and self._source_model.show_total_stats()
            self._mode_badge_lbl.setText(_tr("header.badge.total_stats", default="TOTAL STATS"))
            self._mode_badge_lbl.setToolTip(
                _tr(
                    "header.badge.total_stats.tooltip",
                    default="Roster is showing total stats instead of base stats.",
                )
            )
            self._mode_badge_lbl.setVisible(total_stats_mode)
        elif room_key == "__exceptional__":
            self._header_lbl.setText(_tr("header.filter.exceptional"))
            self._mode_badge_lbl.setVisible(False)
        elif room_key == "__donation__":
            self._header_lbl.setText(_tr("header.filter.donation"))
            self._mode_badge_lbl.setVisible(False)
        elif room_key == "__gone__":
            self._header_lbl.setText(_tr("header.filter.gone"))
            self._mode_badge_lbl.setVisible(False)
        elif room_key == "__fight_club__":
            self._header_lbl.setText(_tr("header.filter.fight_club", default="Fight Club"))
            self._mode_badge_lbl.setText(_tr("header.badge.full_stats", default="FULL STATS"))
            self._mode_badge_lbl.setToolTip(
                _tr(
                    "header.badge.full_stats.tooltip",
                    default="Fight Club shows total stats and the adventure attributes for eligible cats.",
                )
            )
            self._mode_badge_lbl.setVisible(True)
        elif room_key == "__adventure__":
            self._header_lbl.setText(_tr("header.filter.adventure"))
            self._mode_badge_lbl.setVisible(False)
        else:
            self._header_lbl.setText(ROOM_DISPLAY.get(room_key, room_key))
            self._mode_badge_lbl.setVisible(False)

    def _current_room_key(self):
        if self._active_btn is None:
            return None
        for key, btn in self._room_btns.items():
            if btn is self._active_btn:
                return key
        return None

    def _update_count(self):
        visible = self._proxy_model.rowCount()
        total   = self._source_model.rowCount()
        room_key = self._current_room_key()
        if room_key in ("__exceptional__", "__donation__"):
            summary = _current_threshold_summary(self._cats)
            if room_key == "__exceptional__":
                self._count_lbl.setText(
                    _tr(
                        "header.count_exceptional",
                        visible=visible,
                        total=total,
                        threshold=summary["exceptional"],
                    )
                )
            else:
                self._count_lbl.setText(
                    _tr(
                        "header.count_donation",
                        visible=visible,
                        total=total,
                        threshold=summary["donation"],
                    )
                )
        elif room_key == "__fight_club__":
            self._count_lbl.setText(
                _tr(
                    "header.count_fight_club",
                    visible=visible,
                    total=total,
                    default="  {visible} / {total} adventure-ready cats",
                )
            )
        else:
            self._count_lbl.setText(_tr("header.count", visible=visible, total=total))

        placed = sum(1 for c in self._cats if c.status == "In House")
        adv    = sum(1 for c in self._cats if c.status == "Adventure")
        gone   = sum(1 for c in self._cats if c.status == "Gone")
        self._summary_lbl.setText(_tr("header.summary", placed=placed, adv=adv, gone=gone))

    def _on_pin_toggle(self, checked: bool):
        self._proxy_model.set_pinned_only(checked)
        self._update_count()

    def _on_blacklist_changed(self):
        if self._current_save:
            _save_blacklist(self._current_save, self._cats)
            _save_must_breed(self._current_save, self._cats)
            _save_pinned(self._current_save, self._cats)
            _save_tags(self._current_save, self._cats)
            _save_not_adventured(self._current_save, self._cats)
        self._refresh_bulk_view_buttons()
        self._bump_cats_generation()
        if self._safe_breeding_view is not None and self._safe_breeding_view.isVisible():
            self._set_view_cats_if_needed("safe_breeding", self._safe_breeding_view, self._cats)
        if self._breeding_partners_view is not None and self._breeding_partners_view.isVisible():
            self._set_view_cats_if_needed("breeding_partners", self._breeding_partners_view, self._cats)
        if self._room_optimizer_view is not None and self._room_optimizer_view.isVisible():
            self._set_view_cats_if_needed("room_optimizer", self._room_optimizer_view, self._cats)
        if self._perfect_planner_view is not None and self._perfect_planner_view.isVisible():
            self._set_view_cats_if_needed("perfect_planner", self._perfect_planner_view, self._cats)

    def _toggle_lineage(self, checked: bool):
        self._show_lineage = checked
        for col in (COL_GEN_DEPTH, COL_SRC):
            self._table.setColumnHidden(col, not checked)
        self._source_model.set_show_lineage(checked)
        self._detail.set_show_lineage(checked)
        self._on_selection()   # refresh detail panel with updated flag

    def _toggle_single_cat_pin(self, cat: Cat):
        if cat is None:
            return
        cat.is_pinned = not cat.is_pinned
        self._emit_bulk_toggle_refresh()
        self.statusBar().showMessage(_tr("bulk.status.toggled_pin", default="Toggled pin for 1 selected cat", count=1))

    def _toggle_single_cat_must_breed(self, cat: Cat):
        if cat is None:
            return
        cat.must_breed = not cat.must_breed
        if cat.must_breed:
            cat.is_blacklisted = False
        self._emit_bulk_toggle_refresh()
        self.statusBar().showMessage(_tr("bulk.status.toggled_must_breed", default="Toggled must breed for 1 selected cat", count=1))

    def _toggle_single_cat_blacklist(self, cat: Cat):
        if cat is None:
            return
        cat.is_blacklisted = not cat.is_blacklisted
        if cat.is_blacklisted:
            cat.must_breed = False
        self._emit_bulk_toggle_refresh()
        self.statusBar().showMessage(_tr("bulk.status.toggled_breeding_block", default="Toggled breeding block for 1 selected cat", count=1))
