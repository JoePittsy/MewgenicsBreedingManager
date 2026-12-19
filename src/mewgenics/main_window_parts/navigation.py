"""MainWindow mixin: Back/forward navigation history and jump-to-cat/pair helpers."""
from typing import Optional
from PySide6.QtCore import Qt, QEvent, QItemSelection, QItemSelectionModel
from save_parser import Cat
from mewgenics.main_window_parts.views import _SECONDARY_VIEWS, _VIEW_ATTR_BY_KEY


class NavigationMixin:
    """Back/forward navigation history and jump-to-cat/pair helpers."""

    # ---- Navigation history (mouse back / forward buttons) -------------

    def _current_view_kind(self) -> str:
        """Return which major view is currently visible."""
        checks = [(kind, getattr(self, attr, None)) for kind, attr, _btn in _SECONDARY_VIEWS]
        for kind, widget in checks:
            if widget is not None and widget.isVisible():
                return kind
        return "table"

    def _capture_nav_state(self) -> dict:
        """Snapshot the current view so it can be restored by a back click."""
        view = self._current_view_kind()
        state: dict = {"view": view}
        if view == "table":
            state["room_key"] = getattr(self._proxy_model, "_room", None)
            selected = []
            selection_model = self._table.selectionModel() if hasattr(self, "_table") else None
            if selection_model is not None:
                for idx in selection_model.selectedRows():
                    src_idx = self._proxy_model.mapToSource(idx)
                    if not src_idx.isValid():
                        continue
                    cat = self._source_model.cat_at(src_idx.row())
                    if cat is not None:
                        selected.append(cat.db_key)
            state["selected"] = selected
        return state

    def _push_nav_history(self) -> None:
        """Called BEFORE a navigation action. Snapshots current state onto the
        back stack (unless suppressed or it would duplicate the top) and
        clears the forward stack so new history supersedes the redo trail.
        """
        if self._nav_suppress:
            return
        # Bail out while the UI is still being constructed — the table,
        # proxy model, and sidebar buttons may not exist yet.
        if not hasattr(self, "_proxy_model") or not hasattr(self, "_table"):
            return
        state = self._capture_nav_state()
        if self._nav_back_stack and self._nav_back_stack[-1] == state:
            return
        self._nav_back_stack.append(state)
        # Cap unbounded growth from long sessions.
        if len(self._nav_back_stack) > 100:
            self._nav_back_stack.pop(0)
        self._nav_forward_stack.clear()

    def _apply_nav_state(self, state: dict) -> None:
        """Restore a snapshot produced by _capture_nav_state. Suppresses any
        further history pushes triggered by the restore calls themselves.
        """
        self._nav_suppress = True
        try:
            view = state.get("view", "table")
            if view == "table":
                room_key = state.get("room_key")
                btn = self._room_btns.get(room_key)
                if btn is not None:
                    self._filter(room_key, btn)
                else:
                    # Unknown room (e.g. a room that disappeared) — fall back
                    # to the Alive filter so the user still lands somewhere.
                    self._filter(None, self._btn_all)
                selected = state.get("selected") or []
                if selected:
                    self._select_cats_by_db_keys(selected)
            elif view in _VIEW_ATTR_BY_KEY:
                self._show_secondary_view(view)
        finally:
            self._nav_suppress = False

    def _navigate_back(self) -> None:
        if not self._nav_back_stack:
            return
        current = self._capture_nav_state()
        target = self._nav_back_stack.pop()
        self._nav_forward_stack.append(current)
        self._apply_nav_state(target)

    def _navigate_forward(self) -> None:
        if not self._nav_forward_stack:
            return
        current = self._capture_nav_state()
        target = self._nav_forward_stack.pop()
        self._nav_back_stack.append(current)
        self._apply_nav_state(target)

    def eventFilter(self, obj, event):
        # Mouse XButton1 (back) / XButton2 (forward) come through here via
        # a filter on this window's QWindow (see showEvent). We swallow them
        # so no child widget tries to interpret them.
        if event.type() == QEvent.MouseButtonPress:
            btn = event.button()
            if btn == Qt.BackButton:
                self._navigate_back()
                return True
            if btn == Qt.ForwardButton:
                self._navigate_forward()
                return True
        return super().eventFilter(obj, event)

    def _navigate_to_cat(self, db_key: int):
        """Switch to Alive Cats view and select the given cat by db_key."""
        self._push_nav_history()
        self._nav_suppress = True
        try:
            self._filter(None, self._btn_all)
            if self._select_cats_by_db_keys([db_key]):
                return
            # Not found in Alive filter — try All Cats
            self._filter("__all__", self._btn_everyone)
            self._select_cats_by_db_keys([db_key])
        finally:
            self._nav_suppress = False

    def _navigate_to_cats(self, db_keys: list[int]):
        """Switch to Alive Cats and select all the given cats."""
        if not db_keys:
            return
        self._push_nav_history()
        self._nav_suppress = True
        try:
            self._clear_pair_navigation_filters()
            self._filter(None, self._btn_all)
            if self._select_cats_by_db_keys(list(db_keys)) < len(db_keys):
                self._clear_pair_navigation_filters()
                self._filter("__all__", self._btn_everyone)
                self._select_cats_by_db_keys(list(db_keys))
        finally:
            self._nav_suppress = False

    def _find_visible_cat_row(self, db_key: int) -> Optional[int]:
        for row in range(self._proxy_model.rowCount()):
            src_idx = self._proxy_model.mapToSource(self._proxy_model.index(row, 0))
            cat = self._source_model.cat_at(src_idx.row())
            if cat is not None and cat.db_key == db_key:
                return row
        return None

    def _select_cats_by_db_keys(self, db_keys: list[int]) -> int:
        selection_model = self._table.selectionModel()
        if selection_model is None:
            return 0

        indexes = []
        for db_key in db_keys:
            row = self._find_visible_cat_row(db_key)
            if row is None:
                continue
            indexes.append(self._proxy_model.index(row, 0))

        if not indexes:
            return 0

        selection_model.blockSignals(True)
        try:
            selection = QItemSelection()
            for idx in indexes:
                selection.select(idx, idx)
            selection_model.select(
                selection,
                QItemSelectionModel.ClearAndSelect | QItemSelectionModel.Rows,
            )
            self._table.scrollTo(indexes[0])
            selection_model.setCurrentIndex(indexes[0], QItemSelectionModel.NoUpdate)
        finally:
            selection_model.blockSignals(False)

        self._on_selection()
        return len(selection_model.selectedRows())

    def _cats_by_db_keys(self, db_keys: list[int]) -> list[Cat]:
        lookup = getattr(self, "_cat_lookup", None) or {cat.db_key: cat for cat in self._cats}
        cats: list[Cat] = []
        seen: set[int] = set()
        for db_key in db_keys:
            if db_key in seen:
                continue
            seen.add(db_key)
            cat = lookup.get(db_key)
            if cat is not None:
                cats.append(cat)
        return cats

    def _navigate_to_cat_pair(self, db_key_a: int, db_key_b: int):
        """Switch to Alive Cats view and select both cats in the pair."""
        self._push_nav_history()
        self._pair_detail_override = True
        self._nav_suppress = True
        try:
            self._clear_pair_navigation_filters()
            self._filter(None, self._btn_all)
            pair_cats = self._cats_by_db_keys([db_key_a, db_key_b])
            if self._select_cats_by_db_keys([db_key_a, db_key_b]) < 2:
                # Fall back to All Cats if one of the cats is hidden by the Alive filter.
                self._clear_pair_navigation_filters()
                self._filter("__all__", self._btn_everyone)
                self._select_cats_by_db_keys([db_key_a, db_key_b])
            if len(pair_cats) == 2:
                self._source_model.set_focus_cat(None)
                self._detail.show_cats(pair_cats)
        finally:
            self._pair_detail_override = False
            self._nav_suppress = False

    def _clear_pair_navigation_filters(self):
        """Clear filters that can hide one cat from a pair jump."""
        if hasattr(self, "_search") and self._search.text():
            self._search.clear()
            self._proxy_model.set_name_filter("")

        if getattr(self._proxy_model, "tag_filter", set()):
            self._clear_tag_filter()

        if hasattr(self, "_pin_toggle") and self._pin_toggle.isChecked():
            self._pin_toggle.blockSignals(True)
            try:
                self._pin_toggle.setChecked(False)
            finally:
                self._pin_toggle.blockSignals(False)
            self._proxy_model.set_pinned_only(False)
            self._update_count()

    def _navigate_to_cat_by_name(self, cat_name_formatted: str):
        """Navigate to a cat by its formatted name (e.g. 'Fluffy (Female)')."""
        cat_name = cat_name_formatted.split(" (")[0] if " (" in cat_name_formatted else cat_name_formatted
        cat_name = cat_name.replace(" \u2665", "")
        for cat in self._cats:
            if cat.name == cat_name:
                self._navigate_to_cat(cat.db_key)
                return
