"""Session-state persistence for MutationDisorderPlannerView."""

from mewgenics.theme import set_role
from mewgenics.utils.localization import _tr
from mewgenics.utils.cat_analysis import _cat_uid
from mewgenics.utils.planner_state import (
    MUTATION_CLASS_MODES, _load_planner_state_value, _normalize_mutation_mode_profiles,
    _save_planner_state_value,
)


class _MutationPlannerSessionMixin:
    """Session state save/restore and reset-to-defaults."""

    def _session_state_payload(self) -> dict:
        state = dict(self._session_state) if isinstance(self._session_state, dict) else {}
        selected_pair_uids = [_cat_uid(cat) for cat in self._selected_pair if _cat_uid(cat)]
        current_trait = self._trait_combo.currentData()
        mode_profiles = self.get_mode_profiles()
        state.update({
            "room": self._room_combo.currentData() or "",
            "stim": int(self._stim_spin.value()),
            "search": self._trait_search.text(),
            "trait_data": list(current_trait) if isinstance(current_trait, tuple) else None,
            "selected_mode": self._selected_mode,
            "mode_profiles": mode_profiles,
            "selected_traits": [dict(t) for t in mode_profiles.get(self._selected_mode, {}).get("traits", [])],
            "selected_pair_uids": selected_pair_uids if len(selected_pair_uids) == 2 else [],
            "last_mode": state.get("last_mode", "none"),
        })
        if state["selected_traits"]:
            state["last_mode"] = "multi"
        elif state["selected_pair_uids"]:
            state["last_mode"] = "pair"
        elif state["trait_data"] is not None:
            state["last_mode"] = "single"
        return state

    def _save_session_state(self):
        if getattr(self, "_restoring_session_state", False):
            return
        self._session_state = self._session_state_payload()
        _save_planner_state_value("mutation_planner_state", self._session_state, self._save_path)

    def _restore_session_state(self):
        state = _load_planner_state_value("mutation_planner_state", {}, self._save_path)
        if not isinstance(state, dict):
            state = {}
        self._session_state = state
        self._restoring_session_state = True
        try:
            room_value = str(state.get("room", "") or "")
            idx = self._room_combo.findData(room_value)
            self._room_combo.setCurrentIndex(idx if idx >= 0 else 0)

            self._stim_spin.setValue(int(state.get("stim", 10) or 10))

            selected_mode = str(state.get("selected_mode", "best_pairs") or "best_pairs").strip().lower()
            if selected_mode not in MUTATION_CLASS_MODES:
                selected_mode = "best_pairs"
            self._selected_mode = selected_mode
            self._mode_profiles = _normalize_mutation_mode_profiles(
                state.get("mode_profiles", {}),
                legacy_traits=state.get("selected_traits", []),
            )
            self._sync_selected_traits_reference()
            self._refresh_selected_traits_metadata()
            self._refresh_mode_combo_label()
            self._rebuild_traits_list()

            trait_data = state.get("trait_data")
            if isinstance(trait_data, (list, tuple)) and len(trait_data) == 2:
                restored_trait = (str(trait_data[0]), str(trait_data[1]).strip().lower())
                for i in range(self._trait_combo.count()):
                    if self._trait_combo.itemData(i) == restored_trait:
                        self._trait_combo.setCurrentIndex(i)
                        break

            pair_uids = state.get("selected_pair_uids", [])
            if isinstance(pair_uids, list) and len(pair_uids) == 2:
                uid_map = {_cat_uid(cat): cat for cat in self._cats}
                pair_cats = [uid_map.get(str(uid).strip().lower()) for uid in pair_uids]
                if all(pair_cats):
                    self._selected_pair = [pair_cats[0], pair_cats[1]]
        finally:
            self._restoring_session_state = False

        current_trait = self._trait_combo.currentData()
        if state.get("has_multi_trait_results") and self._selected_traits and self._alive_cats:
            self._on_find_best_pairs()
        elif isinstance(current_trait, tuple):
            self._activate_trait_filter(current_trait, source="combo")
        else:
            self._clear_outcome_panel()
        self._notify_traits_changed()

    def reset_to_defaults(self):
        """Restore the mutation planner to its default room, search, and layout state.

        Preserves selected traits and mode profiles so the user does not lose
        their trait selections.
        """
        self._session_state = {}
        self._restoring_session_state = True
        try:
            self._refresh_mode_combo_label()
            if self._room_combo.count():
                self._room_combo.setCurrentIndex(0)
            self._stim_spin.setValue(10)
            self._trait_search.setText("")
            self._selected_pair.clear()
            self._active_trait_data = None
            self._browse_trait_datas = []
            self._pair_label.setText(_tr("mutation_planner.pair_hint"))
            set_role(self._pair_label, "muted")
            if self._trait_combo.count():
                self._trait_combo.setCurrentIndex(0)
            self._cat_table.clearSelection()
            if hasattr(self, "_trait_table"):
                self._trait_table.clearSelection()
            self._update_trait_detail_panel(None)
            self._clear_outcome_panel()
            self._rebuild_traits_list()
            if hasattr(self, "_splitter"):
                self._splitter.setSizes([500, 500])
            if hasattr(self, "_right_splitter"):
                self._right_splitter.setSizes([260, 180, 360])
        finally:
            self._restoring_session_state = False
        self.retranslate_ui()
        self._refresh_table()
        self._notify_traits_changed()
        self._save_session_state()
