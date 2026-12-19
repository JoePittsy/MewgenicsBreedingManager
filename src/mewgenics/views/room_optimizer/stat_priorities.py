"""RoomOptimizerStatPrioritiesPanel: per-class stat priority editor tab."""

from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QFrame, QScrollArea, QSizePolicy,
)
from PySide6.QtCore import Qt

from mewgenics.utils.localization import _tr
from mewgenics.utils.planner_state import (
    MUTATION_CLASS_MODES, _mutation_class_label, _normalize_mutation_mode_profiles,
)


class RoomOptimizerStatPrioritiesPanel(QWidget):
    """Editor for class-specific stat priorities used by the room optimizer."""

    def __init__(self, on_priority_changed, parent=None):
        super().__init__(parent)
        self._on_priority_changed = on_priority_changed
        self._profiles: dict[str, dict] = _normalize_mutation_mode_profiles({})
        self._mode_sections: dict[str, dict] = {}
        self.setStyleSheet(
            "QWidget { background:#100e0b; }"
            "QLabel { color:#cfc6b4; }"
            "QPushButton { background:#1c1914; color:#efe8d9; border:1px solid #2c2821; border-radius:4px; padding:4px 10px; font-size:11px; }"
            "QPushButton:hover { background:#2c2821; }"
        )

        root = QVBoxLayout(self)
        root.setContentsMargins(12, 10, 12, 10)
        root.setSpacing(8)

        header = QHBoxLayout()
        self._title = QLabel("Class Stat Priorities")
        self._title.setStyleSheet("color:#efe8d9; font-size:16px; font-weight:bold;")
        header.addWidget(self._title)
        header.addStretch(1)
        root.addLayout(header)

        self._summary = QLabel("Adjust the class stat orders here. Each room mode uses its own list.")
        self._summary.setStyleSheet("color:#82a9c8; font-size:11px;")
        self._summary.setWordWrap(True)
        root.addWidget(self._summary)

        self._list_widget = QWidget()
        self._list_layout = QHBoxLayout(self._list_widget)
        self._list_layout.setContentsMargins(0, 0, 0, 0)
        self._list_layout.setSpacing(8)
        self._list_layout.setAlignment(Qt.AlignTop)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.NoFrame)
        scroll.setStyleSheet("QScrollArea { border:none; background:transparent; }")
        scroll.setWidget(self._list_widget)
        root.addWidget(scroll, 1)

        self._empty = QLabel("Connect the mutation planner to edit class priorities.")
        self._empty.setStyleSheet("color:#756d61; font-size:11px;")
        self._empty.setWordWrap(True)
        root.addWidget(self._empty)

        self.refresh_profiles(self._profiles)

    def _order_for_mode(self, mode: str) -> list[str]:
        return list((self._profiles.get(mode, {}) or {}).get("stat_priority", []) or [])

    def _trait_count_for_mode(self, mode: str) -> int:
        return len((self._profiles.get(mode, {}) or {}).get("traits", []) or [])

    def _trait_names_for_mode(self, mode: str) -> list[str]:
        """Return the display names of the selected mutation traits for a mode."""
        traits = (self._profiles.get(mode, {}) or {}).get("traits", []) or []
        return [str(t.get("display") or t.get("key") or "?") for t in traits if isinstance(t, dict)]

    def _clear_card_layout(self, layout: QVBoxLayout):
        while layout.count():
            child = layout.takeAt(0)
            if child.widget():
                child.widget().deleteLater()

    def _rebuild_mode_card(self, mode: str):
        section = self._mode_sections.get(mode)
        if not section:
            return
        list_layout = section["list_layout"]
        self._clear_card_layout(list_layout)

        order = self._order_for_mode(mode)
        trait_names = self._trait_names_for_mode(mode)
        if trait_names:
            summary_text = ", ".join(trait_names)
        else:
            summary_text = "No mutations selected."
        section["summary"].setText(summary_text)

        for index, stat in enumerate(order):
            row = QWidget()
            row.setStyleSheet("QWidget { background:#16140f; border:1px solid #2c2821; border-radius:5px; }")
            row_layout = QHBoxLayout(row)
            row_layout.setContentsMargins(8, 6, 8, 6)
            row_layout.setSpacing(8)

            rank = QLabel(f"{index + 1}.")
            rank.setStyleSheet("color:#93b86f; font-size:11px; font-weight:bold;")
            row_layout.addWidget(rank)

            stat_label = QLabel(stat)
            stat_label.setStyleSheet("color:#efe8d9; font-size:12px; font-weight:bold;")
            row_layout.addWidget(stat_label, 1)

            up_btn = QPushButton("↑")
            up_btn.setFixedSize(24, 24)
            up_btn.setEnabled(index > 0)
            up_btn.clicked.connect(lambda _=False, mm=mode, ii=index: self._move_stat(mm, ii, -1))
            row_layout.addWidget(up_btn)

            down_btn = QPushButton("↓")
            down_btn.setFixedSize(24, 24)
            down_btn.setEnabled(index < len(order) - 1)
            down_btn.clicked.connect(lambda _=False, mm=mode, ii=index: self._move_stat(mm, ii, 1))
            row_layout.addWidget(down_btn)

            list_layout.addWidget(row)

        list_layout.addStretch(1)

    def _rebuild_list(self):
        while self._list_layout.count():
            child = self._list_layout.takeAt(0)
            if child.widget():
                child.widget().deleteLater()
        self._mode_sections.clear()
        has_any = False
        for mode in MUTATION_CLASS_MODES:
            card = QFrame()
            card.setStyleSheet("QFrame { background:#100e0b; border:1px solid #2c2821; border-radius:6px; }")
            card.setMinimumWidth(235)
            card.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Preferred)
            card_layout = QVBoxLayout(card)
            card_layout.setContentsMargins(10, 8, 10, 8)
            card_layout.setSpacing(6)

            header = QHBoxLayout()
            title = QLabel(_mutation_class_label(mode))
            title.setStyleSheet("color:#93b86f; font-size:13px; font-weight:bold;")
            header.addWidget(title)
            header.addStretch(1)
            reset_btn = QPushButton("Reset to Recommended")
            reset_btn.clicked.connect(lambda _=False, mm=mode: self._reset_mode(mm))
            header.addWidget(reset_btn)
            card_layout.addLayout(header)

            summary = QLabel("")
            summary.setStyleSheet("color:#82a9c8; font-size:11px;")
            summary.setWordWrap(True)
            card_layout.addWidget(summary)

            list_widget = QWidget()
            list_layout = QVBoxLayout(list_widget)
            list_layout.setContentsMargins(0, 0, 0, 0)
            list_layout.setSpacing(4)
            card_layout.addWidget(list_widget)

            self._mode_sections[mode] = {
                "summary": summary,
                "list_layout": list_layout,
                "reset_btn": reset_btn,
            }
            self._rebuild_mode_card(mode)
            self._list_layout.addWidget(card)
            has_any = has_any or bool(self._order_for_mode(mode))

        self._list_layout.addStretch(1)
        self._empty.setVisible(not has_any)

    def _move_stat(self, mode: str, index: int, direction: int):
        order = self._order_for_mode(mode)
        new_index = index + direction
        if not (0 <= index < len(order) and 0 <= new_index < len(order)):
            return
        order[index], order[new_index] = order[new_index], order[index]
        self._profiles.setdefault(mode, {})["stat_priority"] = order
        self._on_priority_changed(mode, order)
        self._rebuild_mode_card(mode)

    def _reset_mode(self, mode: str):
        default_order = _normalize_mutation_mode_profiles({}).get(mode, {}).get("stat_priority", [])
        self._profiles.setdefault(mode, {})["stat_priority"] = list(default_order)
        self._on_priority_changed(mode, list(default_order))
        self._rebuild_mode_card(mode)

    def refresh_profiles(self, mode_profiles: dict[str, dict], *, selected_mode: str = "best_pairs"):
        self._profiles = _normalize_mutation_mode_profiles(mode_profiles)
        self._rebuild_list()

    def retranslate_ui(self):
        self._title.setText(_tr("room_optimizer.tab.stat_priorities", default="Class Stats"))
        self._summary.setText(_tr(
            "room_optimizer.stat_priorities.summary",
            default="Adjust the class stat orders here. Each room mode uses its own list.",
        ))
        self._empty.setText(_tr("room_optimizer.stat_priorities.empty", default="Connect the mutation planner to edit class priorities."))
        for section in self._mode_sections.values():
            section["reset_btn"].setText(_tr("mutation_planner.reset_stat_priority", default="Reset to Recommended"))
        self._rebuild_list()
