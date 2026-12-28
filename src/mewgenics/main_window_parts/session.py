"""MainWindow mixin: Session/UI-state persistence and window lifecycle events."""
from error_logging import log_suppressed
from PySide6.QtWidgets import QMessageBox
from PySide6.QtCore import Qt
from mewgenics.utils.config import (
    _set_room_optimizer_auto_recalc, _set_manual_scoring_auto_calc, _save_splitter_state,
    _set_total_stats_display, _set_stat_icon_mode, _save_window_geometry,
)
from mewgenics.utils.localization import _tr
from mewgenics.utils.optimizer_settings import (
    _OPTIMIZER_SEARCH_DEFAULTS, _save_optimizer_search_settings, _save_room_priority_config,
)


class SessionMixin:
    """Session/UI-state persistence and window lifecycle events."""

    def _flush_persistent_view_state(self):
        """Persist planner-style view state before the app shuts down."""
        if self._room_optimizer_view is not None:
            self._room_optimizer_view.save_session_state()
            _save_room_priority_config(self._room_optimizer_view.get_room_config(), self._room_optimizer_view.save_path)
        if self._perfect_planner_view is not None:
            self._perfect_planner_view.save_session_state()
        if self._mutation_planner_view is not None:
            self._mutation_planner_view.save_session_state()
        if self._furniture_view is not None:
            self._furniture_view.save_session_state()
        if self._manual_scoring_view is not None:
            self._manual_scoring_view.save_session_state()
        _bp_view = getattr(self, "_breed_priority_view", None)
        if _bp_view is not None:
            try:
                _bp_view.save_session_state()
            except Exception:
                log_suppressed()
        if self._trait_ratings is not None:
            self._trait_ratings.save()

    def closeEvent(self, event):
        try:
            _save_window_geometry(self.saveGeometry().toBase64().data().decode("ascii"))
        except Exception:
            log_suppressed()
        self._flush_persistent_view_state()
        if getattr(self, "_assistant_view", None) is not None:
            self._assistant_view.new_chat()  # ends the Claude session
        # Stop background workers so they don't fire signals into a
        # half-destroyed widget tree during shutdown.
        self._retire_worker(self._save_load_worker)
        self._save_load_worker = None
        self._retire_worker(self._cache_worker)
        self._cache_worker = None
        self._retire_worker(self._quick_refresh_worker)
        self._quick_refresh_worker = None
        super().closeEvent(event)

    def showEvent(self, event):
        super().showEvent(event)
        handle = self.windowHandle()
        if handle is not None and handle is not self._nav_filter_window:
            handle.installEventFilter(self)
            self._nav_filter_window = handle
        # The startup prompt + What's New dialog used to fire from showEvent,
        # but that runs while the save is still loading — the splash screen
        # stays parked behind the modal guide because startup_save_load_finished
        # hasn't fired yet.  Defer to after the save load signal so the splash
        # closes first, then the prompt appears over the fully populated app.
        if not self._startup_dialogs_shown:
            self.startup_save_load_finished.connect(
                self._on_startup_save_load_finished_for_dialogs,
                Qt.UniqueConnection,
            )

    def _reset_ui_settings_to_defaults(self):
        """Reset pane sizes and planner inputs without touching save-file data."""
        confirm = QMessageBox.question(
            self,
            _tr("menu.settings.reset_ui_defaults.title"),
            _tr("menu.settings.reset_ui_defaults.body"),
            QMessageBox.Yes | QMessageBox.No,
            QMessageBox.No,
        )
        if confirm != QMessageBox.Yes:
            return

        for view in (
            self._room_optimizer_view,
            self._perfect_planner_view,
            self._furniture_view,
            self._mutation_planner_view,
        ):
            if view is not None and hasattr(view, "reset_to_defaults"):
                view.reset_to_defaults()

        _set_room_optimizer_auto_recalc(False)
        _save_optimizer_search_settings(_OPTIMIZER_SEARCH_DEFAULTS)
        if hasattr(self, "_room_optimizer_auto_recalc_action"):
            self._room_optimizer_auto_recalc_action.blockSignals(True)
            self._room_optimizer_auto_recalc_action.setChecked(False)
            self._room_optimizer_auto_recalc_action.blockSignals(False)
        if self._room_optimizer_view is not None and hasattr(self._room_optimizer_view, "set_auto_recalculate"):
            self._room_optimizer_view.set_auto_recalculate(False)

        _set_manual_scoring_auto_calc(True)
        if hasattr(self, "_manual_scoring_auto_calc_action"):
            self._manual_scoring_auto_calc_action.blockSignals(True)
            self._manual_scoring_auto_calc_action.setChecked(True)
            self._manual_scoring_auto_calc_action.blockSignals(False)
        msv = getattr(self, "_manual_scoring_view", None)
        if msv is not None and hasattr(msv, "set_auto_recalculate"):
            msv.set_auto_recalculate(True)

        self._apply_accessibility_preset("Default")

        _set_total_stats_display(False)
        _set_stat_icon_mode(False)
        if hasattr(self, "_source_model"):
            self._source_model.set_show_total_stats(False)
            self._source_model.set_show_stat_icons(False)
        if hasattr(self, "_total_stats_action"):
            self._total_stats_action.blockSignals(True)
            try:
                self._total_stats_action.setChecked(False)
            finally:
                self._total_stats_action.blockSignals(False)
        if hasattr(self, "_stat_icons_action"):
            self._stat_icons_action.blockSignals(True)
            try:
                self._stat_icons_action.setChecked(False)
            finally:
                self._stat_icons_action.blockSignals(False)
        if getattr(self, "_fight_club_layout_active", False):
            if self._current_room_key() == "__fight_club__":
                self._fight_club_prev_total_stats = False
                self._apply_fight_club_layout(True, force=True)
            else:
                self._apply_fight_club_layout(False, force=True)

        if hasattr(self, "_detail_splitter") and self._detail_splitter is not None:
            total = max(20, self._detail_splitter.height())
            detail_h = min(240, max(10, total - 10))
            self._detail_splitter.setSizes([max(10, total - detail_h), detail_h])
            _save_splitter_state(self._detail_splitter)

        if hasattr(self, "_sidebar_splitter") and self._sidebar_splitter is not None:
            total = max(20, self._sidebar_splitter.width())
            sidebar_w = min(self._base_sidebar_width, max(10, total - 10))
            self._sidebar_splitter.setSizes([sidebar_w, max(10, total - sidebar_w)])
            _save_splitter_state(self._sidebar_splitter)

        self.statusBar().showMessage(
            _tr("status.ui_settings_reset", default="UI settings reset to defaults")
        )

    def resizeEvent(self, event):
        super().resizeEvent(event)
        if hasattr(self, "_loading_overlay") and self._loading_overlay.isVisible():
            parent = self._loading_overlay.parentWidget()
            if parent:
                self._loading_overlay.setGeometry(0, 0, parent.width(), parent.height())
