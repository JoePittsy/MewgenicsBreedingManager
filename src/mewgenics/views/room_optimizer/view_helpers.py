"""RoomOptimizerView mixin: Button labelling/styling helpers and the room bulk-action buttons."""

from typing import Optional

from PySide6.QtWidgets import QPushButton
from PySide6.QtCore import Qt

from save_parser import Cat
from mewgenics.constants import COL_BL, COL_PIN
from mewgenics.utils.localization import _tr
from mewgenics.utils.config import _set_optimizer_flag
from mewgenics.utils.planner_state import (
    MUTATION_CLASS_MODES, _mutation_class_label, _planner_import_traits_summary,
)


class _RoomOptimizerHelpersMixin:
    """Button labelling/styling helpers and the room bulk-action buttons."""

    @staticmethod
    def _set_toggle_button_label(btn: QPushButton, label_key: str):
        defaults = {
            "room_optimizer.toggle.minimize_variance": "Minimize Variance",
            "room_optimizer.toggle.avoid_lovers": "Avoid Lovers",
            "room_optimizer.toggle.prefer_low_aggression": "Prefer Low Aggression",
            "room_optimizer.toggle.prefer_high_libido": "Prefer High Libido",
            "room_optimizer.toggle.maximize_throughput": "Maximize Throughput",
            "room_optimizer.toggle.ignore_stat_priority": "Ignore Class Stat Priorities",
            "room_optimizer.toggle.send_kittens_to_fallback": "Kittens to Fallback",
            "room_optimizer.toggle.avoid_trait_loss": "Avoid Trait Loss",
            "room_optimizer.toggle.use_sa": "More Depth",
        }
        state = _tr("common.on", default="On") if btn.isChecked() else _tr("common.off", default="Off")
        btn.setText(f"{_tr(label_key, default=defaults.get(label_key, label_key))}: {state}")

    @staticmethod
    def _bind_persistent_toggle(btn: QPushButton, label_key: str, key: str):
        _RoomOptimizerHelpersMixin._set_toggle_button_label(btn, label_key)
        btn.toggled.connect(lambda checked: _set_optimizer_flag(key, checked))
        btn.toggled.connect(lambda _: _RoomOptimizerHelpersMixin._set_toggle_button_label(btn, label_key))

    @staticmethod
    def _planner_mode_profiles_total_traits(mode_profiles: dict[str, dict]) -> int:
        return sum(len((mode_profiles.get(mode, {}) or {}).get("traits", []) or []) for mode in MUTATION_CLASS_MODES)

    @staticmethod
    def _planner_mode_profiles_summary(mode_profiles: dict[str, dict], active_mode: str) -> str:
        total_traits = _RoomOptimizerHelpersMixin._planner_mode_profiles_total_traits(mode_profiles)
        active_label = _mutation_class_label(active_mode)
        configured_modes = [
            mode for mode in MUTATION_CLASS_MODES
            if (mode_profiles.get(mode, {}) or {}).get("traits")
        ]
        return f"{len(configured_modes)}/4 trees, {total_traits} traits, active: {active_label}"

    @staticmethod
    def _planner_mode_profiles_tooltip(mode_profiles: dict[str, dict], active_mode: str, *, empty_text: str) -> str:
        total_traits = _RoomOptimizerHelpersMixin._planner_mode_profiles_total_traits(mode_profiles)
        if total_traits <= 0:
            return empty_text
        lines = [
            "Imported mutation class trees:",
            f"Active tree: {_mutation_class_label(active_mode)}",
        ]
        for mode in MUTATION_CLASS_MODES:
            profile = mode_profiles.get(mode, {}) or {}
            traits = list(profile.get("traits", []) or [])
            stat_priority = list(profile.get("stat_priority", []) or [])
            summary = _planner_import_traits_summary(traits) if traits else "No traits selected"
            priority = " > ".join(stat_priority[:4]) + ("..." if len(stat_priority) > 4 else "")
            lines.append(f"- {_mutation_class_label(mode)}: {summary}")
            lines.append(f"  Stats: {priority or 'None'}")
        return "\n".join(lines)

    def _set_mode_button_text(self, enabled: bool):
        key = "room_optimizer.mode_family" if enabled else "room_optimizer.mode_pair"
        self._mode_toggle_btn.setText(_tr(key))
        self._mode_toggle_btn.setToolTip(_tr("room_optimizer.mode_tooltip"))

    @staticmethod
    def _style_room_action_button(btn: QPushButton, background: str, border: str, hover_background: str):
        btn.setCheckable(False)
        btn.setMinimumWidth(110)
        btn.setStyleSheet(
            "QPushButton { "
            f"background:{background}; color:#efe8d9; border:1px solid {border}; "
            "border-radius:4px; padding:4px 10px; font-size:11px; font-weight:bold; }"
            f"QPushButton:hover {{ background:{hover_background}; }}"
            "QPushButton:pressed { background:#1c1914; }"
        )

    @staticmethod
    def _style_import_planner_button(btn: QPushButton, active: bool = False):
        if active:
            btn.setStyleSheet(
                "QPushButton { background:#38332a; color:#b9d0e2; border:1px solid #4b6d89; "
                "border-radius:4px; padding:6px 12px 6px 10px; font-size:11px; text-align:left; }"
                "QPushButton:hover { background:#6d3b23; color:#efe8d9; }"
            )
        else:
            btn.setStyleSheet(
                "QPushButton { background:#2c2821; color:#b9d0e2; border:1px solid #6d3b23; "
                "border-radius:4px; padding:6px 12px 6px 10px; font-size:11px; text-align:left; }"
                "QPushButton:hover { background:#6d3b23; color:#efe8d9; }"
            )

    def _set_room_action_button_texts(self):
        self._must_breed_action_btn.setText(_tr("bulk.toggle_must_breed"))
        self._must_breed_action_btn.setToolTip(_tr("bulk.toggle_must_breed.tooltip"))
        self._breeding_block_action_btn.setText(_tr("bulk.toggle_breeding_block"))
        self._breeding_block_action_btn.setToolTip(_tr("bulk.toggle_breeding_block.tooltip"))
        self._pin_action_btn.setText(_tr("bulk.toggle_pin", default="Toggle Pin"))
        self._pin_action_btn.setToolTip(_tr("bulk.toggle_pin.tooltip", default="Toggle pin for selected cats"))

    def _current_room_data(self) -> Optional[dict]:
        selected_ranges = self._table.selectedRanges()
        if not selected_ranges:
            return None
        row = selected_ranges[0].topRow()
        room_item = self._table.item(row, 0)
        if room_item is None:
            return None
        data = room_item.data(Qt.UserRole)
        return data if isinstance(data, dict) else None

    def _room_cats_from_data(self, data: Optional[dict]) -> list[Cat]:
        if not data:
            return []
        cat_keys: list[int] = []
        for key in data.get("cat_keys", []) or []:
            try:
                cat_keys.append(int(key))
            except (TypeError, ValueError):
                continue
        if not cat_keys and data.get("room") == "Excluded":
            for row in data.get("excluded_cat_rows", []) or []:
                try:
                    cat_keys.append(int(row.get("db_key")))
                except (TypeError, ValueError):
                    continue
        if not cat_keys:
            wanted_names = {
                str(name).split(" (", 1)[0]
                for name in (data.get("cats", []) or [])
                if name
            }
            if not wanted_names:
                return []
            return [cat for cat in self._cats if cat.name in wanted_names]
        lookup = getattr(self, "_cat_lookup", None) or {cat.db_key: cat for cat in self._cats}
        seen: set[int] = set()
        cats: list[Cat] = []
        for key in cat_keys:
            if key in seen:
                continue
            seen.add(key)
            cat = lookup.get(key)
            if cat is not None:
                cats.append(cat)
        return cats

    def _refresh_main_model(self):
        mw = self.window()
        source_model = getattr(mw, "_source_model", None)
        if source_model is None or source_model.rowCount() == 0:
            return
        top_left = source_model.index(0, COL_BL)
        bottom_right = source_model.index(max(0, source_model.rowCount() - 1), COL_PIN)
        source_model.dataChanged.emit(
            top_left,
            bottom_right,
            [Qt.DisplayRole, Qt.CheckStateRole, Qt.ToolTipRole],
        )
        source_model.blacklistChanged.emit()

    def _apply_room_action(self, action: str):
        cats = self._room_cats_from_data(self._current_room_data())
        mw = self.window()
        status_bar = mw.statusBar() if hasattr(mw, "statusBar") else None
        if not cats:
            if status_bar is not None:
                status_bar.showMessage("Select a room first, then click a room action.")
            return

        changed = 0
        for cat in cats:
            if action == "must_breed":
                cat.must_breed = not cat.must_breed
                if cat.must_breed:
                    cat.is_blacklisted = False
            elif action == "breeding_block":
                cat.is_blacklisted = not cat.is_blacklisted
                if cat.is_blacklisted:
                    cat.must_breed = False
            elif action == "pin":
                cat.is_pinned = not cat.is_pinned
            changed += 1

        self._refresh_main_model()
        self._refresh_room_action_buttons()

        if action == "must_breed":
            if status_bar is not None:
                status_bar.showMessage(_tr("bulk.status.toggled_must_breed", default="Toggled must breed for {count} selected cats", count=changed))
        elif action == "breeding_block":
            if status_bar is not None:
                status_bar.showMessage(_tr("bulk.status.toggled_breeding_block", default="Toggled breeding block for {count} selected cats", count=changed))
        else:
            if status_bar is not None:
                status_bar.showMessage(_tr("bulk.status.toggled_pin", default="Toggled pin for {count} selected cats", count=changed))

    def _refresh_room_action_buttons(self):
        cats = self._room_cats_from_data(self._current_room_data())
        enabled = bool(cats)
        for btn in (self._must_breed_action_btn, self._breeding_block_action_btn, self._pin_action_btn):
            btn.setEnabled(enabled)
