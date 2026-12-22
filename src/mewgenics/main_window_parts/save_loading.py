"""MainWindow mixin: Save loading, worker lifecycle, file watching and quick room refresh."""
import os
from typing import Optional
from PySide6.QtWidgets import QFileDialog
from PySide6.QtCore import QThread, QTimer
from save_parser import build_furniture_room_summaries, ROOM_KEYS
from mewgenics.utils.config import find_save_files, _set_last_save
from mewgenics.utils.localization import _tr
from mewgenics.utils.calibration import _apply_calibration
from mewgenics.utils.game_data import get_furniture_data
from mewgenics.workers.save_loader import SaveLoadWorker
from mewgenics.workers.room_refresh import QuickRoomRefreshWorker
from mewgenics.utils.trait_ratings import TraitRatings
from mewgenics.utils.paths import _scoring_path


class SaveLoadingMixin:
    """Save loading, worker lifecycle, file watching and quick room refresh."""

    # Max consecutive self-heal retries after a transient save-load failure.
    # After this, we stop and wait for a fresh fileChanged event (or manual
    # reload) rather than spinning on a permanently-broken save.
    _SAVE_LOAD_RETRY_CAP = 3

    def _on_calibration_changed(self):
        if not self._current_save:
            return
        cal_explicit, cal_token, cal_rows = _apply_calibration(self._current_save, self._cats)
        self._source_model.load(self._cats)
        self._refresh_filter_button_counts()
        self._bump_cats_generation()
        if self._safe_breeding_view is not None and self._safe_breeding_view.isVisible():
            self._set_view_cats_if_needed("safe_breeding", self._safe_breeding_view, self._cats)
        if self._breeding_partners_view is not None and self._breeding_partners_view.isVisible():
            self._set_view_cats_if_needed("breeding_partners", self._breeding_partners_view, self._cats)
        if self._room_optimizer_view is not None and self._room_optimizer_view.isVisible():
            self._set_view_cats_if_needed("room_optimizer", self._room_optimizer_view, self._cats)
        if self._perfect_planner_view is not None and self._perfect_planner_view.isVisible():
            self._set_view_cats_if_needed("perfect_planner", self._perfect_planner_view, self._cats)
        if self._calibration_view is not None and self._calibration_view.isVisible():
            self._calibration_view.set_context(self._current_save, self._cats)
            self._view_generation["calibration"] = self._cats_generation
        self._update_count()
        self.statusBar().showMessage(
            _tr("status.calibration_applied", default="Calibration applied ({explicit} explicit, {token} token from {rows} rows)", explicit=cal_explicit, token=cal_token, rows=cal_rows)
        )

    def _on_save_load_failed(self, msg: str, is_transient: bool = True,
                              source_worker: Optional[SaveLoadWorker] = None):
        """Handle a SaveLoadWorker that raised during parsing.

        Only schedule a self-heal reload for transient I/O errors — a
        permanently broken save (corrupt file, parser bug, KeyError, etc.)
        must not spin the retry timer forever.  The next `fileChanged`
        event will re-trigger a load naturally if the game fixes the
        condition by writing a fresh save.
        """
        if source_worker is not None and source_worker is not self._save_load_worker:
            return  # superseded — a newer load is already running
        self._save_load_worker = None
        self._loading_overlay.hide()
        self.startup_save_load_finished.emit()
        if is_transient and self._save_load_retries < self._SAVE_LOAD_RETRY_CAP:
            self._save_load_retries += 1
            self.statusBar().showMessage(
                _tr("status.save_load_failed",
                    default="Save load failed ({error}) — retrying in 500 ms.",
                    error=msg)
            )
            QTimer.singleShot(500, self._reload)
        else:
            # Permanent failure or retry budget exhausted.  Leave the
            # error visible and let a fresh fileChanged event (or a
            # manual reload) reset the counter on success.
            self.statusBar().showMessage(
                _tr("status.save_load_failed_permanent",
                    default="Save load failed ({error}). Open a different save or fix the file.",
                    error=msg)
            )

    # ── Worker lifecycle ─────────────────────────────────────────────────

    @staticmethod
    def _retire_worker(worker: Optional[QThread]) -> None:
        """Gracefully retire a superseded QThread worker.

        Requests cancellation so the worker can exit its loop early,
        then schedules deleteLater on its finished signal so the C++
        QThread is cleaned up once it actually stops — without blocking
        the main thread.  This prevents zombie QThread accumulation that
        was causing the ~1-minute crash cycle when the game rewrites its
        save while MBM is open.
        """
        if worker is None:
            return
        # Guard against double-retirement: if we already wired up
        # deleteLater, don't connect it again.
        if getattr(worker, '_retired', False):
            return
        worker._retired = True
        worker.requestInterruption()
        # deleteLater must run after the thread's event loop exits.
        # Connecting to `finished` is safe even if the thread already
        # finished — Qt queues the call and it becomes a no-op.
        try:
            worker.finished.connect(worker.deleteLater)
        except RuntimeError:
            pass  # C++ object already destroyed

    # ── Loading ────────────────────────────────────────────────────────────

    def load_save(self, path: str, force_full_breeding_cache: bool = False):
        previous_save = self._current_save
        fresh_save = True
        if previous_save:
            fresh_save = os.path.normcase(os.path.abspath(previous_save)) != os.path.normcase(os.path.abspath(path))
        if fresh_save:
            self._breeding_cache = None
            self._prev_parent_keys = {}
        self._current_save = path
        _set_last_save(path)
        if self._room_optimizer_view is not None:
            self._room_optimizer_view.set_save_path(path, refresh_existing=False)
        if self._perfect_planner_view is not None:
            self._perfect_planner_view.set_save_path(path, refresh_existing=False)
        if self._mutation_planner_view is not None:
            self._mutation_planner_view.set_save_path(path, refresh_existing=False, notify=False)
            if self._room_optimizer_view is not None:
                self._room_optimizer_view.on_planner_traits_changed()
            if self._perfect_planner_view is not None:
                self._perfect_planner_view.sync_mutation_traits()
                self._perfect_planner_view.sync_mutation_import_button_state()
        if self._watcher.files():
            self._watcher.removePaths(self._watcher.files())
        self._watcher.addPath(path)

        # Retire in-progress workers so they clean up properly instead
        # of accumulating as zombie QThreads.  requestInterruption lets
        # the worker exit early at its next check point, and finished
        # triggers deleteLater.  Identity checks in finished_load /
        # failed / phase1_ready / finished_cache slots discard any
        # stale results that slip through.
        self._retire_worker(self._save_load_worker)
        self._save_load_worker = None
        self._retire_worker(self._cache_worker)
        self._cache_worker = None

        # Show overlay while parsing (background thread — main thread stays responsive for repaint)
        name = os.path.basename(path)
        self._loading_label.setText(_tr("loading.save_named", name=name))
        overlay = self._loading_overlay
        parent = overlay.parentWidget()
        if parent:
            overlay.setGeometry(0, 0, parent.width(), parent.height())
        overlay.raise_()
        overlay.show()

        worker = SaveLoadWorker(path, parent=self)
        worker.finished_load.connect(
            lambda result, w=worker, force=force_full_breeding_cache:
                self._on_save_loaded(result, force, source_worker=w)
        )
        worker.failed.connect(
            lambda msg, transient, w=worker:
                self._on_save_load_failed(msg, transient, source_worker=w)
        )
        self._save_load_worker = worker
        worker.start()

    def _on_save_loaded(self, result: dict, force_full_breeding_cache: bool = False,
                        source_worker: Optional[SaveLoadWorker] = None):
        # Drop results from superseded workers — a newer load_save has
        # already started and points `_save_load_worker` at a different
        # instance.  Processing this result would overwrite fresh state
        # with stale data (or worse, if the stale worker managed to
        # complete during a crash-repro reload storm).
        if source_worker is not None and source_worker is not self._save_load_worker:
            return
        self._save_load_worker = None
        self._save_load_retries = 0  # success resets the self-heal counter
        # Dismiss overlay immediately — UI work below is fast (model.load is O(n), no ancestry)
        self._loading_overlay.hide()
        self.startup_save_load_finished.emit()
        self._save_view_disabled = True
        try:
            cats = result["cats"]
            errors = result["errors"]
            unlocked_house_rooms = result.get("unlocked_house_rooms", [])
            accessible_cats = result.get("accessible_cats", set())
            self._accessible_cat_keys = set(accessible_cats)
            self._proxy_model.set_accessible_cats(accessible_cats)
            furniture = result.get("furniture", [])
            furniture_by_room = result.get("furniture_by_room", {})
            applied_overrides = result["applied_overrides"]
            override_rows = result["override_rows"]
            cal_explicit = result["cal_explicit"]
            cal_token = result["cal_token"]
            cal_rows = result["cal_rows"]
            self._pedigree_coi_memos = dict(result.get("pedigree_coi_memos", {}))

            self._cats = cats
            self._bump_cats_generation()
            # Stale detailed-score cache is keyed by id(cat) from the previous
            # save — clear it so we fall back to base-sum until Detailed Scoring
            # reruns against the new objects.
            from mewgenics.utils.thresholds import _set_detailed_scores
            _set_detailed_scores({})
            self._furniture = furniture
            self._furniture_by_room = furniture_by_room
            self._furniture_data = dict(get_furniture_data())
            self._available_house_rooms = [room for room in ROOM_KEYS if room in set(unlocked_house_rooms)] or list(ROOM_KEYS)
            self._room_summaries = {
                summary.room: summary
                for summary in build_furniture_room_summaries(
                    self._furniture_by_room,
                    self._furniture_data,
                    self._cats,
                    room_order=self._available_house_rooms,
                )
                if summary.room in self._available_house_rooms or not summary.room
            }
            self._source_model.set_breeding_cache(None)
            if self._safe_breeding_view is not None:
                self._safe_breeding_view.set_cache(None)
            if self._breeding_partners_view is not None:
                self._breeding_partners_view.set_cache(None)
            if self._room_optimizer_view is not None:
                self._room_optimizer_view.set_cache(None)
            if self._perfect_planner_view is not None:
                self._perfect_planner_view.set_cache(None)
            self._refresh_threshold_runtime(cats)
            self._source_model.load(cats, accessible_cats=accessible_cats)
            if self._assistant_view is not None:
                self._assistant_view.set_context(cats, accessible_cats, self._current_save or "")
            self._rebuild_room_buttons(cats)
            self._refresh_filter_button_counts()
            self._filter(None, self._btn_all)
            if self._room_optimizer_view is not None:
                self._room_optimizer_view.set_available_rooms(self._available_house_rooms)
                self._room_optimizer_view.set_room_summaries(self._room_summaries)
            if self._furniture_view is not None:
                self._furniture_view.set_context(self._cats, self._furniture, self._furniture_data, available_rooms=self._available_house_rooms)
                self._view_generation["furniture"] = self._cats_generation
            # Cats are pushed to views on-demand when they become visible
            # (each _show_*_view calls _set_view_cats_if_needed).
            # _restore_current_view() in the finally block shows the active
            # view, which triggers the push for just that one view.

            # Initialize shared trait ratings
            if self._current_save:
                scoring_path = _scoring_path(self._current_save)
                self._trait_ratings = TraitRatings(scoring_path)
                if self._manual_scoring_view is not None:
                    self._manual_scoring_view.set_trait_ratings(self._trait_ratings)

            if self._calibration_view is not None:
                self._calibration_view.set_context(self._current_save, cats)
                self._view_generation["calibration"] = self._cats_generation
            self._sync_donation_planner_traits()
            name = os.path.basename(self._current_save)
            self._save_lbl.setText(name)
            self.setWindowTitle(_tr("app.title_with_save", name=name))

            msg = _tr("status.save_loaded", default="Loaded {count} cats from {name}", count=len(cats), name=name)
            if errors:
                msg += _tr("status.save_loaded.parse_errors_suffix", default="  ({count} parse errors)", count=len(errors))
            if applied_overrides:
                msg += _tr("status.save_loaded.gender_overrides_suffix", default="  ({applied}/{rows} gender overrides)", applied=applied_overrides, rows=override_rows)
            if cal_rows:
                msg += _tr("status.save_loaded.calibration_suffix", default="  (calibration: {explicit} explicit, {token} token)", explicit=cal_explicit, token=cal_token)
            self.statusBar().showMessage(msg)

            # Start background breeding cache computation
            self._start_breeding_cache(cats, force_full=force_full_breeding_cache)

            # Update default save menu items
            self._update_default_save_menu()
        except Exception as e:
            import traceback
            print(traceback.format_exc())
            self.statusBar().showMessage(_tr("status.save_load_failed", default="Error loading save: {error}", error=e))
        finally:
            self._save_view_disabled = False
            self._restore_current_view()

    def _open_file(self):
        saves   = find_save_files()
        start   = os.path.dirname(saves[0]) if saves else os.path.expanduser("~")
        path, _ = QFileDialog.getOpenFileName(
            self,
            _tr("dialog.open_save.title"),
            start,
            _tr("dialog.open_save.filter"),
        )
        if path:
            self.load_save(path)

    def _reload(self):
        if self._current_save:
            self.load_save(self._current_save)

    def _on_file_changed_raw(self, path: str):
        """Queue a debounced refresh so bursts of fileChanged events
        (the game writes the save in rapid succession) collapse into a
        single quick-refresh instead of spawning racing workers."""
        if path != self._current_save:
            return
        # Qt's QFileSystemWatcher stops watching a file after it's deleted
        # or replaced — Mewgenics writes saves atomically by writing to a
        # temp file then renaming over the original, which fires exactly
        # one fileChanged event before the watcher drops the subscription.
        # Re-add the path so subsequent in-game days still trigger refreshes.
        if path not in self._watcher.files():
            # Defer slightly: Qt sometimes fires fileChanged before the new
            # inode is fully materialised on NTFS, so addPath() fails silently.
            QTimer.singleShot(100, lambda p=path: self._rewatch_save(p))
        self._pending_changed_path = path
        # Restart the timer on every event so the debounce window
        # resets after the latest burst write.
        self._file_change_timer.start()

    def _on_file_changed_debounced(self):
        path = self._pending_changed_path
        self._pending_changed_path = None
        if path is None or path != self._current_save:
            return
        # If cats are already loaded and no full reload is running, try the fast path.
        if self._cats and self._save_load_worker is None:
            self._start_quick_room_refresh()
        else:
            self._reload()

    def _rewatch_save(self, path: str):
        """Re-subscribe the file watcher to *path* after the game rewrites it."""
        if path != self._current_save:
            return
        if not os.path.isfile(path):
            # File not materialised yet — try again shortly.
            QTimer.singleShot(100, lambda p=path: self._rewatch_save(p))
            return
        if path in self._watcher.files():
            return
        self._watcher.addPath(path)

    def _start_quick_room_refresh(self):
        # Retire the previous worker so it doesn't accumulate as a
        # zombie QThread.  We also bump the generation token so the old
        # worker's queued room_patch signal is recognised as stale by
        # `_on_room_patch` and silently dropped.
        self._retire_worker(self._quick_refresh_worker)
        self._quick_refresh_worker = None
        self._quick_refresh_generation += 1
        gen = self._quick_refresh_generation
        expected = {c.db_key for c in self._cats}
        w = QuickRoomRefreshWorker(self._current_save, expected, generation=gen, parent=self)
        w.room_patch.connect(self._on_room_patch)
        w.needs_full_reload.connect(self._on_quick_refresh_needs_full_reload)
        self._quick_refresh_worker = w
        w.start()

    def _on_quick_refresh_needs_full_reload(self, generation: int):
        """Quick refresh fell back — do a full reload, but only if this
        signal came from the current worker (stale ones are ignored)."""
        if generation != self._quick_refresh_generation:
            return
        self._reload()

    def _on_room_patch(self, generation: int, patch: dict):
        # Drop signals from superseded workers.  Without this guard, a
        # stale worker's room_patch can fire after the next refresh has
        # already mutated `self._cats` or `_rebuild_room_buttons()` has
        # deleteLater()'d its widgets — either path risks a crash.
        if generation != self._quick_refresh_generation:
            return
        self._quick_refresh_worker = None
        # Wrap the whole body in try/except: unlike `_on_save_loaded`,
        # this slot used to run bare, so any Qt-object-lifetime or view
        # bookkeeping error propagated to the event loop and aborted the
        # app.  On failure, log to the status bar and fall back to a
        # full reload — the user-visible symptom is a brief flicker
        # instead of a crash.
        try:
            # Safe to mutate cat.room / cat.status here even if a
            # BreedingCacheWorker is running — the worker snapshots the
            # alive list at construction time and never reads cat.status
            # from the live objects.
            changed = self._source_model.apply_room_patch(patch)
            # Refresh the cache's cat-by-key index so it sees updated
            # rooms/statuses without a full rebuild.
            if changed and self._breeding_cache is not None:
                self._breeding_cache.refresh_cat_index(self._cats)
            self._rebuild_room_buttons(self._cats)
            self._refresh_filter_button_counts()
            self._bump_cats_generation()
            if self._furniture_view is not None:
                self._furniture_view.set_context(self._cats, self._furniture, self._furniture_data, available_rooms=self._available_house_rooms)
                self._view_generation["furniture"] = self._cats_generation
            if self._assistant_view is not None:
                self._assistant_view.set_context(self._cats, self._accessible_cat_keys, self._current_save or "")
            if self._recommendations_view is not None and self._recommendations_view.isVisible():
                self._present_recommendations_view(self._recommendations_view)
            if self._tree_view is not None and self._tree_view.isVisible():
                self._set_view_cats_if_needed("tree", self._tree_view, self._cats)
            if self._safe_breeding_view is not None and self._safe_breeding_view.isVisible():
                self._set_view_cats_if_needed("safe_breeding", self._safe_breeding_view, self._cats)
            if self._breeding_partners_view is not None and self._breeding_partners_view.isVisible():
                self._set_view_cats_if_needed("breeding_partners", self._breeding_partners_view, self._cats)
            if self._room_optimizer_view is not None and self._room_optimizer_view.isVisible():
                self._set_view_cats_if_needed("room_optimizer", self._room_optimizer_view, self._cats)
            if self._perfect_planner_view is not None and self._perfect_planner_view.isVisible():
                self._set_view_cats_if_needed("perfect_planner", self._perfect_planner_view, self._cats)
            if self._calibration_view is not None and self._calibration_view.isVisible():
                self._calibration_view.set_context(self._current_save, self._cats)
                self._view_generation["calibration"] = self._cats_generation
            self.statusBar().showMessage(_tr("status.rooms_refreshed", default="Room locations updated."))
        except Exception as exc:  # noqa: BLE001 — last line of defence before the event loop
            self.statusBar().showMessage(
                _tr("status.quick_refresh_failed",
                    default="Quick refresh failed ({error}) — reloading save.",
                    error=repr(exc))
            )
            # Full reload regenerates all widgets from scratch, clearing
            # any dangling references that caused the failure.
            QTimer.singleShot(0, self._reload)
