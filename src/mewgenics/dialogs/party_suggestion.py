"""PartySuggestionDialog: suggested 4-cat adventure party."""

from __future__ import annotations

from PySide6.QtWidgets import (
    QDialog, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QTableWidget, QTableWidgetItem,
    QHeaderView, QAbstractItemView,
)
from PySide6.QtCore import Qt

from mewgenics.utils.localization import _tr


class PartySuggestionDialog(QDialog):
    """Shows a suggested 4-cat adventure party, one class per cat."""

    def __init__(self, slots, excluded_notes: list[str], candidate_count: int, parent=None):
        super().__init__(parent)
        self.setModal(True)
        self.setWindowTitle(_tr("party.title", default="Suggested Party"))
        self.setMinimumWidth(620)
        self.select_requested = False
        self.setStyleSheet(
            "QDialog { background:#100e0b; }"
            "QLabel { color:#efe8d9; }"
            "QTableWidget { background:#16140f; color:#efe8d9; border:1px solid #2c2821;"
            " gridline-color:#2c2821; }"
            "QHeaderView::section { background:#1c1914; color:#a0968a; border:none; padding:4px; }"
            "QPushButton { background:#1c1914; color:#a0968a; border:1px solid #2c2821;"
            " border-radius:4px; padding:6px 12px; }"
            "QPushButton:hover { background:#2c2821; color:#efe8d9; }"
        )
        root = QVBoxLayout(self)
        root.setContentsMargins(16, 16, 16, 16)
        root.setSpacing(10)

        title = QLabel(_tr("party.title", default="Suggested Party"))
        title.setStyleSheet("color:#efe8d9; font-size:16px; font-weight:bold;")
        root.addWidget(title)

        if not slots:
            msg = QLabel(_tr(
                "party.none",
                default="No party to suggest. Class suggestions need the game's resources.gpak "
                        "(Settings → Locations…), and at least one adventure-ready cat in the list.",
            ))
            msg.setWordWrap(True)
            root.addWidget(msg)
        else:
            total = sum(slot.fit.score for slot in slots)
            intro = QLabel(_tr(
                "party.intro",
                default="Best party from {count} candidates, each cat with a different class. Total fit {total}.",
                count=candidate_count, total=total,
            ))
            intro.setWordWrap(True)
            root.addWidget(intro)

            table = QTableWidget(len(slots), 4)
            table.setHorizontalHeaderLabels([
                _tr("party.column.cat", default="Cat"),
                _tr("party.column.class", default="Class"),
                _tr("party.column.fit", default="Fit"),
                _tr("party.column.stats", default="Key stats (with class bonuses)"),
            ])
            table.verticalHeader().setVisible(False)
            table.setEditTriggers(QAbstractItemView.NoEditTriggers)
            table.setSelectionMode(QAbstractItemView.NoSelection)
            for row, slot in enumerate(slots):
                stats = ", ".join(f"{s} {slot.fit.stats.get(s, 0)}" for s in slot.fit.levelup_stats)
                values = [getattr(slot.cat, "name", "?"), slot.fit.name, str(slot.fit.score), stats]
                for col, value in enumerate(values):
                    item = QTableWidgetItem(value)
                    if col in (1, 2):
                        item.setTextAlignment(Qt.AlignCenter)
                    table.setItem(row, col, item)
            hh = table.horizontalHeader()
            hh.setSectionResizeMode(QHeaderView.ResizeToContents)
            hh.setStretchLastSection(True)
            table.setVerticalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
            table.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
            for row in range(len(slots)):
                table.setRowHeight(row, 30)
            table.setFixedHeight(
                hh.sizeHint().height() + 30 * len(slots) + 2 * table.frameWidth() + 2
            )
            root.addWidget(table)

        notes = [_tr(
            "party.note.method",
            default="Fit = the class's three level-up stats, after mutations and class bonuses. "
                    "It doesn't weigh breeding value: mark cats you want to keep home as Must Breed.",
        )] + list(excluded_notes)
        notes_lbl = QLabel("\n".join(notes))
        notes_lbl.setWordWrap(True)
        notes_lbl.setStyleSheet("color:#a0968a; font-size:11px;")
        root.addWidget(notes_lbl)

        buttons = QHBoxLayout()
        buttons.addStretch(1)
        if slots:
            select_btn = QPushButton(_tr("party.select", default="Select in table"))
            select_btn.clicked.connect(self._on_select)
            buttons.addWidget(select_btn)
        close_btn = QPushButton(_tr("common.close", default="Close"))
        close_btn.clicked.connect(self.reject)
        buttons.addWidget(close_btn)
        root.addLayout(buttons)

    def _on_select(self):
        self.select_requested = True
        self.accept()
