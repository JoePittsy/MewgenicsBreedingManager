"""Font enforcement, widget tree styling, and UI helper widgets."""
import re
from typing import Optional

from PySide6.QtWidgets import (
    QWidget, QLabel, QFrame, QVBoxLayout, QPushButton,
    QTableWidget, QTableView, QHeaderView,
)
from PySide6.QtGui import QColor, QFont

from mewgenics import theme as _theme
from mewgenics.theme import set_role, app_stylesheet
from mewgenics.constants import _DETAIL_TEXT_STYLE


_ACCESSIBILITY_MIN_FONT_PX = 12
_ACCESSIBILITY_MIN_FONT_PT = 10.0
_FONT_SIZE_RE = re.compile(r"(font-size\s*:\s*)(\d+)(px)")


def _with_min_font_px(stylesheet: str, min_px: int = _ACCESSIBILITY_MIN_FONT_PX) -> str:
    """Clamp stylesheet font-size declarations to an accessible minimum."""
    if not stylesheet or "font-size" not in stylesheet:
        return stylesheet
    return _FONT_SIZE_RE.sub(
        lambda m: f"{m.group(1)}{max(min_px, int(m.group(2)))}{m.group(3)}",
        stylesheet,
    )


def _enforce_min_font_in_widget_tree(root: Optional[QWidget], min_px: int = _ACCESSIBILITY_MIN_FONT_PX):
    """Apply minimum stylesheet font size to a widget and all descendants."""
    if root is None:
        return
    from mewgenics.utils.table_state import _configure_table_view_behavior
    widgets = [root] + root.findChildren(QWidget)
    for widget in widgets:
        style = widget.styleSheet()
        if style and "font-size" in style:
            adjusted = _with_min_font_px(style, min_px=min_px)
            if adjusted != style:
                widget.setStyleSheet(adjusted)
        _configure_table_view_behavior(widget)


def _apply_font_offset_to_tree(root: Optional[QWidget], offset_px: int, scale: float = 1.0):
    """
    Walk the widget tree and rescale every hardcoded `font-size:Npx` in
    per-widget stylesheets: multiplied by the UI zoom ``scale``, then shifted
    by `offset_px`. Role-styled widgets are covered by the app stylesheet.
    """
    if root is None:
        return
    min_px = max(8, _ACCESSIBILITY_MIN_FONT_PX + offset_px)
    identity = offset_px == 0 and scale == 1.0
    for widget in [root] + root.findChildren(QWidget):
        style = widget.styleSheet()
        if not style or "font-size" not in style:
            continue
        orig = widget.property("_orig_ss")
        if orig is None:
            widget.setProperty("_orig_ss", style)
            orig = style
        new_style = _FONT_SIZE_RE.sub(
            lambda m, _off=offset_px, _min=min_px, _sc=scale: (
                f"{m.group(1)}{max(_min, round(int(m.group(2)) * _sc) + _off)}{m.group(3)}"
            ),
            orig,
        ) if not identity else orig
        if new_style != style:
            widget.setStyleSheet(new_style)


def _enable_manual_header_resize(header, columns: list[int]):
    """Keep current default widths but allow the user to drag-resize columns."""
    for col in columns:
        header.setSectionResizeMode(col, QHeaderView.Interactive)


# ── Widget factories ─────────────────────────────────────────────────────────

def _chip(text: str, tooltip: str = "") -> QLabel:
    lbl = QLabel(text)
    set_role(lbl, "chip")
    if tooltip:
        lbl.setToolTip(tooltip)
    return lbl


def _upgraded_chip(text: str, tooltip: str = "") -> QLabel:
    lbl = QLabel(text)
    set_role(lbl, "chip-good")
    if tooltip:
        lbl.setToolTip(tooltip)
    return lbl


def _defect_chip(text: str, tooltip: str = "") -> QLabel:
    lbl = QLabel(text)
    set_role(lbl, "chip-bad")
    if tooltip:
        lbl.setToolTip(tooltip)
    return lbl


def _sec(text: str) -> QLabel:
    # Sentence case, no tracking: section labels name a group, they are not
    # shouted eyebrows. Locale strings are often stored upper-case.
    if text.isupper():
        text = text[:1] + text[1:].lower()
    lbl = QLabel(text)
    set_role(lbl, "section")
    return lbl


def _vsep() -> QFrame:
    f = QFrame()
    f.setFrameShape(QFrame.VLine)
    return f


def _hsep() -> QFrame:
    f = QFrame(); f.setFrameShape(QFrame.HLine)
    f.setContentsMargins(0, 6, 0, 6)
    return f


def _sidebar_btn(label: str) -> QPushButton:
    btn = QPushButton(label)
    btn.setCheckable(True)
    set_role(btn, "nav")
    return btn


def _high_contrast_stylesheet(scale: float = 1.0, offset_px: int = 0) -> str:
    """The app stylesheet with a high-contrast overlay (accessibility preset).

    Same palette, pushed apart: the darkest shell ground, light text everywhere,
    strong borders on every control and a solid accent for selection.
    """
    t = _theme
    return app_stylesheet(scale, offset_px) + f"""
        QWidget {{ color: {t.T0}; }}
        QDialog, QMainWindow, QMenu {{ background: {t.N0}; }}
        QLabel, QCheckBox, QRadioButton {{ color: {t.T0}; }}
        QLabel[role="hint"], QLabel[role="muted"], QLabel[role="section"] {{ color: {t.T1}; }}
        QLineEdit, QPlainTextEdit, QTextEdit, QSpinBox, QDoubleSpinBox, QComboBox {{
            background: {t.N0}; color: {t.T0}; border: 1px solid {t.T2};
            selection-background-color: {t.ACCENT}; selection-color: {t.ACCENT_TEXT};
        }}
        QTableView, QTableWidget, QTreeView, QListView {{
            background: {t.N0}; color: {t.T0}; gridline-color: {t.T3};
            selection-background-color: {t.ACCENT}; selection-color: {t.ACCENT_TEXT};
        }}
        QHeaderView::section {{ background: {t.N1}; color: {t.T0}; border: 1px solid {t.T3}; }}
        QPushButton, QToolButton {{ background: {t.N1}; color: {t.T0}; border: 1px solid {t.T2}; }}
        QPushButton:hover, QToolButton:hover {{ background: {t.N3}; border-color: {t.T0}; }}
        QGroupBox {{ border: 1px solid {t.T2}; color: {t.T0}; }}
        QScrollBar:vertical, QScrollBar:horizontal {{ background: {t.N0}; }}
        QScrollBar::handle {{ background: {t.T3}; }}
        QMenu::item:selected {{ background: {t.ACCENT}; color: {t.ACCENT_TEXT}; }}
    """


def _detail_text_block(lines: list[str], style: str = _DETAIL_TEXT_STYLE) -> QWidget:
    box = QWidget()
    layout = QVBoxLayout(box)
    layout.setContentsMargins(0, 2, 0, 0)
    layout.setSpacing(4)
    for line in lines:
        lbl = QLabel(line)
        lbl.setWordWrap(True)
        lbl.setStyleSheet(style)
        layout.addWidget(lbl)
    return box


def _blend_qcolor(base: QColor, target: QColor, ratio: float) -> QColor:
    ratio = max(0.0, min(1.0, float(ratio)))
    return QColor(
        round(base.red() + (target.red() - base.red()) * ratio),
        round(base.green() + (target.green() - base.green()) * ratio),
        round(base.blue() + (target.blue() - base.blue()) * ratio),
    )
