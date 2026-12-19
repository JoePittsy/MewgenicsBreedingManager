"""RoomOptimizerView mixin: Mutation Planner integration (imported traits, class stat priorities)."""

from mewgenics.utils.localization import _tr
from mewgenics.utils.planner_state import (
    MUTATION_CLASS_MODES, _load_planner_state_value, _save_planner_state_value,
    _normalize_mutation_mode_profiles,
)


class _RoomOptimizerPlannerMixin:
    """Mutation Planner integration (imported traits, class stat priorities)."""

    def _persist_mode_profiles_fallback(self):
        if not self._save_path:
            return
        state = _load_planner_state_value("mutation_planner_state", {}, self._save_path)
        if not isinstance(state, dict):
            state = {}
        state["selected_mode"] = self._planner_selected_mode
        state["mode_profiles"] = self._planner_mode_profiles
        state["selected_traits"] = list(
            (self._planner_mode_profiles.get(self._planner_selected_mode, {}) or {}).get("traits", []) or []
        )
        _save_planner_state_value("mutation_planner_state", state, self._save_path)

    def _on_optimizer_stat_priority_changed(self, mode: str, order: list[str]):
        mode_key = str(mode or "").strip().lower()
        if mode_key not in MUTATION_CLASS_MODES:
            return
        self._planner_mode_profiles = _normalize_mutation_mode_profiles(self._planner_mode_profiles)
        self._planner_mode_profiles.setdefault(mode_key, {})["stat_priority"] = list(order)
        if self._planner_view is not None and hasattr(self._planner_view, "set_stat_priority_for_mode"):
            self._planner_view.set_stat_priority_for_mode(mode_key, order, save=True, notify=True)
        else:
            self._persist_mode_profiles_fallback()
            if self.isVisible() and self._session_state.get("has_run") and len([c for c in self._cats if c.status != "Gone"]) >= 2:
                self._calculate_optimal_distribution(use_sa=bool(self._session_state.get("use_sa", False)))

    def _on_planner_traits_changed(self):
        self._planner_traits = self._planner_view.get_selected_traits() if self._planner_view is not None else []
        mode_profiles = {}
        if self._planner_view is not None and hasattr(self._planner_view, "get_mode_profiles"):
            mode_profiles = self._planner_view.get_mode_profiles()
        selected_mode = "best_pairs"
        if self._planner_view is not None and hasattr(self._planner_view, "get_selected_mode"):
            try:
                selected_mode = str(self._planner_view.get_selected_mode() or "best_pairs").strip().lower()
            except Exception:
                selected_mode = "best_pairs"
        self._planner_selected_mode = selected_mode if selected_mode in MUTATION_CLASS_MODES else "best_pairs"
        self._planner_mode_profiles = _normalize_mutation_mode_profiles(mode_profiles, legacy_traits=self._planner_traits)
        if hasattr(self, "_details_pane") and self._details_pane is not None:
            self._details_pane.set_mode_profiles(self._planner_mode_profiles)
        if hasattr(self, "_stat_priorities_tab") and self._stat_priorities_tab is not None:
            self._stat_priorities_tab.refresh_profiles(self._planner_mode_profiles, selected_mode=self._planner_selected_mode)
        if self._planner_mode_profiles_total_traits(self._planner_mode_profiles) <= 0:
            self._import_planner_btn.setText(_tr("room_optimizer.import_none", default="No Mutations Imported"))
            self._import_planner_btn.setToolTip(self._import_planner_button_tooltip())
            self._style_import_planner_button(self._import_planner_btn, active=False)
            return
        self._import_from_planner()

    def _import_planner_button_tooltip(self) -> str:
        return self._planner_mode_profiles_tooltip(
            self._planner_mode_profiles,
            self._planner_selected_mode,
            empty_text=_tr("room_optimizer.import_none_tooltip"),
        )

    def _import_from_planner(self):
        if self._planner_view is None:
            return
        self._planner_traits = self._planner_view.get_selected_traits()
        if hasattr(self._planner_view, "get_mode_profiles"):
            self._planner_mode_profiles = _normalize_mutation_mode_profiles(
                self._planner_view.get_mode_profiles(),
                legacy_traits=self._planner_traits,
            )
            if hasattr(self, "_details_pane") and self._details_pane is not None:
                self._details_pane.set_mode_profiles(self._planner_mode_profiles)
        if hasattr(self._planner_view, "get_selected_mode"):
            try:
                mode = str(self._planner_view.get_selected_mode() or "best_pairs").strip().lower()
                self._planner_selected_mode = mode if mode in MUTATION_CLASS_MODES else "best_pairs"
            except Exception:
                self._planner_selected_mode = "best_pairs"
        if self._planner_mode_profiles_total_traits(self._planner_mode_profiles) <= 0:
            self._import_planner_btn.setText(_tr("room_optimizer.import_none", default="No Mutations Imported"))
            self._import_planner_btn.setToolTip(self._import_planner_button_tooltip())
            self._style_import_planner_button(self._import_planner_btn, active=False)
            return
        summary = self._planner_mode_profiles_summary(self._planner_mode_profiles, self._planner_selected_mode)
        self._import_planner_btn.setText(_tr("room_optimizer.imported", summary=summary))
        self._import_planner_btn.setToolTip(self._import_planner_button_tooltip())
        self._style_import_planner_button(self._import_planner_btn, active=True)
