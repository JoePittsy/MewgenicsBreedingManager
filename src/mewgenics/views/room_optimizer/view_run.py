"""RoomOptimizerView mixin: Starting and cancelling the background optimizer worker."""

from mewgenics.utils.localization import _tr
from mewgenics.utils.optimizer_settings import (
    _saved_optimizer_search_temperature, _saved_optimizer_search_neighbors,
)
from mewgenics.workers.optimizer_worker import RoomOptimizerWorker


class _RoomOptimizerRunMixin:
    """Starting and cancelling the background optimizer worker."""

    def _calculate_optimal_distribution(self, use_sa: bool = False):
        """Kick off background optimizer worker."""
        self._pending_cache_recalc = False
        if self._optimizer_worker is not None and self._optimizer_worker.isRunning():
            return  # already running

        min_stats = 0
        try:
            if self._min_stats_input.text().strip():
                min_stats = int(self._min_stats_input.text().strip())
        except ValueError:
            pass

        max_risk = 10.0
        try:
            if self._max_risk_input.text().strip():
                max_risk = float(self._max_risk_input.text().strip())
        except ValueError:
            pass

        sa_temperature = _saved_optimizer_search_temperature()
        sa_neighbors = _saved_optimizer_search_neighbors()
        maximize_throughput = bool(self._maximize_throughput_checkbox.isChecked()) if hasattr(self, "_maximize_throughput_checkbox") else False
        ignore_stat_priority = bool(self._ignore_stat_priority_checkbox.isChecked()) if hasattr(self, "_ignore_stat_priority_checkbox") else False
        send_kittens_to_fallback = bool(self._send_kittens_checkbox.isChecked()) if hasattr(self, "_send_kittens_checkbox") else False
        avoid_trait_loss = bool(self._avoid_trait_loss_checkbox.isChecked()) if hasattr(self, "_avoid_trait_loss_checkbox") else False
        mode_family = self._mode_toggle_btn.isChecked()

        params = {
            "min_stats": min_stats,
            "max_risk": max_risk,
            "minimize_variance": self._minimize_variance_checkbox.isChecked(),
            "avoid_lovers": self._avoid_lovers_checkbox.isChecked(),
            "prefer_low_aggression": self._prefer_low_aggression_checkbox.isChecked(),
            "prefer_high_libido": self._prefer_high_libido_checkbox.isChecked(),
            "maximize_throughput": maximize_throughput and not mode_family,
            "ignore_stat_priority": ignore_stat_priority,
            "send_kittens_to_fallback": send_kittens_to_fallback,
            "avoid_trait_loss": avoid_trait_loss,
            "sa_temperature": sa_temperature,
            "sa_neighbors": sa_neighbors,
            "mode_family": mode_family,
            "use_sa": use_sa,
            "planner_traits": list(self._planner_traits),
            "mode_profiles": self._planner_mode_profiles,
            "available_rooms": list(getattr(self, "_available_rooms", [])),
            "room_config": self._room_priority_panel.get_config(),
            "room_stats": dict(self._room_summaries),
        }
        self._save_session_state(has_run=True, use_sa=use_sa)

        self._optimize_btn.setEnabled(False)
        self._cancel_btn.setVisible(True)
        self._summary.setText(_tr("room_optimizer.status.calculating"))

        worker = RoomOptimizerWorker(
            self._cats,
            getattr(self, "_excluded_keys", set()),
            self._cache,
            params,
            parent=self,
        )
        worker.finished.connect(self._on_optimizer_result)
        self._optimizer_worker = worker
        worker.start()

    def _cancel_optimization(self):
        """Request cancellation of the running optimizer worker."""
        if self._optimizer_worker is not None and self._optimizer_worker.isRunning():
            self._optimizer_worker.requestInterruption()
            self._summary.setText(_tr("room_optimizer.status.cancelling", default="Cancelling…"))
            self._cancel_btn.setEnabled(False)
