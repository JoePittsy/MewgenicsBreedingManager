"""SharedOptimizerSearchSettingsDialog: shared simulated-annealing settings."""

from __future__ import annotations

from PySide6.QtWidgets import (
    QDialog, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QGridLayout, QSpinBox, QDoubleSpinBox,
)

from mewgenics.utils.localization import _tr
from mewgenics.theme import set_role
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

        self._settings = _normalize_optimizer_search_settings(settings or _load_optimizer_search_settings())

        root = QVBoxLayout(self)
        root.setContentsMargins(16, 16, 16, 16)
        root.setSpacing(12)

        desc = QLabel(_tr(
            "menu.settings.optimizer_search_settings.description",
            default="These values control the simulated annealing search used by the room optimizer and Perfect 7 planner.",
        ))
        desc.setWordWrap(True)
        set_role(desc, "hint")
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
        set_role(_temp_default, "muted")
        grid.addWidget(_temp_default, 0, 2)
        grid.addWidget(QLabel(_tr("room_optimizer.sa_neighbors", default="Neighbors:")), 1, 0)
        grid.addWidget(self._neighbors_spin, 1, 1)
        _neighbors_default = QLabel(f"default: {_OPTIMIZER_SEARCH_DEFAULTS['neighbors']}")
        set_role(_neighbors_default, "muted")
        grid.addWidget(_neighbors_default, 1, 2)
        root.addLayout(grid)

        note = QLabel(_tr(
            "menu.settings.optimizer_search_settings.note",
            default="Changes take effect the next time either planner runs.",
        ))
        note.setWordWrap(True)
        set_role(note, "hint")
        root.addWidget(note)

        button_row = QHBoxLayout()
        button_row.addStretch(1)
        cancel_btn = QPushButton(_tr("common.cancel", default="Cancel"))
        cancel_btn.clicked.connect(self.reject)
        ok_btn = QPushButton(_tr("common.ok", default="OK"))
        set_role(ok_btn, "primary")
        ok_btn.clicked.connect(self.accept)
        button_row.addWidget(cancel_btn)
        button_row.addWidget(ok_btn)
        root.addLayout(button_row)

    def preferences(self) -> dict:
        return _normalize_optimizer_search_settings({
            "temperature": float(self._temperature_spin.value()),
            "neighbors": int(self._neighbors_spin.value()),
        })
