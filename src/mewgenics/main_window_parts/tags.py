"""MainWindow mixin: Cat tags: tag menus, tagging the selection, tag filters, tag manager."""
from PySide6.QtWidgets import QMenu
from PySide6.QtCore import Qt
from PySide6.QtGui import QColor, QBrush, QPainter, QPixmap, QIcon
from mewgenics.constants import COL_TAGS
from mewgenics.utils.localization import _tr
from mewgenics.utils.tags import (
    _TAG_DEFS, _TAG_ICON_CACHE, _TAG_PIX_CACHE, _cat_tags, _make_tag_icon,
)
from mewgenics.utils.cat_persistence import _save_tags
from mewgenics.dialogs import TagManagerDialog


class TagsMixin:
    """Cat tags: tag menus, tagging the selection, tag filters, tag manager."""

    def _populate_tag_context_submenu(self, tag_menu: QMenu, cats: list):
        """Fill the RMB 'Tag' submenu with toggle actions for each defined tag."""
        tag_menu.setStyleSheet(
            "QMenu { background:#1a1a32; color:#ddd; border:1px solid #2a2a4a; padding:4px; }"
            "QMenu::item { padding:4px 16px; }"
            "QMenu::item:selected { background:#252545; }"
            "QMenu::separator { height:1px; background:#2a2a4a; margin:4px 8px; }"
        )
        if not _TAG_DEFS:
            empty = tag_menu.addAction(_tr("menu.context.tag_no_defs", default="No tags defined…"))
            empty.triggered.connect(self._open_tag_manager)
            return

        for td in _TAG_DEFS:
            tid = td["id"]
            label = td.get("name") or "\u25CF"
            all_have = all(tid in _cat_tags(c) for c in cats)
            icon = _make_tag_icon([tid], dot_size=12)
            action = tag_menu.addAction(icon, label)
            action.setCheckable(True)
            action.setChecked(all_have)
            action.triggered.connect(
                lambda checked, tag_id=tid: self._apply_tag_to_selection(tag_id, checked)
            )

        tag_menu.addSeparator()
        clear = tag_menu.addAction(_tr("menu.context.tag_clear", default="Clear tags"))
        clear.setEnabled(bool(cats))
        clear.triggered.connect(self._clear_tags_from_selection)
        tag_menu.addSeparator()
        manage = tag_menu.addAction(_tr("menu.context.tag_manage", default="Manage Tags\u2026"))
        manage.triggered.connect(self._open_tag_manager)

    def _show_tags_menu(self):
        """Show dropdown menu to apply/remove tags on selected cats."""
        selected_cats = self._get_selected_cats()
        menu = QMenu(self)
        menu.setStyleSheet(
            "QMenu { background:#1a1a32; color:#ddd; border:1px solid #2a2a4a; padding:4px; }"
            "QMenu::item { padding:4px 16px; }"
            "QMenu::item:selected { background:#252545; }"
            "QMenu::separator { height:1px; background:#2a2a4a; margin:4px 8px; }"
        )

        if not _TAG_DEFS:
            no_tags = menu.addAction("No tags defined — open Manage Tags")
            no_tags.triggered.connect(self._open_tag_manager)
        else:
            header = menu.addAction("Apply Tags")
            header.setEnabled(False)
            menu.addSeparator()

            if not selected_cats:
                hint = menu.addAction("Select cats first, then apply tags")
                hint.setEnabled(False)
                menu.addSeparator()

            for td in _TAG_DEFS:
                tid = td["id"]
                label = td["name"] if td["name"] else ""
                # Show check if ALL selected cats have this tag
                all_have = bool(selected_cats) and all(tid in _cat_tags(c) for c in selected_cats)
                action = menu.addAction(f"  \u25CF  {label}")
                action.setCheckable(True)
                action.setChecked(all_have)
                # Color the dot via rich icon
                pix = QPixmap(12, 12)
                pix.fill(Qt.transparent)
                p = QPainter(pix)
                p.setRenderHint(QPainter.Antialiasing)
                p.setBrush(QBrush(QColor(td["color"])))
                p.setPen(Qt.NoPen)
                p.drawEllipse(1, 1, 10, 10)
                p.end()
                action.setIcon(QIcon(pix))
                action.triggered.connect(
                    lambda checked, tag_id=tid: self._apply_tag_to_selection(tag_id, checked)
                )

            menu.addSeparator()
            clear_action = menu.addAction("Clear all tags from selection")
            clear_action.setEnabled(bool(selected_cats))
            clear_action.triggered.connect(self._clear_tags_from_selection)

            # ── Filter section ──
            menu.addSeparator()
            filter_label = menu.addAction("Show only:")
            filter_label.setEnabled(False)

            current_filter = self._proxy_model.tag_filter
            show_all = menu.addAction("All cats")
            show_all.setCheckable(True)
            show_all.setChecked(not current_filter)
            show_all.triggered.connect(self._clear_tag_filter)

            for td in _TAG_DEFS:
                tid = td["id"]
                label = td["name"] if td["name"] else "\u25CF"
                is_active = tid in current_filter
                pix = QPixmap(12, 12)
                pix.fill(Qt.transparent)
                p = QPainter(pix)
                p.setRenderHint(QPainter.Antialiasing)
                p.setBrush(QBrush(QColor(td["color"])))
                p.setPen(Qt.NoPen)
                p.drawEllipse(1, 1, 10, 10)
                p.end()
                check_mark = "\u2713 " if is_active else "  "
                fa = menu.addAction(QIcon(pix), f"{check_mark}{label}")
                fa.setCheckable(True)
                fa.setChecked(is_active)
                fa.triggered.connect(
                    lambda checked, tag_id=tid: self._toggle_tag_filter(tag_id, checked)
                )

        menu.addSeparator()
        manage = menu.addAction("Manage Tags\u2026")
        manage.triggered.connect(self._open_tag_manager)

        menu.exec(self._tags_btn.mapToGlobal(
            self._tags_btn.rect().bottomLeft()))

    def _get_selected_cats(self) -> list:
        """Get currently selected cats from the main table."""
        rows = set()
        for idx in self._table.selectionModel().selectedRows():
            src = self._proxy_model.mapToSource(idx)
            rows.add(src.row())
        return [c for r in rows if (c := self._source_model.cat_at(r)) is not None]

    def _apply_tag_to_selection(self, tag_id: str, add: bool):
        """Add or remove a tag from all selected cats."""
        cats = self._get_selected_cats()
        if not cats:
            return
        _TAG_ICON_CACHE.clear()
        _TAG_PIX_CACHE.clear()
        for c in cats:
            current = list(getattr(c, 'tags', None) or [])
            if add and tag_id not in current:
                current.append(tag_id)
            elif not add and tag_id in current:
                current.remove(tag_id)
            c.tags = current
        # Refresh the tag column for affected rows
        for row in range(self._source_model.rowCount()):
            cat = self._source_model.cat_at(row)
            if cat in cats:
                idx = self._source_model.index(row, COL_TAGS)
                self._source_model.dataChanged.emit(
                    idx,
                    idx,
                    [Qt.DisplayRole, Qt.DecorationRole, Qt.ToolTipRole, Qt.UserRole],
                )
        if self._current_save:
            _save_tags(self._current_save, self._cats)
        if self._detail and self._detail.current_cats:
            self._detail.refresh()

    def _clear_tags_from_selection(self):
        """Remove all tags from selected cats."""
        cats = self._get_selected_cats()
        if not cats:
            return
        _TAG_ICON_CACHE.clear()
        _TAG_PIX_CACHE.clear()
        for c in cats:
            c.tags = []
        for row in range(self._source_model.rowCount()):
            cat = self._source_model.cat_at(row)
            if cat in cats:
                idx = self._source_model.index(row, COL_TAGS)
                self._source_model.dataChanged.emit(
                    idx,
                    idx,
                    [Qt.DisplayRole, Qt.DecorationRole, Qt.ToolTipRole, Qt.UserRole],
                )
        if self._current_save:
            _save_tags(self._current_save, self._cats)
        if self._detail and self._detail.current_cats:
            self._detail.refresh()

    def _tag_filtered_cats(self) -> list:
        """Return cats filtered by the active tag filter, or all cats if no filter."""
        f = self._proxy_model.tag_filter
        if not f:
            return self._cats
        return [c for c in self._cats if set(_cat_tags(c)) & f]

    def _toggle_tag_filter(self, tag_id: str, checked: bool):
        """Toggle a single tag in the filter set."""
        f = set(self._proxy_model.tag_filter)
        if checked:
            f.add(tag_id)
        else:
            f.discard(tag_id)
        self._proxy_model.set_tag_filter(f)
        self._update_count()
        self._refresh_views_for_tag_filter()
        # Visual indicator on the Tags button when filtering
        if f:
            self._tags_btn.setStyleSheet(
                "QPushButton { background:#2a3a2a; color:#8c8; border:1px solid #4a6a4a;"
                " border-radius:4px; padding:3px 10px; font-size:11px; font-weight:bold; }"
                "QPushButton:hover { background:#3a5a3a; color:#afa; }"
                "QPushButton::menu-indicator { image:none; }")
        else:
            self._tags_btn.setStyleSheet(
                "QPushButton { background:#1a1a32; color:#aaa; border:1px solid #2a2a4a;"
                " border-radius:4px; padding:3px 10px; font-size:11px; font-weight:bold; }"
                "QPushButton:hover { background:#252545; color:#ddd; }"
                "QPushButton::menu-indicator { image:none; }")

    def _refresh_views_for_tag_filter(self):
        """Push tag-filtered cat list to secondary views."""
        self._bump_cats_generation()
        filtered = self._tag_filtered_cats()
        if self._room_optimizer_view is not None and self._room_optimizer_view.isVisible():
            self._room_optimizer_view.set_cats(filtered)
            self._view_generation["room_optimizer"] = self._cats_generation
        if self._safe_breeding_view is not None and self._safe_breeding_view.isVisible():
            self._safe_breeding_view.set_cats(filtered)
            self._view_generation["safe_breeding"] = self._cats_generation
        if self._breeding_partners_view is not None and self._breeding_partners_view.isVisible():
            self._breeding_partners_view.set_cats(filtered)
            self._view_generation["breeding_partners"] = self._cats_generation
        if self._perfect_planner_view is not None and self._perfect_planner_view.isVisible():
            self._perfect_planner_view.set_cats(filtered)
            self._view_generation["perfect_planner"] = self._cats_generation
        if self._breed_priority_view is not None and self._breed_priority_view.isVisible():
            self._breed_priority_view.set_cats(filtered)
            self._view_generation["breed_priority"] = self._cats_generation

    def _clear_tag_filter(self):
        """Remove all tag filters."""
        self._proxy_model.set_tag_filter(set())
        self._update_count()
        self._refresh_views_for_tag_filter()
        self._tags_btn.setStyleSheet(
            "QPushButton { background:#1a1a32; color:#aaa; border:1px solid #2a2a4a;"
            " border-radius:4px; padding:3px 10px; font-size:11px; font-weight:bold; }"
            "QPushButton:hover { background:#252545; color:#ddd; }"
            "QPushButton::menu-indicator { image:none; }")

    def _open_tag_manager(self):
        dlg = TagManagerDialog(self)
        dlg.exec()
        _TAG_ICON_CACHE.clear()
        _TAG_PIX_CACHE.clear()
        if hasattr(self, "_source_model") and self._source_model is not None and self._source_model.rowCount() > 0:
            top_left = self._source_model.index(0, COL_TAGS)
            bottom_right = self._source_model.index(max(0, self._source_model.rowCount() - 1), COL_TAGS)
            self._source_model.dataChanged.emit(
                top_left,
                bottom_right,
                [Qt.DisplayRole, Qt.DecorationRole, Qt.ToolTipRole, Qt.UserRole],
            )
        if self._cats:
            self._bump_cats_generation()
            if self._tree_view is not None and self._tree_view.isVisible():
                self._set_view_cats_if_needed("tree", self._tree_view, self._cats)
            if self._safe_breeding_view is not None and self._safe_breeding_view.isVisible():
                self._set_view_cats_if_needed("safe_breeding", self._safe_breeding_view, self._cats)
            if self._breeding_partners_view is not None and self._breeding_partners_view.isVisible():
                self._set_view_cats_if_needed("breeding_partners", self._breeding_partners_view, self._cats)
            if self._room_optimizer_view is not None and self._room_optimizer_view.isVisible():
                self._set_view_cats_if_needed("room_optimizer", self._room_optimizer_view, self._cats)
            if self._perfect_planner_view is not None and self._perfect_planner_view.isVisible():
                self._set_view_cats_if_needed("perfect_planner", self._perfect_planner_view, self._cats)
            if self._calibration_view is not None and self._calibration_view.isVisible():
                self._calibration_view.set_context(self._current_save, self._cats)
                self._view_generation["calibration"] = self._cats_generation
        # Repaint table without invalidating selection
        self._source_model.invalidate_cache()
        self._table.viewport().update()
        if self._detail and self._detail.current_cats:
            self._detail.refresh()
        if self._current_save:
            _save_tags(self._current_save, self._cats)
