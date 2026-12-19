"""SharedOptimizerSearchSettingsDialog: shared simulated-annealing settings."""

from __future__ import annotations

from PySide6.QtWidgets import (
    QDialog, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QGridLayout, QSpinBox, QDoubleSpinBox,
)

from mewgenics.utils.localization import _tr
from mewgenics.utils.optimizer_settings import (
    _normalize_optimizer_search_settings, _load_optimizer_search_settings,
    _OPTIMIZER_SEARCH_DEFAULTS,
)


class SharedOptimizerSearchSettingsDialog(QDialog):
    def __init__(self, parent=None, settings: dict | None = None):
        super().__init__(parent)
        self.setModal(True)
        self.setWindowTitle(_tr(
            "menu.settings.optimizer_search_settings.title",
            default="Shared Optimizer Search Settings",
        ))
        self.setMinimumWidth(460)
        self.setStyleSheet(
            "QDialog { background:#100e0b; }"
            "QLabel { color:#cfc6b4; }"
            "QPushButton { background:#1c1914; color:#a0968a; border:1px solid #2c2821; "
            "border-radius:4px; padding:6px 12px; font-size:11px; }"
            "QPushButton:hover { background:#2c2821; color:#efe8d9; }"
            "QSpinBox, QDoubleSpinBox { background:#100e0b; color:#efe8d9; border:1px solid #2c2821; "
            "border-radius:4px; padding:3px 6px; }"
        )

        self._settings = _normalize_optimizer_search_settings(settings or _load_optimizer_search_settings())

        root = QVBoxLayout(self)
        root.setContentsMargins(16, 16, 16, 16)
        root.setSpacing(12)

        desc = QLabel(_tr(
            "menu.settings.optimizer_search_settings.description",
            default="These values control the simulated annealing search used by the room optimizer and Perfect 7 planner.",
        ))
        desc.setWordWrap(True)
        desc.setStyleSheet("font-size:12px; color:#a0968a;")
        root.addWidget(desc)

        grid = QGridLayout()
        grid.setHorizontalSpacing(10)
        grid.setVerticalSpacing(8)

        self._temperature_spin = QDoubleSpinBox()
        self._temperature_spin.setRange(0.0, 1000.0)
        self._temperature_spin.setDecimals(1)
        self._temperature_spin.setSingleStep(0.5)
        self._temperature_spin.setValue(float(self._settings["temperature"]))

        self._neighbors_spin = QSpinBox()
        self._neighbors_spin.setRange(1, 5000)
        self._neighbors_spin.setSingleStep(8)
        self._neighbors_spin.setValue(int(self._settings["neighbors"]))

        grid.addWidget(QLabel(_tr("room_optimizer.sa_temperature", default="Temperature:")), 0, 0)
        grid.addWidget(self._temperature_spin, 0, 1)
        _temp_default = QLabel(f"default: {_OPTIMIZER_SEARCH_DEFAULTS['temperature']:.1f}")
        _temp_default.setStyleSheet("color:#a85a35; font-size:11px;")
        grid.addWidget(_temp_default, 0, 2)
        grid.addWidget(QLabel(_tr("room_optimizer.sa_neighbors", default="Neighbors:")), 1, 0)
        grid.addWidget(self._neighbors_spin, 1, 1)
        _neighbors_default = QLabel(f"default: {_OPTIMIZER_SEARCH_DEFAULTS['neighbors']}")
        _neighbors_default.setStyleSheet("color:#a85a35; font-size:11px;")
        grid.addWidget(_neighbors_default, 1, 2)
        root.addLayout(grid)

        note = QLabel(_tr(
            "menu.settings.optimizer_search_settings.note",
            default="Changes take effect the next time either planner runs.",
        ))
        note.setWordWrap(True)
        note.setStyleSheet("color:#82a9c8;")
        root.addWidget(note)

        button_row = QHBoxLayout()
        button_row.addStretch(1)
        cancel_btn = QPushButton(_tr("common.cancel", default="Cancel"))
        cancel_btn.clicked.connect(self.reject)
        ok_btn = QPushButton(_tr("common.ok", default="OK"))
        ok_btn.clicked.connect(self.accept)
        button_row.addWidget(cancel_btn)
        button_row.addWidget(ok_btn)
        root.addLayout(button_row)

    def preferences(self) -> dict:
        return _normalize_optimizer_search_settings({
            "temperature": float(self._temperature_spin.value()),
            "neighbors": int(self._neighbors_spin.value()),
        })
