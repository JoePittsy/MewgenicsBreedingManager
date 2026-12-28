"""Breed Priority — recompute helper functions.

The shared implementations live in ``mewgenics.scoring.helpers``; this module
pins the Detailed-Scoring-specific behaviour (rank-based stat-sum scaling,
``BREED_PRIORITY_WEIGHTS`` defaults and the ``stat_count_threshold`` weight).
"""

from mewgenics.scoring.helpers import (  # noqa: F401
    build_relationship_maps,
    compute_heatmap_norms,
    compute_seven_sets as _compute_seven_sets,
    compute_all_scores as _compute_all_scores,
)

from .columns import _STAT_COL_NAMES
from .scoring import BREED_PRIORITY_WEIGHTS


def compute_seven_sets(alive, scope_set, use_current_stats: bool = False,
                       add_mutation_stats: bool = False):
    """Pre-compute 7-stat sets for subset dominance detection."""
    return _compute_seven_sets(
        alive, scope_set, use_current_stats, add_mutation_stats,
        stat_names=list(_STAT_COL_NAMES),
    )


def compute_all_scores(alive, scope_cats, scope_set, seven_sets, scope_7_sets,
                       hated_by_map, ma_ratings, stat_names, weights,
                       display_name_fn=None, **kwargs):
    """Score every cat for Detailed Scoring (see ``mewgenics.scoring.helpers``)."""
    if weights is None:
        weights = BREED_PRIORITY_WEIGHTS
    kwargs.setdefault("stat_sum_mode", "rank")
    kwargs.setdefault(
        "seven_count_threshold",
        int(round(weights.get("stat_count_threshold", 7.0))),
    )
    return _compute_all_scores(
        alive, scope_cats, scope_set, seven_sets, scope_7_sets, hated_by_map,
        ma_ratings, stat_names, weights, display_name_fn, **kwargs,
    )
