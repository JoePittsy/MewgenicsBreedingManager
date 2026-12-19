"""Design tokens and the app-wide stylesheet.

One place for the look of the app. The world is a breeder's studbook read at
night: warm ink-dark surfaces, bone-coloured text, a single terracotta accent
for actions and selection, and quiet state colours. The signature move is the
**7 seal**: a stat at the game's cap of 7 is set in gold on a faint gold
ground, while every other stat value stays in the ink-and-bone ramp, so the
only thing that glows on a full roster is what the player is breeding for.

Widgets opt into styles with ``set_role(widget, "hint")`` (a ``role``
dynamic property matched by the global stylesheet) instead of carrying their
own ``setStyleSheet`` strings.
"""

from __future__ import annotations

import os

from PySide6.QtGui import QColor, QFont, QFontDatabase, QPalette

# ── Palette ──────────────────────────────────────────────────────────────────
# Neutrals: warm (hue ~35°), low chroma. n* are grounds, t* are text.
N0 = "#100e0b"   # shell: sidebar, menu bar, status bar
N1 = "#16140f"   # app ground
N2 = "#1c1914"   # content surface: tables, panels
N3 = "#24201a"   # raised: headers, inputs, buttons
N4 = "#2c2821"   # hover / alternate
N5 = "#38332a"   # borders, dividers
N6 = "#4b4539"   # strong border, disabled fill

T0 = "#efe8d9"   # primary text (bone)
T1 = "#cfc6b4"   # body text in dense tables
T2 = "#a0968a"   # secondary text
T3 = "#756d61"   # muted / disabled text

ACCENT = "#d9784b"        # terracotta: primary actions, selection, current nav
ACCENT_HOVER = "#e58b60"
ACCENT_TEXT = "#1a0f09"   # text on a solid accent fill
ACCENT_SOFT = "#3d2519"   # selected row / checked toggle ground
ACCENT_LINE = "#7a4127"

GOOD = "#93b86f"      # sage
GOOD_SOFT = "#243020"
WARN = "#dcab48"      # ochre
WARN_SOFT = "#3a2f17"
BAD = "#d9695d"       # brick
BAD_SOFT = "#3b1f1b"
INFO = "#82a9c8"      # steel
INFO_SOFT = "#1d2a35"

SEAL = "#ecc35c"      # the 7 seal
SEAL_SOFT = "#3a2f14"
SEAL_LINE = "#8a6a22"

# Ordered stat ramp for values 1..6 (7 is the seal). Low values lean warm red,
# 4 sits on neutral body text, 5-6 lean sage, all at text weight, not fills.
_STAT_TEXT = {1: "#d77a6e", 2: "#c98d68", 3: "#b8a07a", 4: T1, 5: "#b7c49a", 6: "#a9c985"}

# ── Type ─────────────────────────────────────────────────────────────────────
FONT_FAMILY = "IBM Plex Sans"
FONT_FALLBACK = "Segoe UI"
SIZE_XS = 11    # table headers, captions
SIZE_SM = 12    # dense table cells, chips, secondary labels
SIZE_MD = 13    # default UI text
SIZE_LG = 15    # panel titles
SIZE_XL = 18    # view titles

_FONT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets", "fonts")
_fonts_loaded = False


def load_fonts() -> str:
    """Register the bundled UI font; returns the family to use."""
    global _fonts_loaded
    if not _fonts_loaded:
        _fonts_loaded = True
        if os.path.isdir(_FONT_DIR):
            for name in sorted(os.listdir(_FONT_DIR)):
                if name.lower().endswith((".ttf", ".otf")):
                    QFontDatabase.addApplicationFont(os.path.join(_FONT_DIR, name))
    return FONT_FAMILY if FONT_FAMILY in QFontDatabase.families() else FONT_FALLBACK


def qcolor(hex_value: str, alpha: int | None = None) -> QColor:
    c = QColor(hex_value)
    if alpha is not None:
        c.setAlpha(alpha)
    return c


# ── Stat colours (signature) ─────────────────────────────────────────────────

def stat_text_color(value) -> QColor:
    """Foreground for a stat value: the ink ramp, gold at 7 and above."""
    try:
        v = int(value)
    except (TypeError, ValueError):
        return QColor(T2)
    if v >= 7:
        return QColor(SEAL)
    return QColor(_STAT_TEXT.get(max(1, v), T1))


def stat_background(value) -> QColor | None:
    """Ground for a stat cell: only a sealed 7+ gets one."""
    try:
        v = int(value)
    except (TypeError, ValueError):
        return None
    return QColor(SEAL_SOFT) if v >= 7 else None


# ── Roles ────────────────────────────────────────────────────────────────────

def set_role(widget, role: str):
    """Tag a widget for the global stylesheet (``[role="..."]`` selectors)."""
    widget.setProperty("role", role)
    style = widget.style()
    if style is not None:
        style.unpolish(widget)
        style.polish(widget)
    return widget


# ── Palette + stylesheet ─────────────────────────────────────────────────────

def palette() -> QPalette:
    pal = QPalette()
    for role, value in (
        (QPalette.Window, N1), (QPalette.WindowText, T0),
        (QPalette.Base, N2), (QPalette.AlternateBase, N3),
        (QPalette.Text, T1), (QPalette.Button, N3), (QPalette.ButtonText, T0),
        (QPalette.BrightText, T0), (QPalette.PlaceholderText, T3),
        (QPalette.Highlight, ACCENT_SOFT), (QPalette.HighlightedText, T0),
        (QPalette.ToolTipBase, N3), (QPalette.ToolTipText, T0),
        (QPalette.Link, ACCENT), (QPalette.LinkVisited, ACCENT_HOVER),
        (QPalette.Mid, N5), (QPalette.Dark, N0), (QPalette.Shadow, "#000000"),
        (QPalette.Light, N4), (QPalette.Midlight, N4),
    ):
        pal.setColor(role, QColor(value))
    for role in (QPalette.WindowText, QPalette.Text, QPalette.ButtonText):
        pal.setColor(QPalette.Disabled, role, QColor(T3))
    return pal


def scaled_px(size: int, scale: float = 1.0, offset_px: int = 0, minimum: int = 9) -> int:
    """A type size after UI zoom (``scale``) and the user's font offset."""
    if scale == 1.0 and offset_px == 0:
        return size
    return max(minimum, round(size * scale) + int(offset_px))


def doc_css() -> str:
    """Default CSS for rich-text documents (QTextBrowser guides, help pages)."""
    return (
        f"body {{ color: {T1}; }}"
        f"h1, h2, h3 {{ color: {T0}; font-weight: 600; }}"
        "h2 { margin-top: 4px; margin-bottom: 8px; }"
        "h3 { margin-top: 10px; margin-bottom: 4px; }"
        "li { margin-bottom: 4px; }"
        "p { margin-top: 4px; margin-bottom: 8px; }"
        f"a {{ color: {ACCENT}; }}"
        f"b, strong {{ color: {T0}; }}"
        f".muted {{ color: {T2}; }}"
        "table { border-collapse: collapse; }"
        f"th, td {{ border: 1px solid {N5}; padding: 4px 8px; vertical-align: top; }}"
        f"th {{ background: {N3}; color: {T2}; text-align: left; font-weight: 600; }}"
        f"td {{ color: {T1}; }}"
    )


def app_stylesheet(scale: float = 1.0, offset_px: int = 0) -> str:
    """The global stylesheet. ``scale``/``offset_px`` apply UI zoom and the font offset."""
    XS, SM, MD, LG, XL = (scaled_px(s, scale, offset_px) for s in (SIZE_XS, SIZE_SM, SIZE_MD, SIZE_LG, SIZE_XL))
    return f"""
* {{ outline: 0; }}
QWidget {{ color: {T0}; font-size: {MD}px; selection-background-color: {ACCENT_SOFT}; selection-color: {T0}; }}
QMainWindow, QDialog {{ background: {N1}; }}
QToolTip {{ background: {N3}; color: {T0}; border: 1px solid {N5}; padding: 6px 8px; border-radius: 4px; }}

/* Menus */
QMenuBar {{ background: {N0}; color: {T1}; border-bottom: 1px solid {N3}; padding: 2px 4px; }}
QMenuBar::item {{ background: transparent; padding: 4px 10px; border-radius: 4px; }}
QMenuBar::item:selected {{ background: {N3}; color: {T0}; }}
QMenu {{ background: {N2}; color: {T0}; border: 1px solid {N5}; padding: 4px; }}
QMenu::item {{ padding: 5px 22px 5px 12px; border-radius: 4px; }}
QMenu::item:selected {{ background: {ACCENT_SOFT}; }}
QMenu::item:disabled {{ color: {T3}; }}
QMenu::separator {{ height: 1px; background: {N4}; margin: 4px 6px; }}
QStatusBar {{ background: {N0}; color: {T2}; border-top: 1px solid {N3}; font-size: {SM}px; }}
QStatusBar QLabel {{ color: {T2}; }}

/* Buttons: one shape everywhere; role picks the weight */
QPushButton, QToolButton {{
    background: {N3}; color: {T0}; border: 1px solid {N5}; border-radius: 5px;
    padding: 5px 12px; font-size: {MD}px;
}}
QPushButton:hover, QToolButton:hover {{ background: {N4}; border-color: {N6}; }}
QPushButton:pressed, QToolButton:pressed {{ background: {N2}; }}
QPushButton:checked, QToolButton:checked {{ background: {ACCENT_SOFT}; border-color: {ACCENT_LINE}; color: {T0}; }}
QPushButton:disabled, QToolButton:disabled {{ color: {T3}; background: {N2}; border-color: {N4}; }}
QPushButton:focus, QToolButton:focus {{ border-color: {ACCENT_LINE}; }}
QPushButton[role="primary"] {{ background: {ACCENT}; color: {ACCENT_TEXT}; border-color: {ACCENT}; font-weight: 600; }}
QPushButton[role="primary"]:hover {{ background: {ACCENT_HOVER}; border-color: {ACCENT_HOVER}; }}
QPushButton[role="primary"]:disabled {{ background: {N4}; color: {T3}; border-color: {N4}; }}
QPushButton[role="danger"] {{ color: {BAD}; border-color: #5a2c27; }}
QPushButton[role="danger"]:hover {{ background: {BAD_SOFT}; }}
QPushButton[role="ghost"], QToolButton[role="ghost"] {{ background: transparent; border-color: transparent; color: {T1}; }}
QPushButton[role="ghost"]:hover, QToolButton[role="ghost"]:hover {{ background: {N4}; color: {T0}; }}
QPushButton[role="ghost"]:checked {{ background: {ACCENT_SOFT}; color: {T0}; }}
QPushButton[role="active"] {{ background: {ACCENT_SOFT}; border-color: {ACCENT_LINE}; color: {T0}; }}
QPushButton::menu-indicator {{ width: 0; }}
QPushButton[role="compact"], QToolButton[role="compact"] {{ padding: 1px 8px; font-size: {SM}px; border-radius: 4px; }}
QAbstractItemView QComboBox {{ padding: 0 4px; border-color: transparent; background: transparent; }}

/* Sidebar navigation */
QWidget[role="sidebar"] {{ background: {N0}; }}
QPushButton[role="nav"] {{
    background: transparent; color: {T1}; border: 1px solid transparent; border-radius: 5px;
    text-align: left; padding: 5px 10px; font-size: {MD}px;
}}
QPushButton[role="nav"]:hover {{ background: {N3}; color: {T0}; }}
QPushButton[role="nav"]:checked {{ background: {ACCENT_SOFT}; color: {T0}; border-color: {ACCENT_LINE}; font-weight: 600; }}

/* Inputs */
QLineEdit, QSpinBox, QDoubleSpinBox, QComboBox, QPlainTextEdit, QTextEdit {{
    background: {N2}; color: {T0}; border: 1px solid {N5}; border-radius: 5px; padding: 4px 8px;
    selection-background-color: {ACCENT_SOFT};
}}
QLineEdit:hover, QSpinBox:hover, QDoubleSpinBox:hover, QComboBox:hover {{ border-color: {N6}; }}
QLineEdit:focus, QSpinBox:focus, QDoubleSpinBox:focus, QComboBox:focus, QPlainTextEdit:focus, QTextEdit:focus {{ border-color: {ACCENT}; }}
QLineEdit:disabled, QSpinBox:disabled, QDoubleSpinBox:disabled, QComboBox:disabled {{ color: {T3}; background: {N1}; }}
QSpinBox::up-button, QSpinBox::down-button, QDoubleSpinBox::up-button, QDoubleSpinBox::down-button {{ width: 16px; border: none; background: transparent; }}
QSpinBox::up-button:hover, QSpinBox::down-button:hover, QDoubleSpinBox::up-button:hover, QDoubleSpinBox::down-button:hover {{ background: {N4}; }}
QComboBox::drop-down {{ border: none; width: 20px; }}
QComboBox QAbstractItemView {{ background: {N2}; border: 1px solid {N5}; selection-background-color: {ACCENT_SOFT}; padding: 2px; }}
QCheckBox, QRadioButton {{ color: {T1}; spacing: 7px; }}
QCheckBox:hover, QRadioButton:hover {{ color: {T0}; }}
QCheckBox:disabled, QRadioButton:disabled {{ color: {T3}; }}
QCheckBox::indicator, QRadioButton::indicator {{ width: 14px; height: 14px; border: 1px solid {N6}; background: {N2}; }}
QCheckBox::indicator {{ border-radius: 3px; }}
QRadioButton::indicator {{ border-radius: 8px; }}
QCheckBox::indicator:hover, QRadioButton::indicator:hover {{ border-color: {T3}; }}
QCheckBox::indicator:checked, QRadioButton::indicator:checked {{ background: {ACCENT}; border-color: {ACCENT}; }}
QSlider::groove:horizontal {{ height: 4px; background: {N4}; border-radius: 2px; }}
QSlider::handle:horizontal {{ background: {T1}; width: 12px; margin: -5px 0; border-radius: 6px; }}
QSlider::sub-page:horizontal {{ background: {ACCENT}; border-radius: 2px; }}
QProgressBar {{ background: {N3}; border: none; border-radius: 3px; height: 6px; text-align: center; color: {T2}; }}
QProgressBar::chunk {{ background: {ACCENT}; border-radius: 3px; }}

/* Tables */
QTableView, QTableWidget, QTreeView, QTreeWidget, QListView, QListWidget {{
    background: {N2}; alternate-background-color: {N3}; color: {T1};
    border: 1px solid {N4}; gridline-color: {N3}; font-size: {SM}px;
    selection-background-color: {ACCENT_SOFT}; selection-color: {T0};
}}
QTableView::item, QTableWidget::item {{ padding: 0 4px; }}
QTableView::item:selected, QTableWidget::item:selected, QTreeView::item:selected, QListView::item:selected {{ background: {ACCENT_SOFT}; color: {T0}; }}
QTableView::item:hover, QTreeView::item:hover, QListView::item:hover {{ background: {N4}; }}
QHeaderView {{ background: {N3}; border: none; }}
QHeaderView::section {{
    background: {N3}; color: {T2}; border: none; border-right: 1px solid {N2}; border-bottom: 1px solid {N5};
    padding: 5px 6px; font-size: {XS}px; font-weight: 600;
}}
QHeaderView::section:hover {{ color: {T0}; background: {N4}; }}
QHeaderView::section:checked {{ color: {T0}; }}
QTableCornerButton::section {{ background: {N3}; border: none; border-bottom: 1px solid {N5}; }}

/* Tabs */
QTabWidget::pane {{ border: 1px solid {N4}; border-radius: 0 5px 5px 5px; background: {N2}; top: -1px; }}
QTabBar::tab {{ background: transparent; color: {T2}; padding: 6px 14px; border: 1px solid transparent; border-bottom: none; margin-right: 2px; }}
QTabBar::tab:hover {{ color: {T0}; }}
QTabBar::tab:selected {{ background: {N2}; color: {T0}; border-color: {N4}; border-top: 2px solid {ACCENT}; font-weight: 600; }}

/* Scrollbars: thin, palette-coloured */
QScrollBar:vertical {{ background: transparent; width: 10px; margin: 0; }}
QScrollBar:horizontal {{ background: transparent; height: 10px; margin: 0; }}
QScrollBar::handle {{ background: {N5}; border-radius: 4px; margin: 2px; }}
QScrollBar::handle:hover {{ background: {N6}; }}
QScrollBar::handle:vertical {{ min-height: 28px; }}
QScrollBar::handle:horizontal {{ min-width: 28px; }}
QScrollBar::add-line, QScrollBar::sub-line {{ width: 0; height: 0; }}
QScrollBar::add-page, QScrollBar::sub-page {{ background: transparent; }}
QScrollArea {{ border: none; background: transparent; }}
QScrollArea > QWidget > QWidget {{ background: transparent; }}
QSplitter::handle {{ background: {N1}; }}
QSplitter::handle:hover {{ background: {N5}; }}
QGroupBox {{ border: 1px solid {N4}; border-radius: 6px; margin-top: 14px; padding: 10px 8px 8px 8px; }}
QGroupBox::title {{ subcontrol-origin: margin; left: 10px; padding: 0 4px; color: {T2}; font-weight: 600; }}
QFrame[frameShape="4"], QFrame[frameShape="5"] {{ color: {N4}; }}

/* Text roles */
QLabel {{ background: transparent; }}
QLabel[role="title"] {{ color: {T0}; font-size: {XL}px; font-weight: 600; }}
QLabel[role="heading"] {{ color: {T0}; font-size: {LG}px; font-weight: 600; }}
QLabel[role="section"] {{ color: {T2}; font-size: {SM}px; font-weight: 600; }}
QLabel[role="body"] {{ color: {T1}; }}
QLabel[role="strong"] {{ color: {T0}; font-weight: 600; }}
QLabel[role="hint"] {{ color: {T2}; font-size: {SM}px; }}
QLabel[role="muted"] {{ color: {T3}; font-size: {SM}px; }}
QLabel[role="good"] {{ color: {GOOD}; }}
QLabel[role="warn"] {{ color: {WARN}; }}
QLabel[role="bad"] {{ color: {BAD}; }}
QLabel[role="chip"] {{ background: {N3}; color: {T1}; border: 1px solid {N5}; border-radius: 4px; padding: 1px 7px; font-size: {SM}px; }}
QLabel[role="chip-good"] {{ background: {GOOD_SOFT}; color: {GOOD}; border: 1px solid #3c5230; border-radius: 4px; padding: 1px 7px; font-size: {SM}px; }}
QLabel[role="chip-bad"] {{ background: {BAD_SOFT}; color: #eaa198; border: 1px solid #5a2c27; border-radius: 4px; padding: 1px 7px; font-size: {SM}px; }}
QLabel[role="chip-warn"] {{ background: {WARN_SOFT}; color: {WARN}; border: 1px solid #5e4a1f; border-radius: 4px; padding: 1px 7px; font-size: {SM}px; }}
QWidget[role="panel"] {{ background: {N2}; border-top: 1px solid {N4}; }}
QWidget[role="toolbar"] {{ background: {N1}; border-bottom: 1px solid {N4}; }}
QWidget[role="splash"] {{ background: {N1}; border: 1px solid {N5}; }}
QWidget[role="card"] {{ background: {N2}; border: 1px solid {N4}; border-radius: 6px; }}
QWidget[role="row"] {{ background: {N3}; border-radius: 4px; }}
QLabel[role="thumb"] {{ background: {N2}; color: {T3}; border: 1px solid {N5}; border-radius: 4px; font-size: {XS}px; }}

/* Input variants */
QLineEdit[role="inline"] {{ background: transparent; border: none; border-bottom: 1px solid {N5}; border-radius: 0; padding: 2px 4px; }}
QLineEdit[role="inline"]:focus {{ border-bottom-color: {ACCENT}; }}
QLineEdit[role="invalid"] {{ border-color: {BAD}; }}
QTextBrowser[role="doc"] {{ background: {N2}; color: {T1}; border: 1px solid {N4}; border-radius: 6px; padding: 10px 12px; }}
QProgressBar[role="status"] {{ background: {N3}; border: 1px solid {N5}; border-radius: 4px; color: {T0}; font-size: {XS}px; }}
QProgressBar[role="status"]::chunk {{ background: {ACCENT_LINE}; border-radius: 3px; }}
"""


def apply_theme(app) -> None:
    """Fusion style + palette + font + global stylesheet."""
    app.setStyle("Fusion")
    family = load_fonts()
    font = QFont(family)
    font.setPixelSize(SIZE_MD)
    font.setHintingPreference(QFont.PreferNoHinting)
    app.setFont(font)
    app.setPalette(palette())
    app.setStyleSheet(app_stylesheet())
