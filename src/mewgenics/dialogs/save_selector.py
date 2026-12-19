"""SaveSelectorDialog: pick a save file to open."""

from __future__ import annotations

import os
import datetime
from pathlib import Path
from typing import Optional

from PySide6.QtWidgets import (
    QDialog, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QListWidget, QListWidgetItem,
    QFileDialog,
)
from PySide6.QtCore import Qt, QSize

from mewgenics.utils.localization import _tr


class SaveSelectorDialog(QDialog):
    """Startup dialog for picking which save file to load."""

    def __init__(self, saves: list[str], parent=None):
        super().__init__(parent)
        self.setWindowTitle(f"{_tr('app.title')} \u2014 {_tr('save_picker.title')}")
        self.setFixedSize(520, 360)
        self.setStyleSheet(
            "QDialog { background:#100e0b; }"
            "QLabel { color:#cfc6b4; }"
            "QListWidget { background:#16140f; color:#efe8d9; border:1px solid #2c2821;"
            " font-size:13px; }"
            "QListWidget::item { padding:6px; }"
            "QListWidget::item:selected { background:#3a2418; }"
            "QPushButton { background:#3c5230; color:#efe8d9; border:1px solid #5f7f45;"
            " border-radius:4px; padding:8px 20px; font-size:12px; font-weight:bold; }"
            "QPushButton:hover { background:#5f7f45; }"
            "QPushButton:disabled { background:#1c1914; color:#4b4539; border-color:#2c2821; }"
        )
        self._selected_path: Optional[str] = None

        vb = QVBoxLayout(self)
        vb.setContentsMargins(16, 16, 16, 16)
        vb.setSpacing(12)

        title = QLabel(_tr("save_picker.title"))
        title.setStyleSheet("color:#efe8d9; font-size:16px; font-weight:bold;")
        vb.addWidget(title)

        self._list = QListWidget()
        self._list.setIconSize(QSize(60, 20))
        for path in saves:
            name = os.path.basename(path)
            folder = os.path.basename(os.path.dirname(os.path.dirname(path)))
            mtime = os.path.getmtime(path)
            ts = datetime.datetime.fromtimestamp(mtime).strftime("%Y-%m-%d %H:%M")
            item = QListWidgetItem(f"{name}  ({folder})  \u2014  {ts}")
            item.setData(Qt.UserRole, path)
            self._list.addItem(item)
        self._list.setCurrentRow(0)
        self._list.itemDoubleClicked.connect(lambda _: self._accept())
        vb.addWidget(self._list, 1)

        btn_row = QHBoxLayout()
        btn_row.addStretch()
        self._open_btn = QPushButton(_tr("save_picker.open"))
        self._open_btn.clicked.connect(self._accept)
        self._open_btn.setEnabled(len(saves) > 0)
        btn_row.addWidget(self._open_btn)

        browse_btn = QPushButton(_tr("save_picker.browse"))
        browse_btn.setStyleSheet(
            "QPushButton { background:#1c1914; color:#a0968a; border:1px solid #2c2821; }"
            "QPushButton:hover { background:#2c2821; color:#efe8d9; }"
        )
        browse_btn.clicked.connect(self._browse)
        btn_row.addWidget(browse_btn)
        vb.addLayout(btn_row)

    def _accept(self):
        cur = self._list.currentItem()
        if cur is not None:
            self._selected_path = cur.data(Qt.UserRole)
            self.accept()

    def _browse(self):
        path, _ = QFileDialog.getOpenFileName(
            self,
            _tr("dialog.open_save.title"),
            str(Path.home()),
            _tr("dialog.open_save.filter"),
        )
        if path:
            self._selected_path = path
            self.accept()

    @property
    def selected_path(self) -> Optional[str]:
        return self._selected_path
