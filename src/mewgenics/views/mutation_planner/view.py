"""MutationDisorderPlannerView: plan breeding around mutations, disorders and passives."""
from typing import Optional, Sequence

from PySide6.QtWidgets import QWidget
from PySide6.QtCore import Signal

from save_parser import Cat, STAT_NAMES

from mewgenics.utils.localization import _tr, ROOM_DISPLAY
from mewgenics.utils.planner_state import (
    DEFAULT_MUTATION_CLASS_STAT_PRIORITY, MUTATION_CLASS_MODES,
    _default_mutation_mode_profiles, _load_planner_state_value,
    _normalize_mutation_traits, _normalize_mutation_mode_profiles,
    _normalize_stat_priority,
)

from .summary_dialog import _MutationClassSummaryDialog
from .ui import _MutationPlannerUiMixin
from .traits import _MutationPlannerTraitsMixin
from .planning import _MutationPlannerPlanningMixin
from .session import _MutationPlannerSessionMixin
from .outcome import _MutationPlannerOutcomeMixin


class MutationDisorderPlannerView(
    _MutationPlannerUiMixin,
    _MutationPlannerTraitsMixin,
    _MutationPlannerPlanningMixin,
    _MutationPlannerSessionMixin,
    _MutationPlannerOutcomeMixin,
    QWidget,
):
    """View for planning breeding around specific mutations, disorders, and passives."""

    traitsChanged = Signal()

    def __init__(self, parent=None):
        super().__init__(parent)
        self.setStyleSheet(
            "QWidget { background:#100e0b; }"
            "QLabel { color:#cfc6b4; }"
            "QTableWidget { background:#16140f; color:#efe8d9; border:1px solid #2c2821; }"
            "QHeaderView::section { background:#1c1914; color:#82a9c8; border:none; padding:4px; font-weight:bold; }"
            "QPushButton { background:#1c1914; color:#a0968a; border:1px solid #2c2821; "
            "border-radius:4px; padding:6px 12px; font-size:11px; }"
            "QPushButton:hover { background:#2c2821; color:#efe8d9; }"
        )
        self._cats: list[Cat] = []
        self._alive_cats: list[Cat] = []
        self._selected_pair: list[Cat] = []
        self._selected_mode = "best_pairs"
        self._mode_profiles: dict[str, dict] = _default_mutation_mode_profiles()
        self._selected_traits: list[dict] = self._mode_profiles[self._selected_mode]["traits"]  # active profile alias
        self._active_trait_data: tuple[str, str] | None = None
        self._browse_trait_datas: list[tuple[str, str]] = []
        self._trait_catalog: list[dict] = []
        self._navigate_to_cat_callback = None
        self._save_path: Optional[str] = None
        self._session_state: dict = _load_planner_state_value("mutation_planner_state", {})
        self._restoring_session_state = False
        self._suppress_traits_changed = False
        self._syncing_trait_selection = False
        self._build_ui()

    def _notify_traits_changed(self):
        if getattr(self, "_suppress_traits_changed", False):
            return
        self.traitsChanged.emit()

    def _active_mode_profile(self) -> dict:
        profile = self._mode_profiles.get(self._selected_mode)
        if not isinstance(profile, dict):
            self._mode_profiles[self._selected_mode] = {
                "traits": [],
                "stat_priority": list(DEFAULT_MUTATION_CLASS_STAT_PRIORITY.get(self._selected_mode, STAT_NAMES)),
            }
            profile = self._mode_profiles[self._selected_mode]
        profile.setdefault("traits", [])
        profile.setdefault("stat_priority", list(DEFAULT_MUTATION_CLASS_STAT_PRIORITY.get(self._selected_mode, STAT_NAMES)))
        return profile

    def _sync_selected_traits_reference(self):
        self._selected_traits = self._active_mode_profile()["traits"]

    def _active_stat_priority(self) -> list[str]:
        profile = self._active_mode_profile()
        profile["stat_priority"] = _normalize_stat_priority(profile.get("stat_priority", []), fallback_mode=self._selected_mode)
        return profile["stat_priority"]

    def _set_active_stat_priority(self, order: Sequence[str]):
        self._active_mode_profile()["stat_priority"] = _normalize_stat_priority(order, fallback_mode=self._selected_mode)

    def _set_active_mode_traits(self, traits) -> list[dict]:
        profile = self._active_mode_profile()
        profile["traits"] = _normalize_mutation_traits(traits)
        self._sync_selected_traits_reference()
        self._refresh_selected_traits_metadata(active_only=True)
        return self._selected_traits

    def get_selected_mode(self) -> str:
        return self._selected_mode

    def get_mode_profiles(self) -> dict[str, dict]:
        profiles = _normalize_mutation_mode_profiles(self._mode_profiles, legacy_traits=self._selected_traits)
        has_traits = any(profiles.get(mode, {}).get("traits") for mode in MUTATION_CLASS_MODES)
        if has_traits:
            return profiles
        state = self._session_state if isinstance(self._session_state, dict) else {}
        return _normalize_mutation_mode_profiles(
            state.get("mode_profiles", {}),
            legacy_traits=state.get("selected_traits", []),
        )

    def get_traits_for_mode(self, mode: str) -> list[dict]:
        profiles = self.get_mode_profiles()
        return [dict(t) for t in profiles.get(str(mode or "").strip().lower(), {}).get("traits", [])]

    def get_stat_priority_for_mode(self, mode: str) -> list[str]:
        profiles = self.get_mode_profiles()
        return list(profiles.get(str(mode or "").strip().lower(), {}).get("stat_priority", []))

    def set_stat_priority_for_mode(self, mode: str, order: Sequence[str], *, save: bool = True, notify: bool = True):
        mode_key = str(mode or "").strip().lower()
        if mode_key not in MUTATION_CLASS_MODES:
            return
        profile = self._mode_profiles.setdefault(mode_key, {
            "traits": [],
            "stat_priority": list(DEFAULT_MUTATION_CLASS_STAT_PRIORITY.get(mode_key, STAT_NAMES)),
        })
        profile["stat_priority"] = _normalize_stat_priority(order, fallback_mode=mode_key)
        if save:
            self._save_session_state()
        if notify:
            self._notify_traits_changed()

    def retranslate_ui(self):
        self._title.setText(_tr("mutation_planner.title"))
        self._mode_label.setText("Tree:")
        self._show_tree_summary_btn.setText("View Trees")
        self._room_label.setText(_tr("mutation_planner.room"))
        self._stimulation_label.setText(_tr("mutation_planner.stimulation"))
        self._target_trait_label.setText(_tr("mutation_planner.target_trait"))
        self._trait_search.setPlaceholderText(_tr("mutation_planner.search_placeholder"))
        self._deselect_traits_btn.setText(_tr("mutation_planner.deselect_traits", default="Deselect"))
        self._add_trait_btn.setText(_tr("mutation_planner.add_trait", default="Add Desired"))
        self._add_undesired_btn.setText(_tr("mutation_planner.add_undesired", default="Add Undesired"))
        self._remove_trait_btn.setText(_tr("mutation_planner.remove_selected_trait", default="Remove Trait"))
        self._traits_title.setText(_tr("mutation_planner.selected_traits"))
        self._clear_traits_btn.setText(_tr("mutation_planner.clear_all"))
        self._find_pairs_btn.setText(_tr("mutation_planner.find_best_pairs"))
        self._traits_empty_label.setText(_tr("mutation_planner.no_traits_selected"))
        self._refresh_mode_combo_label()
        if self._active_trait_data:
            self._update_trait_detail_panel(self._active_trait_data)
        else:
            self._trait_detail_title.setText(_tr("mutation_planner.target_trait"))
            self._trait_detail_meta.setText(_tr("mutation_planner.no_traits_selected"))
            self._trait_detail_desc.setText(_tr("mutation_planner.no_traits_selected"))
        if len(self._selected_pair) < 2:
            self._pair_label.setText(_tr("mutation_planner.pair_hint"))
            self._pair_label.setStyleSheet("color:#756d61; font-size:11px;")
        if hasattr(self, "_trait_table"):
            self._trait_table.setHorizontalHeaderLabels([
                "Sel",
                "Trait",
                "Type",
                "Cats",
                "Description",
            ])
        self._cat_table.setHorizontalHeaderLabels([
            _tr("mutation_planner.table.name"),
            _tr("mutation_planner.table.gender"),
            _tr("mutation_planner.table.age"),
            _tr("mutation_planner.table.sum"),
            _tr("mutation_planner.table.mutations"),
            _tr("mutation_planner.table.passives_disorders"),
            _tr("mutation_planner.table.abilities"),
        ])

    def set_cats(self, cats: list[Cat]):
        self._cats = cats
        self._alive_cats = [cat for cat in cats if cat.status != "Gone"]
        self._selected_pair.clear()
        self._populate_room_filter()
        self._populate_trait_combo()
        self._refresh_table()
        self._restore_session_state()
        self._refresh_trait_table_name_styles()

    def set_navigate_to_cat_callback(self, callback):
        self._navigate_to_cat_callback = callback

    def _refresh_mode_combo_label(self):
        if hasattr(self, "_mode_combo"):
            idx = self._mode_combo.findData(self._selected_mode)
            if idx >= 0 and self._mode_combo.currentIndex() != idx:
                self._mode_combo.blockSignals(True)
                self._mode_combo.setCurrentIndex(idx)
                self._mode_combo.blockSignals(False)

    def _on_mode_changed(self, _index: int):
        mode = self._mode_combo.currentData() if hasattr(self, "_mode_combo") else None
        mode = str(mode or "best_pairs").strip().lower()
        if mode not in MUTATION_CLASS_MODES or mode == self._selected_mode:
            return
        self._selected_mode = mode
        self._sync_selected_traits_reference()
        self._rebuild_traits_list()
        self._refresh_trait_table_name_styles()
        self._refresh_table()
        self._clear_outcome_panel()
        self._save_session_state()
        self._notify_traits_changed()

    def _open_tree_summary_dialog(self):
        dialog = _MutationClassSummaryDialog(self.get_mode_profiles(), self)
        dialog.exec()

    def save_session_state(self):
        self._save_session_state()

    def set_save_path(self, save_path: Optional[str], *, refresh_existing: bool = True, notify: bool = True):
        self._save_path = save_path
        if refresh_existing and self._cats:
            self.set_cats(self._cats)
            return
        self._suppress_traits_changed = not notify
        try:
            self._restore_session_state()
            self._refresh_trait_table_name_styles()
        finally:
            self._suppress_traits_changed = False

    def _populate_room_filter(self):
        self._room_combo.blockSignals(True)
        self._room_combo.clear()
        self._room_combo.addItem(_tr("mutation_planner.all_cats"), "")
        rooms: dict[str, str] = {}
        for cat in self._alive_cats:
            if not cat.room or cat.room == "Adventure":
                continue
            if cat.room not in rooms:
                rooms[cat.room] = ROOM_DISPLAY.get(cat.room, cat.room)
        for raw, display in sorted(rooms.items(), key=lambda kv: kv[1]):
            self._room_combo.addItem(display, raw)
        self._room_combo.blockSignals(False)

    def get_selected_traits(self) -> list[dict]:
        """Return current selected traits with weights (for export to room optimizer)."""
        source = self.get_traits_for_mode(self._selected_mode)
        if source:
            return source
        state = self._session_state if isinstance(self._session_state, dict) else {}
        selected_mode = str(state.get("selected_mode", self._selected_mode) or self._selected_mode).strip().lower()
        mode_profiles = _normalize_mutation_mode_profiles(
            state.get("mode_profiles", {}),
            legacy_traits=state.get("selected_traits", []),
        )
        return [dict(t) for t in mode_profiles.get(selected_mode, {}).get("traits", [])]
