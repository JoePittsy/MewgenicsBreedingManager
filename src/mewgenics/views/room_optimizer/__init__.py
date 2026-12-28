"""Room Optimizer view package.

Was a single ``room_optimizer.py`` module; split into one module per widget, with
``RoomOptimizerView`` assembled from mixins in the ``view_*`` modules:

- ``view``            RoomOptimizerView: construction, selection, public API
- ``view_helpers``    button labelling/styling and room bulk actions
- ``view_planner``    Mutation Planner import and class stat priorities
- ``view_session``    session-state persistence and cached results
- ``view_text``       retranslate_ui and the setup guide
- ``view_run``        starting/cancelling the optimizer worker
- ``view_results``    filling the results table from a worker result
- ``detail_panel``, ``cat_locator``, ``stat_priorities``  the bottom-tab widgets
"""

from mewgenics.views.room_optimizer.view import RoomOptimizerView
from mewgenics.views.room_optimizer.cat_locator import RoomOptimizerCatLocator
from mewgenics.views.room_optimizer.detail_panel import RoomOptimizerDetailPanel
from mewgenics.views.room_optimizer.stat_priorities import RoomOptimizerStatPrioritiesPanel

# Names the pre-split module exposed through its own imports; kept importable
# from the package for backwards compatibility.
from save_parser import Cat, STAT_NAMES, FurnitureRoomSummary
from mewgenics.constants import (
    STAT_COLORS, PAIR_COLORS, _room_color, _room_tint, _room_key_from_display, COL_BL, COL_PIN,
)
from mewgenics.utils.localization import _tr, ROOM_DISPLAY
from mewgenics.utils.abilities import _planner_trait_name_html, _planner_trait_weight
from mewgenics.utils.config import (
    _saved_optimizer_flag, _set_optimizer_flag, _saved_room_optimizer_auto_recalc,
)
from mewgenics.utils.optimizer_settings import (
    _saved_optimizer_search_temperature, _saved_optimizer_search_neighbors,
    _save_room_priority_config,
)
from mewgenics.utils.planner_state import (
    MUTATION_CLASS_MODES, _active_cat_fingerprint, _load_planner_state_value,
    _save_planner_state_value, _mutation_class_label, _normalize_mutation_mode_profiles,
    _planner_import_traits_summary,
)
from mewgenics.utils.tags import _make_tag_icon
from mewgenics.utils.calibration import _trait_level_color
from mewgenics.utils.styling import _enforce_min_font_in_widget_tree
from mewgenics.models.breeding_cache import BreedingCache
from mewgenics.models.cat_table_model import _SortByUserRoleItem
from mewgenics.workers.optimizer_worker import RoomOptimizerWorker
from mewgenics.panels.room_priority import RoomPriorityPanel

__all__ = [
    "RoomOptimizerView",
    "RoomOptimizerCatLocator",
    "RoomOptimizerDetailPanel",
    "RoomOptimizerStatPrioritiesPanel",
    "Cat",
    "STAT_NAMES",
    "FurnitureRoomSummary",
    "STAT_COLORS",
    "PAIR_COLORS",
    "_room_color",
    "_room_tint",
    "_room_key_from_display",
    "COL_BL",
    "COL_PIN",
    "_tr",
    "ROOM_DISPLAY",
    "_planner_trait_name_html",
    "_planner_trait_weight",
    "_saved_optimizer_flag",
    "_set_optimizer_flag",
    "_saved_room_optimizer_auto_recalc",
    "_saved_optimizer_search_temperature",
    "_saved_optimizer_search_neighbors",
    "_save_room_priority_config",
    "MUTATION_CLASS_MODES",
    "_active_cat_fingerprint",
    "_load_planner_state_value",
    "_save_planner_state_value",
    "_mutation_class_label",
    "_normalize_mutation_mode_profiles",
    "_planner_import_traits_summary",
    "_make_tag_icon",
    "_trait_level_color",
    "_enforce_min_font_in_widget_tree",
    "BreedingCache",
    "_SortByUserRoleItem",
    "RoomOptimizerWorker",
    "RoomPriorityPanel",
]
