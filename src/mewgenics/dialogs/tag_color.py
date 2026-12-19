"""TagColorDialog: colour picker used by the tag manager."""

from __future__ import annotations

from PySide6.QtWidgets import (
    QDialog, QVBoxLayout, QLabel, QLineEdit, QPushButton, QGridLayout, QSpinBox, QGroupBox,
    QDialogButtonBox,
)
from PySide6.QtCore import Qt
from PySide6.QtGui import QColor

from mewgenics.utils.config import _saved_tag_color_history
from mewgenics.utils.tags import TAG_PRESET_COLORS


class TagColorDialog(QDialog):
    """Pick a tag color using either hex or RGB inputs."""

    def __init__(self, parent=None, initial_color: str = "#4b4539", title: str = "Tag Color"):
        super().__init__(parent)
        self.setModal(True)
        self.setWindowTitle(title)
        self.setMinimumWidth(460)
        self.setStyleSheet(
            "QDialog { background:#1c1914; color:#efe8d9; }"
            "QLabel { color:#efe8d9; }"
            "QLineEdit { background:#16140f; color:#efe8d9; border:1px solid #2c2821;"
            " padding:4px 8px; border-radius:4px; }"
            "QSpinBox { background:#16140f; color:#efe8d9; border:1px solid #2c2821;"
            " padding:3px 6px; border-radius:4px; }"
            "QGroupBox { color:#efe8d9; border:1px solid #38332a; border-radius:6px;"
            " margin-top:10px; padding-top:10px; }"
            "QGroupBox::title { subcontrol-origin: margin; left:10px; padding:0 4px; }"
            "QDialogButtonBox QPushButton { background:#2c2821; color:#efe8d9; border:1px solid #6d3b23;"
            " border-radius:4px; padding:6px 12px; }"
            "QDialogButtonBox QPushButton:hover { background:#38332a; }"
        )

        root = QVBoxLayout(self)
        root.setContentsMargins(16, 16, 16, 16)
        root.setSpacing(12)

        intro = QLabel("Set a tag color using RGB or hex. The preview updates live, and your recent colors stay available below.")
        intro.setWordWrap(True)
        intro.setStyleSheet("color:#82a9c8;")
        root.addWidget(intro)

        self._color = QColor(initial_color)
        if not self._color.isValid():
            self._color = QColor("#4b4539")
        self._updating = False
        self._palette_buttons: list[tuple[QPushButton, str]] = []

        palette_group = QGroupBox("Palette")
        palette_layout = QVBoxLayout(palette_group)
        palette_layout.setContentsMargins(10, 12, 10, 10)
        palette_layout.setSpacing(10)

        recent_label = QLabel("Recent Colors")
        recent_label.setStyleSheet("color:#82a9c8; font-size:11px; font-weight:bold;")
        palette_layout.addWidget(recent_label)

        recent_colors = _saved_tag_color_history(limit=12)
        recent_grid = QGridLayout()
        recent_grid.setContentsMargins(0, 0, 0, 0)
        recent_grid.setHorizontalSpacing(6)
        recent_grid.setVerticalSpacing(6)
        if recent_colors:
            self._add_palette_swatches(recent_grid, recent_colors, columns=6)
            palette_layout.addLayout(recent_grid)
        else:
            recent_empty = QLabel("No saved colors yet. Confirm a color once and it will appear here.")
            recent_empty.setWordWrap(True)
            recent_empty.setStyleSheet("color:#82a9c8; font-style:italic;")
            palette_layout.addWidget(recent_empty)

        preset_label = QLabel("Preset Colors")
        preset_label.setStyleSheet("color:#82a9c8; font-size:11px; font-weight:bold;")
        palette_layout.addWidget(preset_label)

        preset_grid = QGridLayout()
        preset_grid.setContentsMargins(0, 0, 0, 0)
        preset_grid.setHorizontalSpacing(6)
        preset_grid.setVerticalSpacing(6)
        self._add_palette_swatches(preset_grid, TAG_PRESET_COLORS, columns=4)
        palette_layout.addLayout(preset_grid)
        root.addWidget(palette_group)

        preview_group = QGroupBox("Preview")
        preview_layout = QVBoxLayout(preview_group)
        preview_layout.setContentsMargins(10, 12, 10, 10)
        preview_layout.setSpacing(8)
        self._preview_label = QLabel()
        self._preview_label.setAlignment(Qt.AlignCenter)
        self._preview_label.setMinimumHeight(56)
        self._preview_label.setWordWrap(True)
        preview_layout.addWidget(self._preview_label)
        root.addWidget(preview_group)

        form_group = QGroupBox("Color Values")
        form_layout = QGridLayout(form_group)
        form_layout.setHorizontalSpacing(10)
        form_layout.setVerticalSpacing(8)

        self._hex_input = QLineEdit()
        self._hex_input.setPlaceholderText("#RRGGBB")
        self._hex_input.textEdited.connect(self._on_hex_edited)
        form_layout.addWidget(QLabel("Hex"), 0, 0)
        form_layout.addWidget(self._hex_input, 0, 1, 1, 3)

        self._red_spin = QSpinBox()
        self._green_spin = QSpinBox()
        self._blue_spin = QSpinBox()
        for spin in (self._red_spin, self._green_spin, self._blue_spin):
            spin.setRange(0, 255)
            spin.valueChanged.connect(self._on_rgb_changed)

        form_layout.addWidget(QLabel("R"), 1, 0)
        form_layout.addWidget(self._red_spin, 1, 1)
        form_layout.addWidget(QLabel("G"), 1, 2)
        form_layout.addWidget(self._green_spin, 1, 3)
        form_layout.addWidget(QLabel("B"), 2, 0)
        form_layout.addWidget(self._blue_spin, 2, 1)

        self._status_label = QLabel("")
        self._status_label.setWordWrap(True)
        self._status_label.setStyleSheet("color:#82a9c8;")
        form_layout.addWidget(self._status_label, 3, 0, 1, 4)

        root.addWidget(form_group)

        button_row = QDialogButtonBox(QDialogButtonBox.Ok | QDialogButtonBox.Cancel)
        button_row.accepted.connect(self.accept)
        button_row.rejected.connect(self.reject)
        root.addWidget(button_row)

        self._set_color(self._color)

    def _make_palette_button(self, color: str) -> QPushButton:
        btn = QPushButton()
        btn.setFixedSize(24, 24)
        btn.setCursor(Qt.PointingHandCursor)
        btn.setToolTip(color.upper())
        btn.setAccessibleName(color.upper())
        btn.setFocusPolicy(Qt.NoFocus)
        btn.clicked.connect(lambda checked=False, c=color: self._set_color(QColor(c)))
        self._palette_buttons.append((btn, color))
        return btn

    def _add_palette_swatches(self, layout: QGridLayout, colors: list[str], columns: int):
        for index, color in enumerate(colors):
            btn = self._make_palette_button(color)
            layout.addWidget(btn, index // columns, index % columns)

    def _update_palette_button_styles(self):
        current = self._color.name().lower()
        for btn, color in self._palette_buttons:
            swatch = QColor(color)
            if not swatch.isValid():
                continue
            selected = swatch.name().lower() == current
            border = "#efe8d9" if selected else "#38332a"
            width = "2px" if selected else "1px"
            btn.setStyleSheet(
                f"QPushButton {{ background:{swatch.name()}; border:{width} solid {border};"
                f" border-radius:5px; }}"
                f"QPushButton:hover {{ border-color:#efe8d9; }}"
            )

    @staticmethod
    def _hex_to_color(text: str) -> QColor | None:
        cleaned = str(text or "").strip()
        if not cleaned:
            return None
        if cleaned.lower().startswith("0x"):
            cleaned = cleaned[2:]
        if cleaned.startswith("#"):
            cleaned = cleaned[1:]
        if len(cleaned) == 3:
            cleaned = "".join(ch * 2 for ch in cleaned)
        if len(cleaned) != 6:
            return None
        try:
            int(cleaned, 16)
        except ValueError:
            return None
        color = QColor(f"#{cleaned}")
        return color if color.isValid() else None

    def _set_color(self, color: QColor):
        if not color.isValid():
            return
        self._color = QColor(color)
        self._updating = True
        try:
            self._hex_input.setText(self._color.name())
            self._red_spin.setValue(self._color.red())
            self._green_spin.setValue(self._color.green())
            self._blue_spin.setValue(self._color.blue())
        finally:
            self._updating = False
        self._refresh_preview(valid=True)
        self._update_palette_button_styles()

    def _refresh_preview(self, valid: bool):
        color_name = self._color.name()
        rgb_text = f"RGB {self._color.red()}, {self._color.green()}, {self._color.blue()}"
        fg = "#100e0b" if self._color.lightness() >= 140 else "#efe8d9"
        self._preview_label.setText(f"{color_name.upper()}\n{rgb_text}")
        self._preview_label.setStyleSheet(
            f"background:{color_name}; color:{fg}; border:1px solid #6d3b23; "
            "border-radius:6px; padding:12px; font-weight:bold;"
        )
        if valid:
            self._hex_input.setStyleSheet(
                "QLineEdit { background:#16140f; color:#efe8d9; border:1px solid #2c2821;"
                " padding:4px 8px; border-radius:4px; }"
            )
            self._status_label.setText("Enter values in either field to update the preview.")
            self._status_label.setStyleSheet("color:#82a9c8;")
        else:
            self._hex_input.setStyleSheet(
                "QLineEdit { background:#16140f; color:#efe8d9; border:1px solid #6e322b;"
                " padding:4px 8px; border-radius:4px; }"
            )
            self._status_label.setText(
                "Hex must be a 3- or 6-digit value such as #a54b40. The current color stays unchanged until you enter a valid value."
            )
            self._status_label.setStyleSheet("color:#eda59c;")

    def _on_hex_edited(self, text: str):
        if self._updating:
            return
        color = self._hex_to_color(text)
        if color is None:
            self._refresh_preview(valid=False)
            return
        self._set_color(color)

    def _on_rgb_changed(self, _value: int):
        if self._updating:
            return
        color = QColor(self._red_spin.value(), self._green_spin.value(), self._blue_spin.value())
        if color.isValid():
            self._set_color(color)

    def selected_color(self) -> QColor:
        return QColor(self._color)

    def selected_hex(self) -> str:
        return self._color.name()
