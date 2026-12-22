"""Dialog windows, one module per dialog (was a single ``dialogs.py``)."""

from __future__ import annotations

from mewgenics.dialogs.tag_color import TagColorDialog
from mewgenics.dialogs.tag_manager import TagManagerDialog
from mewgenics.dialogs.about import AboutDialog
from mewgenics.dialogs.whats_new import WhatsNewDialog
from mewgenics.dialogs.onboarding import GettingStartedPromptDialog, OnboardingDialog
from mewgenics.dialogs.thresholds import ThresholdPreferencesDialog
from mewgenics.dialogs.optimizer_search_settings import SharedOptimizerSearchSettingsDialog
from mewgenics.dialogs.save_selector import SaveSelectorDialog
from mewgenics.dialogs.stats_overview import StatsOverviewDialog
from mewgenics.dialogs.party_suggestion import PartySuggestionDialog

# Names the pre-split module exposed through its own imports; kept importable
# from the package for backwards compatibility.
from mewgenics.utils.localization import _tr
from mewgenics.utils.config import (
    _save_root_dir, _remember_tag_color_history, _saved_tag_color_history,
)
from mewgenics.utils.paths import APP_VERSION
from mewgenics.utils.tags import (
    TAG_PRESET_COLORS, _TAG_DEFS, _save_tag_definitions, _next_tag_id, _import_tag_image,
)
from mewgenics.utils.thresholds import (
    _normalize_threshold_preferences, _load_threshold_preferences, _effective_thresholds_for_cats,
)
from mewgenics.utils.optimizer_settings import (
    _normalize_optimizer_search_settings, _load_optimizer_search_settings,
    _OPTIMIZER_SEARCH_DEFAULTS,
)
from save_parser import Cat
from mewgenics.scoring.cat_stats import get_cat_stats

__all__ = [
    "TagColorDialog",
    "TagManagerDialog",
    "AboutDialog",
    "WhatsNewDialog",
    "GettingStartedPromptDialog",
    "OnboardingDialog",
    "ThresholdPreferencesDialog",
    "SharedOptimizerSearchSettingsDialog",
    "SaveSelectorDialog",
    "StatsOverviewDialog",
    "PartySuggestionDialog",
    "_tr",
    "_save_root_dir",
    "_remember_tag_color_history",
    "_saved_tag_color_history",
    "APP_VERSION",
    "TAG_PRESET_COLORS",
    "_TAG_DEFS",
    "_save_tag_definitions",
    "_next_tag_id",
    "_import_tag_image",
    "_normalize_threshold_preferences",
    "_load_threshold_preferences",
    "_effective_thresholds_for_cats",
    "_normalize_optimizer_search_settings",
    "_load_optimizer_search_settings",
    "_OPTIMIZER_SEARCH_DEFAULTS",
    "Cat",
    "get_cat_stats",
]
