"""Perfect 7 Cat Planner views.

Package layout:
    view.py               PerfectCatPlannerView (UI construction + public API)
    session.py            _PerfectPlannerSessionMixin (session state, cached results)
    calculation.py        _PerfectPlannerCalculationMixin (plan calculation, SA refinement)
    detail_panel.py       PerfectPlannerDetailPanel
    guide_panel.py        PerfectPlannerGuidePanel
    offspring_tracker.py  PerfectPlannerOffspringTracker
    foundation_pairs.py   PerfectPlannerFoundationPairsPanel

The ``_planner_trait_*`` helpers live in ``mewgenics.views.planner_traits`` and are
re-exported here for backwards compatibility.
"""
from mewgenics.views.planner_traits import (
    _planner_trait_color,
    _planner_trait_summary_for_cat,
    _planner_trait_summary_for_pair,
    _planner_trait_tooltip,
)
from .detail_panel import PerfectPlannerDetailPanel
from .guide_panel import PerfectPlannerGuidePanel
from .offspring_tracker import PerfectPlannerOffspringTracker
from .foundation_pairs import PerfectPlannerFoundationPairsPanel
from .view import PerfectCatPlannerView

__all__ = [
    "PerfectCatPlannerView",
    "PerfectPlannerDetailPanel",
    "PerfectPlannerFoundationPairsPanel",
    "PerfectPlannerGuidePanel",
    "PerfectPlannerOffspringTracker",
    "_planner_trait_color",
    "_planner_trait_summary_for_cat",
    "_planner_trait_summary_for_pair",
    "_planner_trait_tooltip",
]
