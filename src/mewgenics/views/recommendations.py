"""Recommended actions view: keep, adventure, donate, or no action for each cat."""
from __future__ import annotations

from typing import Callable, Iterable, Optional

from PySide6.QtCore import Qt
from PySide6.QtGui import QColor
from PySide6.QtWidgets import (
    QAbstractItemView, QFrame, QHBoxLayout, QHeaderView, QLabel, QPushButton,
    QScrollArea, QTableWidget, QTableWidgetItem, QVBoxLayout, QWidget,
)

from save_parser import STAT_NAMES
from mewgenics import theme
from mewgenics.utils.localization import _tr
from mewgenics.utils.cat_analysis import _is_exceptional_breeder, _donation_candidate_reason
from mewgenics.utils.class_suggest import available_classes
from mewgenics.utils.recommendations import (
    ACTIONS, ADVENTURE, DONATE, KEEP, NO_ACTION, Recommendation, recommend_actions,
)

_SECTION_TEXT = {
    KEEP: ("recommendations.section.keep", "Keep for breeding",
           "Must-breed cats, exceptional breeders, cats holding a 7 few others have, and enough of your "
           "best cats (both sexes) to keep about a third of the house breeding."),
    ADVENTURE: ("recommendations.section.adventure", "Send on an adventure",
                "The best party with a different class each, from cats that can still go. "
                "Keepers stay home."),
    DONATE: ("recommendations.section.donate", "Donate",
             "Donation candidates by your thresholds (Settings, Thresholds)."),
    NO_ACTION: ("recommendations.section.none", "No action",
                "Everyone else in the house."),
}

_COLS = ["Name", "Sex", "Age", "Room", *STAT_NAMES, "Sum", "Class", "Why"]
_COL_CLASS = _COLS.index("Class")
_COL_WHY = _COLS.index("Why")


def _item(text, align=Qt.AlignLeft | Qt.AlignVCenter, color: Optional[str] = None) -> QTableWidgetItem:
    it = QTableWidgetItem("" if text is None else str(text))
    it.setTextAlignment(int(align))
    if color:
        it.setForeground(QColor(color))
    return it


class _Section(QWidget):
    def __init__(self, action: str, parent=None):
        super().__init__(parent)
        self.action = action
        self.keys: list[int] = []
        key, title, hint = _SECTION_TEXT[action]
        self._title_text = _tr(key, default=title)

        vb = QVBoxLayout(self)
        vb.setContentsMargins(0, 0, 0, 0)
        vb.setSpacing(4)
        head = QHBoxLayout()
        self.title = theme.set_role(QLabel(self._title_text), "heading")
        head.addWidget(self.title)
        head.addStretch(1)
        self.show_btn = QPushButton(_tr("recommendations.show_in_roster", default="Show in roster"))
        self.show_btn.setToolTip(_tr("recommendations.show_in_roster_tip",
                                     default="Select these cats in the Alive cats list"))
        head.addWidget(self.show_btn)
        vb.addLayout(head)
        vb.addWidget(theme.set_role(QLabel(_tr(key + "_hint", default=hint)), "hint"))

        self.table = QTableWidget(0, len(_COLS))
        self.table.setHorizontalHeaderLabels(_COLS)
        self.table.verticalHeader().setVisible(False)
        self.table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self.table.setSelectionBehavior(QAbstractItemView.SelectRows)
        self.table.setSelectionMode(QAbstractItemView.SingleSelection)
        self.table.setVerticalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        self.table.setToolTip(_tr("recommendations.table_tip", default="Double-click a cat to show it in the roster"))
        hdr = self.table.horizontalHeader()
        hdr.setSectionResizeMode(QHeaderView.ResizeToContents)
        hdr.setSectionResizeMode(_COL_WHY, QHeaderView.Stretch)
        self.table.setColumnHidden(_COL_CLASS, action != ADVENTURE)
        self.empty = theme.set_role(QLabel(""), "muted")
        vb.addWidget(self.table)
        vb.addWidget(self.empty)

    def set_rows(self, recs: list[Recommendation], empty_text: str):
        self.keys = [r.cat.db_key for r in recs]
        self.title.setText(f"{self._title_text} ({len(recs)})")
        self.show_btn.setEnabled(bool(recs))
        self.table.setSortingEnabled(False)
        self.table.setRowCount(len(recs))
        num = Qt.AlignCenter
        for row, rec in enumerate(recs):
            cat = rec.cat
            name = _item(cat.name)
            name.setData(Qt.UserRole, cat.db_key)
            self.table.setItem(row, 0, name)
            self.table.setItem(row, 1, _item(cat.gender_display, num))
            self.table.setItem(row, 2, _item(cat.age if cat.age is not None else "", num))
            self.table.setItem(row, 3, _item(cat.room_display))
            stats = cat.base_stats or {}
            for i, stat in enumerate(STAT_NAMES):
                v = stats.get(stat, 0)
                it = _item(v, num)
                it.setForeground(theme.stat_text_color(v))
                bg = theme.stat_background(v)
                if bg is not None:
                    it.setBackground(bg)
                self.table.setItem(row, 4 + i, it)
            self.table.setItem(row, 4 + len(STAT_NAMES), _item(sum(stats.values()), num))
            self.table.setItem(row, _COL_CLASS, _item(rec.class_fit.name if rec.class_fit else ""))
            self.table.setItem(row, _COL_WHY, _item(rec.reason_text, color=theme.T1))
        self.table.setVisible(bool(recs))
        self.empty.setText(empty_text)
        self.empty.setVisible(not recs)
        self._fit_height()

    def _fit_height(self):
        rows = self.table.rowCount()
        h = self.table.horizontalHeader().height() + 2 * self.table.frameWidth()
        h += sum(self.table.rowHeight(r) for r in range(rows))
        self.table.setFixedHeight(h + 2)


class RecommendationsView(QWidget):
    """Sorts every cat in the house into keep / adventure / donate / no action."""

    def __init__(self, parent=None):
        super().__init__(parent)
        self._cats: list = []
        self._accessible: set[int] = set()
        self._navigate: Optional[Callable[[int], None]] = None
        self._select_many: Optional[Callable[[list[int]], None]] = None

        outer = QVBoxLayout(self)
        outer.setContentsMargins(16, 12, 16, 12)
        outer.setSpacing(6)
        outer.addWidget(theme.set_role(QLabel(_tr("recommendations.title", default="Recommended actions")), "title"))
        self._summary = theme.set_role(QLabel(""), "hint")
        self._summary.setWordWrap(True)
        outer.addWidget(self._summary)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.NoFrame)
        body = QWidget()
        self._body_vb = QVBoxLayout(body)
        self._body_vb.setContentsMargins(0, 8, 4, 8)
        self._body_vb.setSpacing(20)
        self._sections: dict[str, _Section] = {}
        for action in ACTIONS:
            sec = _Section(action)
            sec.table.cellDoubleClicked.connect(lambda r, _c, s=sec: self._on_double_click(s, r))
            sec.show_btn.clicked.connect(lambda _=False, s=sec: self._on_show(s))
            self._sections[action] = sec
            self._body_vb.addWidget(sec)
        self._body_vb.addStretch(1)
        scroll.setWidget(body)
        outer.addWidget(scroll, 1)

    # ── Wiring ────────────────────────────────────────────────────────
    def set_navigate_to_cat_callback(self, callback: Callable[[int], None]):
        self._navigate = callback

    def set_select_cats_callback(self, callback: Callable[[list[int]], None]):
        self._select_many = callback

    def set_context(self, cats: Iterable[object], accessible_keys: Iterable[int]):
        self._cats = list(cats)
        self._accessible = set(accessible_keys or [])
        self.refresh()

    def set_cats(self, cats):
        self.set_context(cats, self._accessible)

    # ── Content ───────────────────────────────────────────────────────
    def refresh(self):
        classes = available_classes(self._cats)
        recs = recommend_actions(
            self._cats, self._accessible, classes,
            is_exceptional=_is_exceptional_breeder,
            donation_reason=_donation_candidate_reason,
        )
        groups = {a: [r for r in recs if r.action == a] for a in ACTIONS}
        adventure_empty = (
            _tr("recommendations.empty.adventure_no_classes",
                default="No class data: set the game folder in Settings, Locations to get party suggestions.")
            if not classes else
            _tr("recommendations.empty.adventure", default="No cats can go on an adventure right now.")
        )
        empties = {
            KEEP: _tr("recommendations.empty.keep", default="No cats stand out for breeding."),
            ADVENTURE: adventure_empty,
            DONATE: _tr("recommendations.empty.donate", default="No donation candidates."),
            NO_ACTION: _tr("recommendations.empty.none", default="Every cat has a recommendation."),
        }
        for action, sec in self._sections.items():
            sec.set_rows(groups[action], empties[action])
        house = sum(len(v) for v in groups.values())
        self._summary.setText(_tr(
            "recommendations.summary",
            default=("{house} cats in the house: keep {keep}, send {adventure} on an adventure, "
                     "donate {donate}. Suggestions only; nothing changes in your save."),
            house=house, keep=len(groups[KEEP]), adventure=len(groups[ADVENTURE]),
            donate=len(groups[DONATE]),
        ))

    def _on_double_click(self, sec: _Section, row: int):
        item = sec.table.item(row, 0)
        if item is not None and self._navigate is not None:
            self._navigate(int(item.data(Qt.UserRole)))

    def _on_show(self, sec: _Section):
        if sec.keys and self._select_many is not None:
            self._select_many(list(sec.keys))
