"""Background QThread that runs the Detailed Scoring computation off the main thread."""

from PySide6.QtCore import QThread, Signal

from save_parser import risk_percent

from .recompute_helpers import (
    build_relationship_maps, compute_seven_sets, compute_all_scores,
)


class _BreedPriorityScoringWorker(QThread):
    """Runs the heavy score-computation phase off the main thread.

    Operates on pure-Python inputs (Cat objects, dicts).  Emits a payload
    dict that the main thread uses to render rows.
    """
    finished_with_data = Signal(object)

    def __init__(self, *, alive, all_cats, scope_cats, scope_set,
                 ma_ratings, stat_names, weights, display_name_fn,
                 use_current_stats, add_mutation_stats, run_revision):
        super().__init__()
        self._alive = alive
        self._all_cats = all_cats
        self._scope_cats = scope_cats
        self._scope_set = scope_set
        self._ma_ratings = dict(ma_ratings)
        self._stat_names = list(stat_names)
        self._weights = dict(weights)
        self._display_name_fn = display_name_fn
        self._use_current_stats = use_current_stats
        self._add_mutation_stats = add_mutation_stats
        self._run_revision = run_revision

    def run(self):
        try:
            if self.isInterruptionRequested():
                self.finished_with_data.emit({"status": "canceled",
                                              "run_revision": self._run_revision})
                return
            seven_sets, scope_7_sets = compute_seven_sets(
                self._alive, self._scope_set,
                use_current_stats=self._use_current_stats,
                add_mutation_stats=self._add_mutation_stats,
            )
            if self.isInterruptionRequested():
                self.finished_with_data.emit({"status": "canceled",
                                              "run_revision": self._run_revision})
                return
            hated_by_map, loved_by_map = build_relationship_maps(self._all_cats)
            if self.isInterruptionRequested():
                self.finished_with_data.emit({"status": "canceled",
                                              "run_revision": self._run_revision})
                return

            _gene_risk_memo: dict = {}
            scores_tuple = compute_all_scores(
                self._alive, self._scope_cats, self._scope_set,
                seven_sets, scope_7_sets, hated_by_map,
                self._ma_ratings, self._stat_names, self._weights,
                self._display_name_fn,
                gene_risk_lookup=lambda a, b, _m=_gene_risk_memo: risk_percent(a, b, _m),
                use_current_stats=self._use_current_stats,
                add_mutation_stats=self._add_mutation_stats,
            )
            self.finished_with_data.emit({
                "status": "ok",
                "run_revision": self._run_revision,
                "alive": self._alive,
                "scope_cats": self._scope_cats,
                "scope_set": self._scope_set,
                "seven_sets": seven_sets,
                "scope_7_sets": scope_7_sets,
                "hated_by_map": hated_by_map,
                "loved_by_map": loved_by_map,
                "scores": scores_tuple,
            })
        except Exception as exc:  # pragma: no cover - diagnostic
            self.finished_with_data.emit({"status": "error",
                                          "run_revision": self._run_revision,
                                          "error": repr(exc)})

