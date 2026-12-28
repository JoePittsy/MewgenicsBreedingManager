"""RoomOptimizerView mixin: Session-state persistence, cached results and reset to defaults."""

from typing import Optional

from save_parser import Cat
from mewgenics.utils.optimizer_settings import _save_room_priority_config
from mewgenics.utils.planner_state import (
    MUTATION_CLASS_MODES, _active_cat_fingerprint, _load_planner_state_value,
    _save_planner_state_value, _normalize_mutation_mode_profiles,
)


class _RoomOptimizerSessionMixin:
    """Session-state persistence, cached results and reset to defaults."""

    def _session_state_payload(self, *, has_run: Optional[bool] = None, use_sa: Optional[bool] = None) -> dict:
        state = dict(self._session_state) if isinstance(self._session_state, dict) else {}
        state.update({
            "min_stats": self._min_stats_input.text().strip(),
            "max_risk": self._max_risk_input.text().strip(),
            "mode_family": bool(self._mode_toggle_btn.isChecked()),
            "minimize_variance": bool(self._minimize_variance_checkbox.isChecked()),
            "avoid_lovers": bool(self._avoid_lovers_checkbox.isChecked()),
            "prefer_low_aggression": bool(self._prefer_low_aggression_checkbox.isChecked()),
            "prefer_high_libido": bool(self._prefer_high_libido_checkbox.isChecked()),
            "maximize_throughput": bool(self._maximize_throughput_checkbox.isChecked()),
            "ignore_stat_priority": bool(self._ignore_stat_priority_checkbox.isChecked()),
            "send_kittens_to_fallback": bool(self._send_kittens_checkbox.isChecked()) if hasattr(self, "_send_kittens_checkbox") else False,
            "avoid_trait_loss": bool(self._avoid_trait_loss_checkbox.isChecked()) if hasattr(self, "_avoid_trait_loss_checkbox") else False,
            "bottom_tab_index": int(self._bottom_tabs.currentIndex()) if hasattr(self, "_bottom_tabs") else 2,
        })
        if use_sa is not None:
            state["use_sa"] = bool(use_sa)
        else:
            state["use_sa"] = bool(state.get("use_sa", False))
        if has_run is not None:
            state["has_run"] = bool(has_run)
        else:
            state["has_run"] = bool(state.get("has_run", False))
        return state

    def _save_session_state(self, *, has_run: Optional[bool] = None, use_sa: Optional[bool] = None):
        if getattr(self, "_restoring_session_state", False):
            return
        self._session_state = self._session_state_payload(has_run=has_run, use_sa=use_sa)
        _save_planner_state_value("room_optimizer_state", self._session_state, self._save_path)

    # ── Result caching ──────────────────────────────────────────────────

    @staticmethod
    def _cats_fingerprint(cats: list[Cat]) -> str:
        return _active_cat_fingerprint(cats)

    def _save_cached_results(self, result: dict):
        if not self._save_path:
            return
        payload = {
            "fingerprint": self._cats_fingerprint(self._cats),
            "result": result,
        }
        _save_planner_state_value("room_optimizer_results", payload, self._save_path)

    def _load_cached_results(self) -> Optional[dict]:
        if not self._save_path or not self._cats:
            return None
        payload = _load_planner_state_value("room_optimizer_results", None, self._save_path)
        if not isinstance(payload, dict):
            return None
        if payload.get("fingerprint") != self._cats_fingerprint(self._cats):
            return None
        result = payload.get("result")
        return result if isinstance(result, dict) and "room_rows" in result else None

    def _clear_cached_results(self):
        if self._save_path:
            _save_planner_state_value("room_optimizer_results", None, self._save_path)

    def _restore_session_state(self):
        state = _load_planner_state_value("room_optimizer_state", {}, self._save_path)
        if not isinstance(state, dict):
            state = {}
        self._session_state = state
        self._restoring_session_state = True
        try:
            self._min_stats_input.setText(str(state.get("min_stats", "") or ""))
            self._max_risk_input.setText(str(state.get("max_risk", "") or ""))
            mode_family = bool(state.get("mode_family", False))
            self._mode_toggle_btn.setChecked(mode_family)
            if not mode_family:
                self._minimize_variance_checkbox.setChecked(bool(state.get("minimize_variance", self._minimize_variance_checkbox.isChecked())))
            else:
                self._minimize_variance_checkbox.setChecked(False)
            self._avoid_lovers_checkbox.setChecked(bool(state.get("avoid_lovers", self._avoid_lovers_checkbox.isChecked())))
            self._prefer_low_aggression_checkbox.setChecked(bool(state.get("prefer_low_aggression", self._prefer_low_aggression_checkbox.isChecked())))
            self._prefer_high_libido_checkbox.setChecked(bool(state.get("prefer_high_libido", self._prefer_high_libido_checkbox.isChecked())))
            self._maximize_throughput_checkbox.setChecked(bool(state.get("maximize_throughput", self._maximize_throughput_checkbox.isChecked())))
            self._ignore_stat_priority_checkbox.setChecked(bool(state.get("ignore_stat_priority", self._ignore_stat_priority_checkbox.isChecked())))
            if hasattr(self, "_send_kittens_checkbox"):
                self._send_kittens_checkbox.setChecked(bool(state.get("send_kittens_to_fallback", self._send_kittens_checkbox.isChecked())))
            if hasattr(self, "_avoid_trait_loss_checkbox"):
                self._avoid_trait_loss_checkbox.setChecked(bool(state.get("avoid_trait_loss", self._avoid_trait_loss_checkbox.isChecked())))
            self._deep_optimize_btn.setChecked(bool(state.get("use_sa", False)))
            if hasattr(self, "_bottom_tabs"):
                tab_index = state.get("bottom_tab_index", self._bottom_tabs.currentIndex())
                try:
                    self._bottom_tabs.setCurrentIndex(max(0, min(self._bottom_tabs.count() - 1, int(tab_index))))
                except (TypeError, ValueError):
                    self._bottom_tabs.setCurrentIndex(3)
        finally:
            self._restoring_session_state = False
        if self._save_path is not None:
            # Make the restored state durable immediately once we're bound to a save.
            self._save_session_state()
            _save_room_priority_config(self._room_priority_panel.get_config(), self._save_path)
        if self._planner_view is not None:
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
        return bool(state.get("has_run", False))

    def reset_to_defaults(self):
        """Restore the room optimizer controls to their built-in defaults."""
        self._session_state = {}
        self._restoring_session_state = True
        try:
            self._min_stats_input.setText("")
            self._max_risk_input.setText("")
            self._mode_toggle_btn.setChecked(False)
            self._minimize_variance_checkbox.setChecked(True)
            self._avoid_lovers_checkbox.setChecked(True)
            self._prefer_low_aggression_checkbox.setChecked(True)
            self._prefer_high_libido_checkbox.setChecked(True)
            self._maximize_throughput_checkbox.setChecked(False)
            self._ignore_stat_priority_checkbox.setChecked(False)
            if hasattr(self, "_send_kittens_checkbox"):
                self._send_kittens_checkbox.setChecked(False)
            if hasattr(self, "_avoid_trait_loss_checkbox"):
                self._avoid_trait_loss_checkbox.setChecked(False)
            self._deep_optimize_btn.setChecked(False)
            if hasattr(self, "_bottom_tabs"):
                self._bottom_tabs.setCurrentIndex(3)
            self._room_priority_panel.reset_to_defaults()
        finally:
            self._restoring_session_state = False
        self._pending_initial_restore_run = False
        self.retranslate_ui()
        self._save_session_state(has_run=False, use_sa=False)
