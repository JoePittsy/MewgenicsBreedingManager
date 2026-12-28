"""TagManagerDialog: create, rename, recolour and delete cat tags."""

from __future__ import annotations

import os
from pathlib import Path

from PySide6.QtWidgets import (
    QWidget, QDialog, QVBoxLayout, QHBoxLayout, QLabel, QLineEdit, QPushButton, QScrollArea,
    QFrame, QGridLayout, QFileDialog, QGroupBox,
)
from PySide6.QtCore import Qt, QSize
from PySide6.QtGui import QColor, QPixmap

from mewgenics import theme
from mewgenics.theme import set_role
from mewgenics.utils.config import _remember_tag_color_history
from mewgenics.utils.tags import (
    TAG_PRESET_COLORS, _TAG_DEFS, _save_tag_definitions, _next_tag_id, _import_tag_image,
    _tag_color,
)
from mewgenics.dialogs.tag_color import TagColorDialog


class TagManagerDialog(QDialog):
    """Dialog for creating, editing, and deleting tag definitions."""

    def __init__(self, parent=None):
        super().__init__(parent)
        self.setWindowTitle("Manage tags")
        self.setMinimumWidth(620)
        layout = QVBoxLayout(self)
        layout.setSpacing(12)

        intro = QLabel(
            "Create and edit your tag palette. Images are copied into the app's tag asset folder and shown as previews."
        )
        intro.setWordWrap(True)
        set_role(intro, "hint")
        layout.addWidget(intro)

        # Tag list area
        list_group = QGroupBox("Existing tags")
        list_layout = QVBoxLayout(list_group)
        list_layout.setContentsMargins(10, 12, 10, 10)
        list_layout.setSpacing(8)

        self._list_widget = QWidget()
        self._list_layout = QVBoxLayout(self._list_widget)
        self._list_layout.setContentsMargins(0, 0, 0, 0)
        self._list_layout.setSpacing(6)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setWidget(self._list_widget)
        scroll.setFrameShape(QFrame.NoFrame)
        scroll.setMaximumHeight(300)
        list_layout.addWidget(scroll)
        layout.addWidget(list_group)

        # Add new tag section
        add_group = QGroupBox("Create tag")
        add_layout = QVBoxLayout(add_group)
        add_layout.setContentsMargins(10, 12, 10, 10)
        add_layout.setSpacing(8)

        name_row = QHBoxLayout()
        name_row.setSpacing(8)

        self._name_input = QLineEdit()
        self._name_input.setPlaceholderText("New tag name...")
        self._name_input.setMaxLength(20)
        name_row.addWidget(self._name_input, 1)
        add_layout.addLayout(name_row)

        color_row = QHBoxLayout()
        color_row.setSpacing(6)
        self._selected_color = TAG_PRESET_COLORS[0]
        self._color_btns = []
        for color in TAG_PRESET_COLORS:
            btn = QPushButton()
            btn.setFixedSize(22, 22)
            btn.setToolTip(color.upper())
            btn.setStyleSheet(self._swatch_style(color, 11))
            btn.clicked.connect(lambda checked=False, c=color: self._select_color(c))
            self._color_btns.append((btn, color))
            color_row.addWidget(btn)

        self._custom_color_btn = QPushButton("Custom color")
        self._custom_color_btn.clicked.connect(self._pick_custom_color)
        color_row.addWidget(self._custom_color_btn)
        color_row.addStretch(1)
        add_layout.addLayout(color_row)

        image_row = QHBoxLayout()
        image_row.setSpacing(8)
        image_row.addWidget(QLabel("Image"))
        self._image_preview = QLabel("None")
        self._image_preview.setAlignment(Qt.AlignCenter)
        self._image_preview.setFixedSize(36, 36)
        set_role(self._image_preview, "thumb")
        image_row.addWidget(self._image_preview)
        self._image_path_label = QLabel("None")
        set_role(self._image_path_label, "hint")
        self._image_path_label.setWordWrap(False)
        image_row.addWidget(self._image_path_label, 1)
        self._pick_image_btn = QPushButton("Choose image…")
        self._pick_image_btn.clicked.connect(self._pick_new_tag_image)
        image_row.addWidget(self._pick_image_btn)
        self._clear_image_btn = QPushButton("Clear")
        self._clear_image_btn.clicked.connect(self._clear_new_tag_image)
        image_row.addWidget(self._clear_image_btn)
        add_layout.addLayout(image_row)

        self._selected_image_path = ""
        self._update_image_preview(self._image_preview, "")

        add_btn = QPushButton("Add tag")
        add_btn.setMinimumWidth(108)
        set_role(add_btn, "primary")
        add_btn.clicked.connect(self._add_tag)
        add_layout.addWidget(add_btn, alignment=Qt.AlignRight)

        layout.addWidget(add_group)
        self._update_color_selection()
        self._rebuild_list()

        # Close button
        close_btn = QPushButton("Close")
        close_btn.clicked.connect(self.accept)
        layout.addWidget(close_btn, alignment=Qt.AlignRight)

    @staticmethod
    def _swatch_style(color: str, radius: int, selected: bool = False) -> str:
        """Stylesheet for a round colour swatch button (the colour is the runtime value)."""
        border = theme.T0 if selected else "transparent"
        sheet = (
            f"QPushButton {{ background:{color}; border:2px solid {border};"
            f" border-radius:{radius}px; padding:0; }}"
        )
        if not selected:
            sheet += f"QPushButton:hover {{ border-color:{theme.T0}; }}"
        return sheet

    def _select_color(self, color: str):
        self._selected_color = color
        _remember_tag_color_history(color)
        self._selected_image_path = self._selected_image_path or ""
        self._update_color_selection()

    def _update_color_selection(self):
        for btn, color in self._color_btns:
            btn.setStyleSheet(self._swatch_style(color, 11, selected=color == self._selected_color))
        custom_color = QColor(self._selected_color)
        if self._selected_color not in TAG_PRESET_COLORS and custom_color.isValid():
            # A custom pick shows its colour on the button itself (runtime value).
            fg = theme.N0 if custom_color.lightness() >= 140 else theme.T0
            self._custom_color_btn.setStyleSheet(
                f"QPushButton {{ background:{custom_color.name()}; color:{fg}; border:2px solid {theme.T0};"
                " border-radius:5px; padding:5px 12px; font-weight:600; }"
            )
        else:
            self._custom_color_btn.setStyleSheet("")

    def _update_image_preview(self, label: QLabel, path: str, empty_text: str = "None"):
        label.setAlignment(Qt.AlignCenter)
        if label.property("role") != "thumb":
            set_role(label, "thumb")
        clean = str(path or "").strip()
        if clean:
            pix = QPixmap(clean)
            if not pix.isNull():
                _dpr = self.devicePixelRatioF()
                _ls = label.size()
                _target = QSize(int(_ls.width() * _dpr), int(_ls.height() * _dpr))
                pix = pix.scaled(
                    _target,
                    Qt.KeepAspectRatio,
                    Qt.SmoothTransformation,
                )
                pix.setDevicePixelRatio(_dpr)
                label.setPixmap(
                    pix
                )
                label.setText("")
                label.setToolTip(os.path.basename(clean))
                return
        label.setPixmap(QPixmap())
        label.setText(empty_text)
        label.setToolTip(empty_text)

    def _open_color_dialog(self, initial_color: str, title: str) -> str | None:
        dlg = TagColorDialog(self, initial_color=initial_color, title=title)
        if dlg.exec() != QDialog.Accepted:
            return None
        return dlg.selected_hex()

    def _pick_custom_color(self):
        color = self._open_color_dialog(self._selected_color, "Custom tag color")
        if not color:
            return
        self._selected_color = color
        _remember_tag_color_history(color)
        self._update_color_selection()

    def _pick_new_tag_image(self):
        path, _ = QFileDialog.getOpenFileName(
            self,
            "Choose tag image",
            str(Path.home()),
            "Images (*.png *.jpg *.jpeg *.bmp *.gif *.webp);;All Files (*.*)",
        )
        if path:
            copied = _import_tag_image(path)
            self._selected_image_path = copied or path
            self._update_image_preview(self._image_preview, self._selected_image_path)
            self._image_path_label.setText(os.path.basename(self._selected_image_path))
            self._image_path_label.setToolTip(os.path.basename(self._selected_image_path))
        else:
            self._selected_image_path = ""
            self._update_image_preview(self._image_preview, "")
            self._image_path_label.setText("None")
            self._image_path_label.setToolTip("None")

    def _clear_new_tag_image(self):
        self._selected_image_path = ""
        self._update_image_preview(self._image_preview, "")
        self._image_path_label.setText("None")
        self._image_path_label.setToolTip("None")

    def _add_tag(self):
        name = self._name_input.text().strip()
        _remember_tag_color_history(self._selected_color)
        tag_id = _next_tag_id()
        _TAG_DEFS.append({
            "id": tag_id,
            "name": name,
            "color": self._selected_color,
            "image_path": self._selected_image_path,
        })
        _save_tag_definitions()
        self._name_input.clear()
        self._clear_new_tag_image()
        self._rebuild_list()

    def _delete_tag(self, tag_id: str):
        _TAG_DEFS[:] = [td for td in _TAG_DEFS if td["id"] != tag_id]
        _save_tag_definitions()
        mw = self.parent()
        if hasattr(mw, '_cats'):
            for cat in mw._cats:
                current = list(getattr(cat, 'tags', None) or [])
                if tag_id in current:
                    current.remove(tag_id)
                    cat.tags = current
        self._rebuild_list()

    def _rename_tag(self, tag_id: str, new_name: str):
        for td in _TAG_DEFS:
            if td["id"] == tag_id:
                td["name"] = new_name.strip()
                break
        _save_tag_definitions()

    def _recolor_tag(self, tag_id: str, new_color: str):
        _remember_tag_color_history(new_color)
        for td in _TAG_DEFS:
            if td["id"] == tag_id:
                td["color"] = new_color
                break
        _save_tag_definitions()
        self._rebuild_list()

    def _set_tag_image(self, tag_id: str, image_path: str):
        for td in _TAG_DEFS:
            if td["id"] == tag_id:
                td["image_path"] = _import_tag_image(image_path, tag_id) if image_path else ""
                break
        _save_tag_definitions()
        self._rebuild_list()

    def _rebuild_list(self):
        while self._list_layout.count():
            item = self._list_layout.takeAt(0)
            if item.widget():
                item.widget().deleteLater()

        if not _TAG_DEFS:
            empty = QLabel("No tags defined yet")
            set_role(empty, "muted")
            empty.setContentsMargins(10, 10, 10, 10)
            empty.setAlignment(Qt.AlignCenter)
            self._list_layout.addWidget(empty)
        else:
            for td in _TAG_DEFS:
                row = QWidget()
                rl = QHBoxLayout(row)
                rl.setContentsMargins(4, 2, 4, 2)
                rl.setSpacing(8)

                swatch = QPushButton()
                swatch.setFixedSize(20, 20)
                swatch.setToolTip("Change colour")
                swatch.setStyleSheet(self._swatch_style(td["color"], 10))
                tag_id = td["id"]
                swatch.clicked.connect(lambda checked, tid=tag_id: self._show_color_picker(tid))
                rl.addWidget(swatch)

                preview = QLabel("None")
                preview.setAlignment(Qt.AlignCenter)
                preview.setFixedSize(32, 32)
                set_role(preview, "thumb")
                self._update_image_preview(preview, str(td.get("image_path", "") or ""), "None")
                preview.setToolTip(os.path.basename(str(td.get("image_path", "") or "")) or "No image")
                rl.addWidget(preview)

                name_edit = QLineEdit(td["name"])
                name_edit.setMaxLength(20)
                name_edit.setPlaceholderText("Tag name")
                set_role(name_edit, "inline")
                name_edit.editingFinished.connect(
                    lambda tid=tag_id, le=name_edit: self._rename_tag(tid, le.text())
                )
                rl.addWidget(name_edit, 1)

                image_label = QLabel(os.path.basename(str(td.get("image_path", "") or "")) or "No image")
                set_role(image_label, "hint")
                image_label.setFixedWidth(150)
                image_label.setToolTip(os.path.basename(str(td.get("image_path", "") or "")) or "No image")
                rl.addWidget(image_label)

                img_btn = QPushButton("Image…")
                set_role(img_btn, "ghost")
                img_btn.clicked.connect(lambda checked=False, tid=tag_id: self._show_image_picker(tid))
                rl.addWidget(img_btn)

                clear_img_btn = QPushButton("Clear")
                set_role(clear_img_btn, "ghost")
                clear_img_btn.clicked.connect(lambda checked=False, tid=tag_id: self._set_tag_image(tid, ""))
                rl.addWidget(clear_img_btn)

                del_btn = QPushButton("Delete")
                del_btn.setToolTip("Delete this tag")
                set_role(del_btn, "danger")
                del_btn.clicked.connect(lambda checked, tid=tag_id: self._delete_tag(tid))
                rl.addWidget(del_btn)

                self._list_layout.addWidget(row)

        self._list_layout.addStretch()

    def _show_color_picker(self, tag_id: str):
        popup = QDialog(self)
        popup.setWindowTitle("Pick color")
        popup.setFixedWidth(280)
        grid = QGridLayout(popup)
        grid.setSpacing(6)
        for i, color in enumerate(TAG_PRESET_COLORS):
            btn = QPushButton()
            btn.setFixedSize(30, 30)
            btn.setToolTip(color.upper())
            btn.setStyleSheet(self._swatch_style(color, 15))
            btn.clicked.connect(lambda checked=False, c=color: (self._recolor_tag(tag_id, c), popup.accept()))
            grid.addWidget(btn, i // 4, i % 4)

        custom = QPushButton("Custom color")
        custom.clicked.connect(lambda: self._pick_color_from_dialog(tag_id, popup))
        grid.addWidget(custom, len(TAG_PRESET_COLORS) // 4 + 1, 0, 1, 4)
        popup.exec()

    def _pick_color_from_dialog(self, tag_id: str, popup: QDialog):
        color = self._open_color_dialog(_tag_color(tag_id), "Edit tag color")
        if not color:
            return
        self._recolor_tag(tag_id, color)
        popup.accept()

    def _show_image_picker(self, tag_id: str):
        current = ""
        for td in _TAG_DEFS:
            if td["id"] == tag_id:
                current = str(td.get("image_path", "") or "")
                break
        path, _ = QFileDialog.getOpenFileName(
            self,
            "Choose tag image",
            str(Path(current).expanduser().parent) if current else str(Path.home()),
            "Images (*.png *.jpg *.jpeg *.bmp *.gif *.webp);;All Files (*.*)",
        )
        if path:
            self._set_tag_image(tag_id, path)
