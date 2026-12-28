"""MainWindow mixin: Background breeding-cache computation and its progress/ready slots."""
import os
from typing import Optional
from save_parser import Cat
from mewgenics.utils.paths import _breeding_cache_path
from mewgenics.utils.localization import _tr
from mewgenics.models.breeding_cache import (
    BreedingCache, BreedingCacheWorker, _breeding_cache_fingerprint, _breeding_save_signature,
)


class BreedingCacheMixin:
    """Background breeding-cache computation and its progress/ready slots."""

    # ── Breeding cache ──────────────────────────────────────────────────

    @staticmethod
    def _cache_cat_fingerprint(cat: 'Cat') -> tuple:
        """Tuple of every field that affects cache computation (not room/display)."""
        return _breeding_cache_fingerprint(cat)

    def _only_display_changed(self, new_cats: list['Cat']) -> bool:
        """Return True if self._cats and new_cats differ only in display fields (e.g. room)."""
        if not self._cats:
            return False
        old_fps = {c.db_key: self._cache_cat_fingerprint(c) for c in self._cats}
        new_fps = {c.db_key: self._cache_cat_fingerprint(c) for c in new_cats}
        return old_fps == new_fps

    def _start_breeding_cache(self, cats: list[Cat], force_full: bool = False):
        """Kick off background computation of the breeding cache."""
        # Fast path: skip rebuild when only display fields (e.g. room) changed
        if (not force_full
                and self._breeding_cache is not None
                and self._breeding_cache.ready
                and self._only_display_changed(cats)):
            # Refresh cat object references so views see updated rooms
            self._breeding_cache.refresh_cat_index(cats)
            # Keep _prev_parent_keys current for the next reload's incremental check
            self._prev_parent_keys = {
                c.db_key: (
                    c.parent_a.db_key if c.parent_a is not None else None,
                    c.parent_b.db_key if c.parent_b is not None else None,
                )
                for c in cats
            }
            return

        # Retire any in-progress cache worker so it cleans up properly.
        # The stale worker's phase1_ready / finished_cache slots drop
        # the result by identity check (`is self._cache_worker`).
        self._retire_worker(self._cache_worker)
        self._cache_worker = None

        # Snapshot parent keys before clearing old cache (for incremental update)
        prev_cache = self._breeding_cache if not force_full else None
        prev_parent_keys = dict(self._prev_parent_keys) if hasattr(self, "_prev_parent_keys") and not force_full else {}

        # Record current parent keys for next reload
        self._prev_parent_keys = {
            c.db_key: (
                c.parent_a.db_key if c.parent_a is not None else None,
                c.parent_b.db_key if c.parent_b is not None else None,
            )
            for c in cats
        }

        self._breeding_cache = None
        self._cache_progress.setValue(0)
        self._cache_progress.show()

        # Try loading pairwise data from disk (skip if force_full)
        existing = None
        save_path = self._current_save or ""
        save_signature = _breeding_save_signature(cats)
        pedigree_coi_memos = getattr(self, "_pedigree_coi_memos", {})
        if not force_full and save_path:
            existing = BreedingCache.load_from_disk(save_path, save_signature)
            if existing is not None:
                self._cache_progress.setFormat(_tr("loading.cache.loading_cached"))
            elif prev_cache is not None:
                self._cache_progress.setFormat(_tr("loading.cache.updating"))
            else:
                self._cache_progress.setFormat(_tr("loading.cache.computing"))
        else:
            self._cache_progress.setFormat(_tr("loading.cache.computing"))

        worker = BreedingCacheWorker(
            cats, save_path=save_path, existing_pairwise=existing,
            prev_cache=prev_cache, prev_parent_keys=prev_parent_keys,
            save_signature=save_signature,
            pedigree_coi_memos=pedigree_coi_memos,
            parent=self,
        )
        worker.progress.connect(
            lambda cur, tot, w=worker: self._on_cache_progress(cur, tot, w)
        )
        worker.phase1_ready.connect(
            lambda cache, w=worker: self._on_phase1_ready(cache, source_worker=w)
        )
        worker.finished_cache.connect(
            lambda cache, w=worker: self._on_cache_ready(cache, source_worker=w)
        )
        worker.finished.connect(lambda w=worker: self._cache_progress.hide() if w is self._cache_worker else None)
        self._cache_worker = worker
        worker.start()

    def _on_cache_progress(self, current: int, total: int,
                           source_worker: Optional[BreedingCacheWorker] = None):
        if source_worker is not None and source_worker is not self._cache_worker:
            return  # stale worker — ignore
        self._cache_progress.setMaximum(total)
        self._cache_progress.setValue(current)

    def _clear_breeding_cache(self):
        """Delete the on-disk breeding cache for the current save file."""
        if not self._current_save:
            self.statusBar().showMessage(_tr("status.no_save_loaded_clear"))
            return
        cp = _breeding_cache_path(self._current_save)
        if os.path.exists(cp):
            try:
                os.remove(cp)
                self.statusBar().showMessage(_tr("status.cache_cleared"))
            except OSError as e:
                self.statusBar().showMessage(_tr("status.cache_delete_failed", default="Could not delete cache: {error}", error=e))
        else:
            self.statusBar().showMessage(_tr("status.cache_missing"))

    def _on_phase1_ready(self, cache: BreedingCache, source_worker: Optional[BreedingCacheWorker] = None):
        """Ancestry computed — push to table and Mating Pair Search so they're usable immediately."""
        # Drop results from superseded workers (a newer load_save has
        # started).  Without this check, a stale cache would overwrite
        # the fresh one currently being computed.
        if source_worker is not None and source_worker is not self._cache_worker:
            return
        self._breeding_cache = cache
        self._source_model.set_breeding_cache(cache)
        if self._safe_breeding_view is not None:
            self._safe_breeding_view.set_cache(cache)
        if self._perfect_planner_view is not None:
            self._perfect_planner_view.set_cache(cache)
        if self._room_optimizer_view is not None:
            self._room_optimizer_view.set_cache(cache)
        self._cache_progress.setFormat(_tr("loading.cache.pair_risks"))

    def _on_cache_ready(self, cache: BreedingCache, source_worker: Optional[BreedingCacheWorker] = None):
        if source_worker is not None and source_worker is not self._cache_worker:
            return  # superseded — drop stale result
        self._breeding_cache = cache
        self._cache_worker = None
        self._cache_progress.hide()
        # Push completed cache (now includes pairwise risk) to all views
        self._source_model.set_breeding_cache(cache)
        if self._safe_breeding_view is not None:
            self._safe_breeding_view.set_cache(cache)
        if self._room_optimizer_view is not None:
            self._room_optimizer_view.set_cache(cache)
        if self._perfect_planner_view is not None:
            self._perfect_planner_view.set_cache(cache)
        self.statusBar().showMessage(
            self.statusBar().currentMessage() + _tr("status.cache_ready_suffix", default="  |  Breeding cache ready")
        )
