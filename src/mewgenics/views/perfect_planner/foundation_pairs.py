"""Perfect 7 planner foundation pairs editor panel."""
from __future__ import annotations

from typing import Optional

from PySide6.QtWidgets import (
    QComboBox, QHBoxLayout, QLabel, QPushButton, QSizePolicy, QVBoxLayout,
    QWidget,
)
from PySide6.QtCore import Qt, Signal
from PySide6.QtGui import QColor

from save_parser import Cat

from mewgenics.constants import PAIR_COLORS
from mewgenics.utils.localization import _tr
from mewgenics.utils.planner_state import (
    _default_perfect_planner_foundation_pairs, _load_perfect_planner_foundation_pairs,
    _save_perfect_planner_foundation_pairs,
)
from mewgenics.utils.cat_analysis import _cat_uid
from mewgenics.utils.styling import _enforce_min_font_in_widget_tree
from mewgenics import theme
from mewgenics.theme import set_role


class PerfectPlannerFoundationPairsPanel(QWidget):
    """Persistent editor for the four foundation breeding pairs."""

    configChanged = Signal()

    def __init__(self, parent=None):
        super().__init__(parent)
        self._cats: list[Cat] = []
        self._cat_by_uid: dict[str, Cat] = {}
        self._slots: list[dict] = []
        self._save_path: Optional[str] = None
        self._stored_config = _load_perfect_planner_foundation_pairs(self._save_path)
        self._slot_count = max(4, min(12, len(self._stored_config) or 4))

        root = QVBoxLayout(self)
        root.setContentsMargins(12, 12, 12, 12)
        root.setSpacing(6)

        header = QHBoxLayout()
        self._title = QLabel(_tr("perfect_planner.foundation.title", default="Foundation pairs"))
        set_role(self._title, "heading")
        self._summary = QLabel("")
        set_role(self._summary, "muted")
        header.addWidget(self._title)
        header.addStretch()
        header.addWidget(self._summary)
        root.addLayout(header)

        self._desc = QLabel(_tr(
            "perfect_planner.foundation.description",
            default="Pick the starting pairs you plan to use, then mark each one as suggested or actively used. The selections are saved alongside the current save file.",
        ))
        self._desc.setWordWrap(True)
        set_role(self._desc, "hint")
        root.addWidget(self._desc)

        self._rows_widget = QWidget()
        self._rows_widget.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Maximum)
        self._rows_layout = QVBoxLayout(self._rows_widget)
        self._rows_layout.setContentsMargins(0, 0, 0, 0)
        self._rows_layout.setSpacing(6)
        root.addWidget(self._rows_widget)
        root.addStretch(1)

        self._apply_slot_count(self._slot_count, emit=False)
        self.set_config(self._stored_config)
        self._update_summary()
        _enforce_min_font_in_widget_tree(self)

    @staticmethod
    def _slot_color(slot_index: int) -> QColor:
        color = QColor(PAIR_COLORS[slot_index % len(PAIR_COLORS)])
        return color if color.isValid() else QColor(theme.T3)

    @staticmethod
    def _cat_label(cat: Cat) -> str:
        room = cat.room_display or cat.status or "?"
        return f"{cat.name} ({cat.gender_display}) \u00b7 {room}"

    def _refresh_combo(self, combo: QComboBox, selected_uid: str):
        combo.blockSignals(True)
        combo.clear()
        combo.addItem("None", "")
        for cat in sorted(self._cats, key=lambda c: ((c.name or "").lower(), _cat_uid(c))):
            uid = _cat_uid(cat)
            if not uid:
                continue
            combo.addItem(self._cat_label(cat), uid)
            combo.setItemData(combo.count() - 1, self._cat_tooltip(cat), Qt.ToolTipRole)
        idx = combo.findData(selected_uid)
        combo.setCurrentIndex(idx if idx >= 0 else 0)
        combo.blockSignals(False)

    @staticmethod
    def _cat_tooltip(cat: Cat) -> str:
        room = cat.room_display or cat.status or "?"
        return (
            f"{cat.name}\n"
            f"Room: {room}\n"
            f"Base sum: {sum(cat.base_stats.values())}"
        )

    def _slot_values(self, slot: dict) -> tuple[str, str, bool]:
        a_uid = str(slot["combo_a"].currentData() or "").strip().lower()
        b_uid = str(slot["combo_b"].currentData() or "").strip().lower()
        using = bool(slot["use_btn"].isChecked())
        return a_uid, b_uid, using

    def _update_slot_style(self, slot: dict):
        slot_index = slot["slot_index"]
        color = self._slot_color(slot_index)
        a_uid, b_uid, using = self._slot_values(slot)
        selected = bool(a_uid and b_uid)
        state_text = _tr("perfect_planner.foundation.using", default="Using these") if using else _tr("perfect_planner.foundation.suggested", default="Suggested")
        if selected:
            slot["state_lbl"].setText(state_text)
            set_role(slot["state_lbl"], "chip-good" if using else "chip")
        else:
            slot["state_lbl"].setText(_tr("perfect_planner.foundation.empty", default="Empty"))
            set_role(slot["state_lbl"], "muted")
        if not selected and slot["use_btn"].isChecked():
            slot["use_btn"].blockSignals(True)
            slot["use_btn"].setChecked(False)
            slot["use_btn"].blockSignals(False)
        slot["use_btn"].setEnabled(selected)
        slot["use_btn"].setText(state_text)
        # The pair's identity colour (shared with the cat locator) is a swatch.
        slot["swatch"].setStyleSheet(f"background:{color.name()}; border-radius:2px;")

    def _clear_slot_widgets(self):
        for slot in self._slots:
            self._rows_layout.removeWidget(slot["widget"])
            slot["widget"].deleteLater()
        self._slots = []

    def _apply_slot_count(self, count: int, emit: bool = True):
        count = max(1, min(12, int(count or 1)))
        if count == self._slot_count and len(self._slots) == count:
            return
        current = self._stored_config[:]
        self._clear_slot_widgets()
        self._slot_count = count
        if len(current) < count:
            current.extend([
                {"cat_a_uid": "", "cat_b_uid": "", "using": False}
                for _ in range(count - len(current))
            ])
        self._stored_config = current
        for slot_index in range(count):
            self._add_slot(slot_index, emit=False)
        self._update_summary()
        if emit:
            self.configChanged.emit()

    def set_slot_count(self, count: int):
        self._apply_slot_count(count, emit=False)
        for slot in self._slots:
            self._refresh_slot(slot)
        self._update_summary()

    def _save(self):
        self._sync_visible_to_stored()
        _save_perfect_planner_foundation_pairs(self._stored_config, self._save_path)
        self._update_summary()
        self.configChanged.emit()

    def _sync_visible_to_stored(self):
        for slot in self._slots:
            idx = slot["slot_index"]
            if idx >= len(self._stored_config):
                self._stored_config.extend([
                    {"cat_a_uid": "", "cat_b_uid": "", "using": False}
                    for _ in range(idx + 1 - len(self._stored_config))
                ])
            self._stored_config[idx] = {
                "cat_a_uid": str(slot["combo_a"].currentData() or "").strip().lower(),
                "cat_b_uid": str(slot["combo_b"].currentData() or "").strip().lower(),
                "using": bool(slot["use_btn"].isChecked()),
            }

    def _add_slot(self, slot_index: int, emit: bool = True):
        row = QWidget()
        set_role(row, "panel")
        row_layout = QHBoxLayout(row)
        row_layout.setContentsMargins(8, 6, 8, 6)
        row_layout.setSpacing(6)

        swatch = QLabel()
        swatch.setFixedSize(10, 10)
        row_layout.addWidget(swatch, 0, Qt.AlignVCenter)

        idx_lbl = QLabel(_tr("perfect_planner.foundation.slot", default="Pair {index}", index=slot_index + 1))
        idx_lbl.setFixedWidth(52)
        set_role(idx_lbl, "body")
        row_layout.addWidget(idx_lbl)

        combo_a = QComboBox()
        combo_a.setMinimumWidth(170)
        combo_a.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Fixed)
        row_layout.addWidget(combo_a, 1)

        combo_b = QComboBox()
        combo_b.setMinimumWidth(170)
        combo_b.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Fixed)
        row_layout.addWidget(combo_b, 1)

        swap_btn = QPushButton(_tr("perfect_planner.foundation.swap", default="Swap"))
        swap_btn.setToolTip(_tr("perfect_planner.foundation.swap_tooltip", default="Swap the two cats in this pair"))
        row_layout.addWidget(swap_btn)

        clear_btn = QPushButton(_tr("common.clear", default="Clear"))
        row_layout.addWidget(clear_btn)

        use_btn = QPushButton()
        use_btn.setCheckable(True)
        use_btn.setMinimumWidth(110)
        row_layout.addWidget(use_btn)

        state_lbl = QLabel("")
        state_lbl.setMinimumWidth(84)
        state_lbl.setAlignment(Qt.AlignCenter)
        row_layout.addWidget(state_lbl)

        slot = {
            "slot_index": slot_index,
            "widget": row,
            "swatch": swatch,
            "idx_lbl": idx_lbl,
            "combo_a": combo_a,
            "combo_b": combo_b,
            "swap_btn": swap_btn,
            "clear_btn": clear_btn,
            "use_btn": use_btn,
            "state_lbl": state_lbl,
        }
        self._slots.append(slot)
        self._rows_layout.addWidget(row)

        def _emit_change():
            self._save()

        def _refresh():
            self._update_slot_style(slot)
            self._update_summary()

        combo_a.currentIndexChanged.connect(lambda _: (_refresh(), _emit_change()))
        combo_b.currentIndexChanged.connect(lambda _: (_refresh(), _emit_change()))
        use_btn.toggled.connect(lambda _: (_refresh(), _emit_change()))
        swap_btn.clicked.connect(lambda: self._swap_slot(slot))
        clear_btn.clicked.connect(lambda: self._clear_slot(slot))

        self._refresh_slot(slot)
        if emit:
            self.configChanged.emit()

    def _refresh_slot(self, slot: dict):
        config_slot = self._stored_config[slot["slot_index"]] if slot["slot_index"] < len(self._stored_config) else {}
        self._refresh_combo(slot["combo_a"], str(config_slot.get("cat_a_uid") or "").strip().lower())
        self._refresh_combo(slot["combo_b"], str(config_slot.get("cat_b_uid") or "").strip().lower())
        slot["use_btn"].blockSignals(True)
        slot["use_btn"].setChecked(bool(config_slot.get("using", False)))
        slot["use_btn"].blockSignals(False)
        self._update_slot_style(slot)

    def _swap_slot(self, slot: dict):
        a_uid = slot["combo_a"].currentData()
        b_uid = slot["combo_b"].currentData()
        slot["combo_a"].blockSignals(True)
        slot["combo_b"].blockSignals(True)
        slot["combo_a"].setCurrentIndex(slot["combo_a"].findData(b_uid))
        slot["combo_b"].setCurrentIndex(slot["combo_b"].findData(a_uid))
        slot["combo_a"].blockSignals(False)
        slot["combo_b"].blockSignals(False)
        self._update_slot_style(slot)
        self._save()

    def _clear_slot(self, slot: dict):
        slot["combo_a"].blockSignals(True)
        slot["combo_b"].blockSignals(True)
        slot["combo_a"].setCurrentIndex(0)
        slot["combo_b"].setCurrentIndex(0)
        slot["combo_a"].blockSignals(False)
        slot["combo_b"].blockSignals(False)
        slot["use_btn"].blockSignals(True)
        slot["use_btn"].setChecked(False)
        slot["use_btn"].blockSignals(False)
        self._update_slot_style(slot)
        self._save()

    def _update_summary(self):
        filled = 0
        using = 0
        for slot in self._slots:
            a_uid, b_uid, is_using = self._slot_values(slot)
            if a_uid and b_uid:
                filled += 1
                if is_using:
                    using += 1
        suggested = filled - using
        self._summary.setText(_tr(
            "perfect_planner.foundation.summary",
            default="{filled} saved | {using} using | {suggested} suggested",
            filled=filled,
            using=using,
            suggested=suggested,
        ))

    def set_cats(self, cats: list[Cat]):
        self._cats = [cat for cat in cats if cat.status != "Gone"]
        self._cat_by_uid = {_cat_uid(cat): cat for cat in self._cats if _cat_uid(cat)}
        for slot in self._slots:
            slot_index = slot["slot_index"]
            config_slot = self._stored_config[slot_index] if slot_index < len(self._stored_config) else {}
            a_uid = str(config_slot.get("cat_a_uid") or "").strip().lower()
            b_uid = str(config_slot.get("cat_b_uid") or "").strip().lower()
            self._refresh_combo(slot["combo_a"], a_uid)
            self._refresh_combo(slot["combo_b"], b_uid)
            slot["use_btn"].blockSignals(True)
            slot["use_btn"].setChecked(bool(config_slot.get("using", False)))
            slot["use_btn"].blockSignals(False)
            self._update_slot_style(slot)
        self._update_summary()

    def get_config(self) -> list[dict]:
        self._sync_visible_to_stored()
        return list(self._stored_config)

    def set_config(self, config: list[dict]):
        normalized = []
        for i, slot in enumerate(config or []):
            if not isinstance(slot, dict):
                slot = {}
            normalized.append({
                "cat_a_uid": str(slot.get("cat_a_uid") or "").strip().lower(),
                "cat_b_uid": str(slot.get("cat_b_uid") or "").strip().lower(),
                "using": bool(slot.get("using", False)),
            })
        if not normalized:
            normalized = _default_perfect_planner_foundation_pairs()
        self._stored_config = normalized
        self._apply_slot_count(max(self._slot_count or 0, len(self._stored_config), 4), emit=False)
        for slot in self._slots:
            self._refresh_slot(slot)
        self._update_summary()

    def set_save_path(self, save_path: Optional[str], *, refresh_existing: bool = True):
        self._save_path = save_path
        self._stored_config = _load_perfect_planner_foundation_pairs(self._save_path)
        self.set_config(self._stored_config)
        if refresh_existing and self._cats:
            self.set_cats(self._cats)

    def reset_to_defaults(self):
        self.set_config(_default_perfect_planner_foundation_pairs())
        self._save()
        if self._cats:
            self.set_cats(self._cats)

    def retranslate_ui(self):
        self._title.setText(_tr("perfect_planner.foundation.title", default="Foundation pairs"))
        self._desc.setText(_tr(
            "perfect_planner.foundation.description",
            default="Pick the starting pairs you plan to use, then mark each one as suggested or actively used. The selections are saved alongside the current save file.",
        ))
        for slot in self._slots:
            slot_index = slot["slot_index"]
            slot["idx_lbl"].setText(_tr("perfect_planner.foundation.slot", default="Pair {index}", index=slot_index + 1))
            slot["swap_btn"].setText(_tr("perfect_planner.foundation.swap", default="Swap"))
            slot["swap_btn"].setToolTip(_tr("perfect_planner.foundation.swap_tooltip", default="Swap the two cats in this pair"))
            slot["clear_btn"].setText(_tr("common.clear", default="Clear"))
            self._update_slot_style(slot)
        self._update_summary()
