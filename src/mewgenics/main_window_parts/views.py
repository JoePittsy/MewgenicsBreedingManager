"""MainWindow mixin: Secondary views: lazy construction, switching, cross-view sync, restore last view."""
import os
from typing import Optional
from PySide6.QtCore import QTimer
from save_parser import Cat, STAT_NAMES
from mewgenics.utils.paths import APPDATA_CONFIG_DIR
from mewgenics.utils.config import _save_current_view, _load_current_view
from mewgenics.utils.localization import ROOM_DISPLAY
from mewgenics.utils.thresholds import (
    _load_threshold_preferences, _apply_threshold_preferences, _set_donation_planner_traits,
)
from mewgenics.views.family_tree import FamilyTreeBrowserView
from mewgenics.views.safe_breeding import SafeBreedingView
from mewgenics.views.breeding_partners import BreedingPartnersView
from mewgenics.views.room_optimizer import RoomOptimizerView
from mewgenics.views.perfect_planner import PerfectCatPlannerView
from mewgenics.views.calibration import CalibrationView
from mewgenics.views.mutation_planner import MutationDisorderPlannerView
from mewgenics.views.furniture import FurnitureView
from mewgenics.views.manual_scoring import ManualScoringView
from mewgenics.views.recommendations import RecommendationsView
from mewgenics.views.assistant import AssistantView
from breed_priority import BreedPriorityView
from mewgenics.utils.abilities import _mutation_display_name, _ability_tip


# Secondary views shown in the content area instead of the roster table:
# (view key, MainWindow view attribute, sidebar button attribute).
# The key is also the persisted "current view" name, the navigation-history
# view kind and the _view_generation key; _ensure_<key>_view builds it.
_SECONDARY_VIEWS: tuple[tuple[str, str, str], ...] = (
    ("tree", "_tree_view", "_btn_tree_view"),
    ("safe_breeding", "_safe_breeding_view", "_btn_safe_breeding_view"),
    ("breeding_partners", "_breeding_partners_view", "_btn_breeding_partners_view"),
    ("room_optimizer", "_room_optimizer_view", "_btn_room_optimizer"),
    ("perfect_planner", "_perfect_planner_view", "_btn_perfect_planner"),
    ("calibration", "_calibration_view", "_btn_calibration"),
    ("mutation_planner", "_mutation_planner_view", "_btn_mutation_planner"),
    ("furniture", "_furniture_view", "_btn_furniture_view"),
    ("manual_scoring", "_manual_scoring_view", "_btn_manual_scoring"),
    ("breed_priority", "_breed_priority_view", "_btn_breed_priority"),
    ("recommendations", "_recommendations_view", "_btn_recommendations"),
    ("assistant", "_assistant_view", "_btn_assistant"),
)
_VIEW_ATTR_BY_KEY: dict[str, str] = {key: attr for key, attr, _btn in _SECONDARY_VIEWS}


class ViewsMixin:
    """Secondary views: lazy construction, switching, cross-view sync, restore last view."""

    def _refresh_threshold_runtime(self, cats: list[Cat] | None = None):
        _apply_threshold_preferences(_load_threshold_preferences(), cats if cats is not None else self._cats)

    def _sync_donation_planner_traits(self):
        traits = self._mutation_planner_view.get_selected_traits() if self._mutation_planner_view is not None else []
        _set_donation_planner_traits(traits)
        room_key = None
        if self._active_btn is not None:
            for key, btn in self._room_btns.items():
                if btn is self._active_btn:
                    room_key = key
                    break
        self._refresh_threshold_sensitive_ui(room_key)
        self._update_threshold_button_copy()

    def _refresh_threshold_sensitive_ui(self, room_key=None):
        # Thresholds or Detailed Scoring changed: [EXC]/[DON] badges may differ.
        if hasattr(self, "_source_model") and hasattr(self, "_table"):
            self._source_model.invalidate_cache()
            self._table.viewport().update()
        if hasattr(self, "_proxy_model"):
            self._proxy_model.invalidate()
        self._refresh_filter_button_counts()
        self._refresh_bulk_view_buttons(room_key)
        self._update_count()

    def _on_detailed_scores_changed(self):
        """Detailed Scoring finished a run — refresh donation/exceptional UI
        when the user has the Detailed score source active."""
        from mewgenics.utils.thresholds import SCORE_SOURCE
        if SCORE_SOURCE != "detailed":
            return
        self._refresh_threshold_sensitive_ui()

    def _sync_room_config_views(self):
        if self._room_optimizer_view is None or self._perfect_planner_view is None:
            return
        self._perfect_planner_view.sync_from_room_config(
            self._room_optimizer_view.get_room_config(),
            available_rooms=self._room_optimizer_view.get_available_rooms(),
        )

    # ── View data generation tracking ─────────────────────────────────

    def _bump_cats_generation(self):
        """Increment the generation counter whenever cat data changes."""
        self._cats_generation += 1

    def _set_view_cats_if_needed(self, view_key: str, view, cats):
        """Push cats to *view* only when data has changed since the last push."""
        if self._view_generation.get(view_key) == self._cats_generation:
            return  # already up-to-date
        view.set_cats(cats)
        self._view_generation[view_key] = self._cats_generation

    # ── Deferred view construction ───────────────────────────────────
    #
    # Secondary views are built lazily so the window appears fast.
    # Each _ensure_*() method constructs the view if it is still None,
    # adds it to the content layout, wires signals, and pushes cat data.
    # The idle chain (_deferred_build_views) calls them in priority
    # order after the save finishes loading.

    def _push_cats_to_view_if_loaded(self, view_key: str, view):
        """Push current cat data to a freshly-built view if cats are loaded."""
        if self._cats and view is not None:
            view.set_cats(self._cats)
            self._view_generation[view_key] = self._cats_generation

    def _ensure_room_optimizer_view(self):
        if self._room_optimizer_view is not None:
            return
        self._room_optimizer_view = RoomOptimizerView(self)
        self._room_optimizer_view.hide()
        self._content_vb.addWidget(self._room_optimizer_view, 1)
        self._room_optimizer_view.room_priority_panel.configChanged.connect(self._sync_room_config_views)
        self._room_optimizer_view.cat_locator.set_navigate_to_cat_callback(self._navigate_to_cat)
        self._room_optimizer_view.set_navigate_to_pair_callback(self._navigate_to_cat_pair)
        # Wire to mutation planner if it's already built
        if self._mutation_planner_view is not None:
            self._room_optimizer_view.set_planner_view(self._mutation_planner_view)
        self._push_cats_to_view_if_loaded("room_optimizer", self._room_optimizer_view)

    def _ensure_mutation_planner_view(self):
        if self._mutation_planner_view is not None:
            return
        self._mutation_planner_view = MutationDisorderPlannerView(self)
        self._mutation_planner_view.hide()
        self._content_vb.addWidget(self._mutation_planner_view, 1)
        self._mutation_planner_view.traitsChanged.connect(self._sync_donation_planner_traits)
        self._mutation_planner_view.set_navigate_to_cat_callback(self._navigate_to_cat)
        # Wire to room optimizer if it was built first (normal order)
        if self._room_optimizer_view is not None:
            self._room_optimizer_view.set_planner_view(self._mutation_planner_view)
        self._push_cats_to_view_if_loaded("mutation_planner", self._mutation_planner_view)

    def _ensure_manual_scoring_view(self):
        if self._manual_scoring_view is not None:
            return
        self._manual_scoring_view = ManualScoringView(self)
        self._manual_scoring_view.hide()
        self._content_vb.addWidget(self._manual_scoring_view, 1)
        self._manual_scoring_view._auto_calc_chk.toggled.connect(self._sync_manual_scoring_auto_calc_action)
        self._push_cats_to_view_if_loaded("manual_scoring", self._manual_scoring_view)

    def _sync_manual_scoring_auto_calc_action(self, checked: bool):
        if hasattr(self, "_manual_scoring_auto_calc_action"):
            self._manual_scoring_auto_calc_action.blockSignals(True)
            self._manual_scoring_auto_calc_action.setChecked(checked)
            self._manual_scoring_auto_calc_action.blockSignals(False)

    def _ensure_perfect_planner_view(self):
        if self._perfect_planner_view is not None:
            return
        self._perfect_planner_view = PerfectCatPlannerView(self)
        self._perfect_planner_view.hide()
        self._content_vb.addWidget(self._perfect_planner_view, 1)
        self._perfect_planner_view.cat_locator.set_navigate_to_cat_callback(self._navigate_to_cat)
        self._perfect_planner_view.offspring_tracker.set_navigate_to_cat_callback(self._navigate_to_cat)
        if self._mutation_planner_view is not None:
            self._perfect_planner_view.set_mutation_planner_view(self._mutation_planner_view)
        self._push_cats_to_view_if_loaded("perfect_planner", self._perfect_planner_view)

    def _ensure_safe_breeding_view(self):
        if self._safe_breeding_view is not None:
            return
        self._safe_breeding_view = SafeBreedingView(self)
        self._safe_breeding_view.set_navigate_to_pair_callback(self._navigate_to_cat_pair)
        self._safe_breeding_view.hide()
        self._content_vb.addWidget(self._safe_breeding_view, 1)
        self._push_cats_to_view_if_loaded("safe_breeding", self._safe_breeding_view)

    def _ensure_breeding_partners_view(self):
        if self._breeding_partners_view is not None:
            return
        self._breeding_partners_view = BreedingPartnersView(self)
        self._breeding_partners_view.set_navigate_to_cat_callback(self._navigate_to_cat_by_name)
        self._breeding_partners_view.hide()
        self._content_vb.addWidget(self._breeding_partners_view, 1)
        self._push_cats_to_view_if_loaded("breeding_partners", self._breeding_partners_view)

    def _ensure_tree_view(self):
        if self._tree_view is not None:
            return
        self._tree_view = FamilyTreeBrowserView(self)
        self._tree_view.hide()
        self._content_vb.addWidget(self._tree_view, 1)
        self._push_cats_to_view_if_loaded("tree", self._tree_view)

    def _ensure_recommendations_view(self):
        if self._recommendations_view is not None:
            return
        self._recommendations_view = RecommendationsView(self)
        self._recommendations_view.hide()
        self._content_vb.addWidget(self._recommendations_view, 1)
        self._recommendations_view.set_navigate_to_cat_callback(self._navigate_to_cat)
        self._recommendations_view.set_select_cats_callback(self._navigate_to_cats)
        # Context is pushed in _present_recommendations_view.

    def _ensure_assistant_view(self):
        if self._assistant_view is not None:
            return
        self._assistant_view = AssistantView(self)
        self._assistant_view.hide()
        self._content_vb.addWidget(self._assistant_view, 1)
        self._assistant_view.set_navigate_to_cat_callback(self._navigate_to_cat)

    def _ensure_furniture_view(self):
        if self._furniture_view is not None:
            return
        self._furniture_view = FurnitureView(self)
        self._furniture_view.hide()
        self._content_vb.addWidget(self._furniture_view, 1)
        # FurnitureView uses set_context(), not set_cats() — pushed in _on_save_loaded

    def _ensure_calibration_view(self):
        if self._calibration_view is not None:
            return
        self._calibration_view = CalibrationView(self)
        self._calibration_view.calibrationChanged.connect(self._on_calibration_changed)
        self._calibration_view.hide()
        self._content_vb.addWidget(self._calibration_view, 1)
        # CalibrationView uses set_context(), not set_cats() — pushed in _on_save_loaded

    def _ensure_breed_priority_view(self):
        if self._breed_priority_view is not None:
            return
        ratings_path = os.path.join(APPDATA_CONFIG_DIR, "breed_priority.json")
        self._breed_priority_view = BreedPriorityView(
            ratings_path,
            list(STAT_NAMES),
            ROOM_DISPLAY,
            _mutation_display_name,
            _ability_tip,
        )
        self._breed_priority_view.hide()
        self._content_vb.addWidget(self._breed_priority_view, 1)
        self._breed_priority_view.detailed_scores_updated.connect(self._on_detailed_scores_changed)
        self._push_cats_to_view_if_loaded("breed_priority", self._breed_priority_view)

    def _build_all_views(self):
        """Build all secondary views eagerly during init."""
        self._ensure_room_optimizer_view()
        self._ensure_mutation_planner_view()
        self._ensure_manual_scoring_view()
        self._ensure_breed_priority_view()
        self._ensure_perfect_planner_view()
        self._ensure_safe_breeding_view()
        self._ensure_breeding_partners_view()
        self._ensure_tree_view()
        self._ensure_furniture_view()
        self._ensure_calibration_view()

    # ── View switching ─────────────────────────────────────────────────
    #
    # Every secondary view follows the same show sequence: build it if
    # needed, clear the active room-filter button, hide the roster header
    # and table plus every other secondary view, refresh and show the
    # target, then check only the target's sidebar button.  The shared
    # sequence lives in _show_secondary_view(); per-view data refresh is in
    # the _present_*() hooks.  The _show_*_view / _open_* names are kept as
    # thin wrappers because signals, navigation and tests call them.

    def _hide_secondary_views(self, except_key: Optional[str] = None):
        for key, view_attr, _btn_attr in _SECONDARY_VIEWS:
            if key == except_key:
                continue
            view = getattr(self, view_attr, None)
            if view is not None:
                view.hide()

    def _check_view_button(self, active_key: Optional[str]):
        """Check the sidebar button for *active_key*; uncheck all the others."""
        for key, _view_attr, btn_attr in _SECONDARY_VIEWS:
            if hasattr(self, btn_attr):
                getattr(self, btn_attr).setChecked(key == active_key)

    def _show_secondary_view(self, key: str):
        """Switch the content area to the secondary view registered as *key*."""
        getattr(self, f"_ensure_{key}_view")()
        if self._active_btn is not None:
            self._active_btn.setChecked(False)
        self._active_btn = None
        if hasattr(self, "_header"):
            self._header.hide()
        if hasattr(self, "_table_view_container"):
            self._table_view_container.hide()
        self._hide_secondary_views(except_key=key)
        view = getattr(self, _VIEW_ATTR_BY_KEY[key])
        if view is not None:
            present = getattr(self, f"_present_{key}_view", None)
            if present is not None:
                present(view)
            else:
                self._set_view_cats_if_needed(key, view, self._cats)
                view.show()
        self._check_view_button(key)

    def _present_safe_breeding_view(self, view):
        view.set_quality_mode(self._safe_breeding_quality_mode, refresh=False)
        self._set_view_cats_if_needed("safe_breeding", view, self._cats)
        view.show()

    def _present_perfect_planner_view(self, view):
        view.show()
        if self._view_generation.get("perfect_planner") != self._cats_generation:
            view.set_loading_state(True)
            cats = list(self._cats)
            gen = self._cats_generation
            def _deferred_set(cats=cats, gen=gen):
                self._perfect_planner_view.set_cats(cats)
                self._view_generation["perfect_planner"] = gen
            QTimer.singleShot(0, _deferred_set)

    def _present_calibration_view(self, view):
        # CalibrationView uses set_context(), not set_cats().
        if self._current_save and self._view_generation.get("calibration") != self._cats_generation:
            view.set_context(self._current_save, self._cats)
            self._view_generation["calibration"] = self._cats_generation
        view.show()

    def _present_recommendations_view(self, view):
        # Always recompute: Must Breed, exclusions and thresholds change without
        # bumping the cats generation, and the work is quick.
        view.set_context(self._cats, getattr(self, "_accessible_cat_keys", set()))
        self._view_generation["recommendations"] = self._cats_generation
        view.show()

    def _present_assistant_view(self, view):
        view.set_context(self._cats, getattr(self, "_accessible_cat_keys", set()),
                         getattr(self, "_current_save", "") or "")
        view.show()

    def _present_furniture_view(self, view):
        # FurnitureView uses set_context(), not set_cats().
        if self._current_save and self._view_generation.get("furniture") != self._cats_generation:
            view.set_context(self._cats, self._furniture, self._furniture_data, available_rooms=self._available_house_rooms)
            self._view_generation["furniture"] = self._cats_generation
        view.show()

    def _show_table_view(self):
        self._hide_secondary_views()
        if hasattr(self, "_header"):
            self._header.show()
        if hasattr(self, "_table_view_container"):
            self._table_view_container.show()
        self._check_view_button(None)

    def _show_tree_view(self):
        self._show_secondary_view("tree")

    def _show_safe_breeding_view(self):
        self._show_secondary_view("safe_breeding")

    def _show_breeding_partners_view(self):
        self._show_secondary_view("breeding_partners")

    def _show_room_optimizer_view(self):
        self._show_secondary_view("room_optimizer")

    def _show_perfect_planner_view(self):
        self._show_secondary_view("perfect_planner")

    def _show_calibration_view(self):
        self._show_secondary_view("calibration")

    def _show_mutation_planner_view(self):
        self._show_secondary_view("mutation_planner")

    def _show_furniture_view(self):
        self._show_secondary_view("furniture")

    def _show_manual_scoring_view(self):
        self._show_secondary_view("manual_scoring")

    def _show_breed_priority_view(self):
        self._show_secondary_view("breed_priority")

    # ── Opening views from the sidebar / context menus ─────────────────
    #
    # _open_* differ from _show_* in that they record a navigation-history
    # entry and persist the choice as the view to restore on next launch.

    def _open_secondary_view(self, key: str):
        self._push_nav_history()
        _save_current_view(key)
        self._show_secondary_view(key)

    def _select_first_selected_cat_in(self, view):
        rows = list({
            self._proxy_model.mapToSource(idx).row()
            for idx in self._table.selectionModel().selectedRows()
        })
        cats = [c for r in rows[:1] if (c := self._source_model.cat_at(r)) is not None]
        if cats and view is not None:
            view.select_cat(cats[0])

    def _open_tree_browser(self):
        self._open_secondary_view("tree")
        self._select_first_selected_cat_in(self._tree_view)

    def _open_tree_for_cat(self, cat: Cat):
        if cat is None:
            return
        self._navigate_to_cat(cat.db_key)
        self._open_tree_browser()

    def _open_safe_breeding_view(self, quality: Optional[bool] = None):
        self._push_nav_history()
        if quality is not None:
            self._safe_breeding_quality_mode = bool(quality)
        _save_current_view("safe_breeding")
        self._show_safe_breeding_view()
        self._select_first_selected_cat_in(self._safe_breeding_view)

    def _open_safe_breeding_for_cat(self, cat: Cat, quality: Optional[bool] = None):
        if cat is None:
            return
        self._navigate_to_cat(cat.db_key)
        self._open_safe_breeding_view(quality=quality)

    def _open_perfect_planner_for_cat(self, cat: Cat):
        if cat is None:
            return
        self._navigate_to_cat(cat.db_key)
        self._open_perfect_planner_view()

    def _open_breeding_partners_view(self):
        self._open_secondary_view("breeding_partners")

    def _open_room_optimizer(self):
        self._open_secondary_view("room_optimizer")

    def _open_perfect_planner_view(self):
        self._open_secondary_view("perfect_planner")

    def _open_calibration_view(self):
        self._open_secondary_view("calibration")

    def _open_mutation_planner_view(self):
        self._open_secondary_view("mutation_planner")

    def _open_recommendations_view(self):
        self._open_secondary_view("recommendations")

    def _open_assistant_view(self):
        self._open_secondary_view("assistant")

    def _open_furniture_view(self):
        self._open_secondary_view("furniture")

    def _open_manual_scoring_view(self):
        self._open_secondary_view("manual_scoring")

    def _open_breed_priority_view(self):
        self._open_secondary_view("breed_priority")

    def _restore_current_view(self):
        """Restore the last-used view after a save is loaded."""
        view = _load_current_view()
        if view == "fight_club":
            if hasattr(self, "_btn_all"):
                self._filter(None, self._btn_all)
            else:
                self._show_table_view()
        elif view in _VIEW_ATTR_BY_KEY:
            self._show_secondary_view(view)
