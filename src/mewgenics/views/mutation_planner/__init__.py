"""Mutation & Disorder Breeding Planner view.

Package layout:
    view.py            MutationDisorderPlannerView (state, mode profiles, public API)
    ui.py              _MutationPlannerUiMixin (widget construction)
    traits.py          _MutationPlannerTraitsMixin (trait catalog, trait table, selection)
    planning.py        _MutationPlannerPlanningMixin (pair planning, cat table)
    session.py         _MutationPlannerSessionMixin (session state persistence)
    outcome.py         _MutationPlannerOutcomeMixin (two-cat outcome panel)
    summary_dialog.py  _MutationClassSummaryDialog

The ``_planner_trait_*`` helpers live in ``mewgenics.views.planner_traits`` and are
re-exported here for backwards compatibility.
"""
from mewgenics.views.planner_traits import (
    _planner_trait_color,
    _planner_trait_name_colors,
    _planner_trait_style,
    _planner_trait_summary_for_cat,
    _planner_trait_summary_for_pair,
    _planner_trait_tooltip,
)
from .summary_dialog import _MutationClassSummaryDialog
from .view import MutationDisorderPlannerView

__all__ = [
    "MutationDisorderPlannerView",
    "_MutationClassSummaryDialog",
    "_planner_trait_color",
    "_planner_trait_name_colors",
    "_planner_trait_style",
    "_planner_trait_summary_for_cat",
    "_planner_trait_summary_for_pair",
    "_planner_trait_tooltip",
]
