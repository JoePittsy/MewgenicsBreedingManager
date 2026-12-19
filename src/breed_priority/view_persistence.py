"""Ratings/settings JSON persistence and 5-slot profile management for BreedPriorityView.

Mixin for :class:`breed_priority.BreedPriorityView`; relies on state
initialised in ``BreedPriorityView.__init__``.
"""

import os
import json
import tempfile
from error_logging import log_suppressed

from PySide6.QtWidgets import QWidget
from PySide6.QtCore import Qt

from .filters import FilterState
from .scoring import BREED_PRIORITY_WEIGHTS, ability_base, is_basic_trait
from .columns import COL_SCORE, COL_CW_SECTION_START, _ALL_HEADERS, _SEP_COLS
from .complex_weights import ComplexWeight
from .profiles import (
    build_profile_bar as _build_profile_bar_impl,
    update_profile_bar as _update_profile_bar_impl,
    handle_profile_load as _handle_profile_load_impl,
    handle_profile_save as _handle_profile_save_impl,
    handle_profile_delete as _handle_profile_delete_impl,
)


class PersistenceMixin:
    """BreedPriorityView: ratings/settings persistence and profile slots."""

    # ── Persistence ───────────────────────────────────────────────────────────

    def _load_ratings(self):
        if not os.path.exists(self._ratings_path):
            return
        try:
            with open(self._ratings_path, "r", encoding="utf-8") as f:
                data = json.load(f)
        except Exception:
            return

        # ── Profiles: load first so a failure below can never wipe them ──
        try:
            self._active_profile = int(data.get("active_profile", 1))
            self._loaded_profile = int(data.get("loaded_profile", 1))
            self._profiles = {
                int(k): v for k, v in data.get("profiles", {}).items()
            }
            self._profile_snapshot = self._profiles.get(self._loaded_profile, {})
            self._profile_name_text = self._profile_snapshot.get("name", "")
            self._profile_traits_only = bool(data.get("profile_traits_only", False))
        except Exception:
            log_suppressed()

        # ── Trait ratings ──
        try:
            for section in ("abilities", "mutations"):
                for trait, val in data.get(section, {}).items():
                    if val in (-1, 0, 1, 2):
                        self._ma_ratings[trait] = val
        except Exception:
            log_suppressed()

        # ── Complex Weights — migrate global → per-profile, then load from profile ──
        try:
            _global_cws = data.get("complex_weights", [])
            if _global_cws and isinstance(_global_cws, list):
                # One-time migration: seed any profile slot that has no CW key yet.
                for _slot_data in self._profiles.values():
                    if "complex_weights" not in _slot_data:
                        _slot_data["complex_weights"] = list(_global_cws)
            _profile_cws = self._profile_snapshot.get("complex_weights", [])
            if isinstance(_profile_cws, list):
                self._complex_weights = [ComplexWeight.from_dict(d) for d in _profile_cws]
        except Exception:
            log_suppressed()

        # ── Scope, weights, display settings ──
        try:
            self._saved_scope = data.get("scope", {})
            for key in BREED_PRIORITY_WEIGHTS:
                if key in data.get("weights", {}):
                    self._weights[key] = float(data["weights"][key])
            _old_trait_w = data.get("weights", {}).get("unique_ma_max")
            if _old_trait_w is not None and not any(
                k in data.get("weights", {})
                for k in ("trait_top_priority", "trait_desirable", "trait_undesirable")
            ):
                _old_trait_w = float(_old_trait_w)
                self._weights["trait_top_priority"] = _old_trait_w
                self._weights["trait_desirable"] = _old_trait_w
                self._weights["trait_undesirable"] = -_old_trait_w
            self._hide_kittens = bool(data.get("hide_kittens", False))
            self._hide_out_of_scope = bool(data.get("hide_out_of_scope", False))
            self._use_current_stats = bool(data.get("use_current_stats", False))
            self._add_mutation_stats = bool(data.get("add_mutation_stats", False))
            _sv = data.get("display_mode", "values" if data.get("show_values", False) else "score")
            # Migrate old "heatmap" display mode → toggle
            if _sv == "heatmap":
                self._display_mode = "score"
                self._heatmap_on = True
            else:
                self._display_mode = _sv if _sv in ("score", "values", "both") else "score"
                self._heatmap_on = bool(data.get("heatmap_on", False))
            self._heat_algo = data.get("heat_algo", "column")
            if self._heat_algo not in ("column", "row"):
                self._heat_algo = "column"
            self._show_stats = bool(data.get("show_stats", False))
            _saved_sort = int(data.get("sort_col", COL_SCORE))
            # Allow sort on CW columns; reset to Score if separator, layout changed, or out of range.
            _col_layout_changed = data.get("col_count", 0) != len(_ALL_HEADERS)
            _enabled_cw_count = sum(1 for cw in self._complex_weights if cw.enabled)
            _max_valid_col = COL_CW_SECTION_START + _enabled_cw_count - 1
            if _saved_sort in _SEP_COLS or _saved_sort > _max_valid_col or _col_layout_changed:
                _saved_sort = COL_SCORE
            self._sort_col = _saved_sort
            self._sort_order = (
                Qt.DescendingOrder if data.get("sort_desc", True)
                else Qt.AscendingOrder
            )
        except Exception:
            log_suppressed()

        # ── Filters ──
        try:
            if "filters" in data:
                self._filters = FilterState.from_dict(data["filters"])
            self._filters_enabled = data.get("filters_enabled", True)
        except Exception:
            log_suppressed()

        # ── Column widths ──
        try:
            _raw_cw = data.get("col_widths", {})
            _saved_col_count = data.get("col_count", 0)
            _cur_col_count = len(_ALL_HEADERS)
            if _saved_col_count != _cur_col_count:
                # Column layout changed — discard stale saved widths
                _raw_cw = {}
            if _raw_cw and all(isinstance(v, dict) for v in _raw_cw.values()):
                # New per-mode format: {"score": {"0": 120, ...}, ...}
                self._col_widths = {
                    mode: {int(k): int(v) for k, v in widths.items()}
                    for mode, widths in _raw_cw.items()
                    if mode in ("score", "values", "both")
                }
            elif _raw_cw:
                # Old flat format: {"0": 120, ...} → copy to all modes
                _flat = {int(k): int(v) for k, v in _raw_cw.items()}
                self._col_widths = {m: dict(_flat) for m in ("score", "values", "both")}
        except Exception:
            log_suppressed()

        # ── Bottom pane sizes ──
        try:
            _bps = data.get("bottom_pane_sizes", [])
            if isinstance(_bps, list) and len(_bps) == 4 and all(isinstance(x, int) for x in _bps):
                self._bottom_pane_sizes = _bps
        except Exception:
            log_suppressed()

        # ── Trait table column widths ──
        try:
            _tcw = data.get("trait_col_widths", {})
            if isinstance(_tcw, dict):
                self._trait_col_widths = {int(k): int(v) for k, v in _tcw.items()}
        except Exception:
            log_suppressed()

        # ── Main splitter sizes (left panel vs right side) ──
        try:
            _ms = data.get("main_splitter_sizes", [])
            if isinstance(_ms, list) and len(_ms) == 2 and all(isinstance(x, int) and x >= 0 for x in _ms):
                self._main_splitter_sizes = list(_ms)
        except Exception:
            log_suppressed()

        # ── Vertical splitter sizes (score table vs trait section) ──
        try:
            _vs = data.get("vert_splitter_sizes", [])
            if isinstance(_vs, list) and len(_vs) == 2 and all(isinstance(x, int) and x >= 0 for x in _vs):
                self._vert_splitter_sizes = list(_vs)
        except Exception:
            log_suppressed()

    def _profiles_safe(self) -> dict:
        """Return self._profiles, but if it's empty and the on-disk file already
        has profiles, return those instead.

        The delete-profile handler prevents deleting the last profile, so
        self._profiles should never legitimately be empty once profiles have
        been saved.  An empty dict here indicates a bug (e.g. an early save
        call before _load_ratings ran properly).  Reading back from disk is a
        cheap safety net that prevents silently wiping saved profiles.
        """
        if self._profiles:
            return self._profiles
        try:
            if os.path.exists(self._ratings_path):
                with open(self._ratings_path, "r", encoding="utf-8") as _f:
                    _on_disk = json.load(_f).get("profiles", {})
                    if _on_disk:
                        return {int(k): v for k, v in _on_disk.items()}
        except Exception:
            log_suppressed()
        return {}

    def _save_ratings(self):
        ability_set = {
            ability_base(a)
            for c in self._cats
            for a in list(c.abilities) + list(c.passive_abilities) + list(getattr(c, 'disorders', []))
            if not is_basic_trait(a)
        }
        mutation_set = {m for c in self._cats for m in list(c.mutations) + list(getattr(c, 'defects', []))}
        data = {
            "abilities": {k: v for k, v in self._ma_ratings.items() if k in ability_set},
            "mutations": {k: v for k, v in self._ma_ratings.items() if k in mutation_set},
            "scope": self._saved_scope,
            "weights": self._weights,
            "hide_kittens": self._hide_kittens,
            "hide_out_of_scope": self._hide_out_of_scope,
            "use_current_stats": self._use_current_stats,
            "add_mutation_stats": self._add_mutation_stats,
            "display_mode": self._display_mode,
            "heatmap_on": self._heatmap_on,
            "heat_algo": self._heat_algo,
            "show_stats": self._show_stats,
            "sort_col": self._sort_col,
            "sort_desc": self._sort_order == Qt.DescendingOrder,
            "filters": self._filters.to_dict(),
            "filters_enabled": self._filters_enabled,
            "col_widths": {
                mode: {str(k): v for k, v in widths.items()}
                for mode, widths in self._col_widths.items()
            },
            "col_count": len(_ALL_HEADERS),
            "bottom_pane_sizes": (
                list(self._bottom_hs.sizes()) if hasattr(self, "_bottom_hs") else []
            ),
            "trait_col_widths": {str(k): v for k, v in self._trait_col_widths.items()},
            "main_splitter_sizes": (
                list(self._main_hs.sizes()) if hasattr(self, "_main_hs") else list(self._main_splitter_sizes)
            ),
            "vert_splitter_sizes": (
                list(self._right_vs.sizes()) if hasattr(self, "_right_vs") else list(self._vert_splitter_sizes)
            ),
            # Profile slots (separate from working state)
            "active_profile": self._active_profile,
            "loaded_profile": self._loaded_profile,
            "profiles": {str(k): v for k, v in self._profiles_safe().items()},
            "profile_traits_only": self._profile_traits_only,
        }
        try:
            _dir = os.path.dirname(self._ratings_path) or "."
            os.makedirs(_dir, exist_ok=True)
            _fd, _tmp = tempfile.mkstemp(dir=_dir, suffix=".tmp")
            try:
                with os.fdopen(_fd, "w", encoding="utf-8") as _f:
                    json.dump(data, _f, indent=2)
                os.replace(_tmp, self._ratings_path)
            except Exception:
                try:
                    os.unlink(_tmp)
                except Exception:
                    log_suppressed()
        except Exception:
            pass
        self._update_profile_bar()

    def save_session_state(self) -> None:
        """Flush any pending state to disk immediately (called on app close)."""
        if hasattr(self, "_col_save_timer"):
            self._col_save_timer.stop()
        self._save_ratings()

    # ── Profile management ─────────────────────────────────────────────────────

    def _serialize_current(self) -> dict:
        """Snapshot of all current settings in profile-blob format."""
        return {
            "name": self._profile_name_text,
            "ma_ratings": dict(self._ma_ratings),
            "scope": self._saved_scope,
            "weights": dict(self._weights),
            "hide_kittens": self._hide_kittens,
            "hide_out_of_scope": self._hide_out_of_scope,
            "use_current_stats": self._use_current_stats,
            "add_mutation_stats": self._add_mutation_stats,
            "display_mode": self._display_mode,
            "heatmap_on": self._heatmap_on,
            "heat_algo": self._heat_algo,
            "show_stats": self._show_stats,
            "sort_col": self._sort_col,
            "sort_desc": self._sort_order == Qt.DescendingOrder,
            "filters": self._filters.to_dict(),
            "filters_enabled": self._filters_enabled,
            "complex_weights": [cw.to_dict() for cw in self._complex_weights],
        }

    def _is_dirty(self) -> bool:
        """True if current settings differ from the last-loaded profile snapshot."""
        if not self._profile_snapshot:
            return False
        if self._profile_traits_only:
            return self._ma_ratings != self._profile_snapshot.get("ma_ratings", {})
        return self._serialize_current() != self._profile_snapshot

    def _apply_profile_data(self, data: dict):
        """Apply a profile blob to all instance vars and refresh every UI widget."""
        # Weights
        new_w = data.get("weights", {})
        _old_trait_w = new_w.get("unique_ma_max")
        if _old_trait_w is not None and not any(
            k in new_w for k in ("trait_top_priority", "trait_desirable", "trait_undesirable")
        ):
            _old_trait_w = float(_old_trait_w)
            new_w = dict(new_w)
            new_w["trait_top_priority"] = _old_trait_w
            new_w["trait_desirable"] = _old_trait_w
            new_w["trait_undesirable"] = -_old_trait_w
        for key in BREED_PRIORITY_WEIGHTS:
            self._weights[key] = float(new_w.get(key, BREED_PRIORITY_WEIGHTS[key]))
        if self._weight_spins:
            self._populating = True
            for key, spin in self._weight_spins.items():
                spin.blockSignals(True)
                spin.setValue(self._weights.get(key, BREED_PRIORITY_WEIGHTS[key]))
                spin.blockSignals(False)
            self._populating = False

        # Trait ratings
        self._ma_ratings = {k: v for k, v in data.get("ma_ratings", {}).items()
                            if v in (-1, 0, 1, 2)}

        # Scope
        self._saved_scope = data.get("scope", {})

        # Options
        self._hide_kittens        = bool(data.get("hide_kittens", False))
        self._hide_out_of_scope   = bool(data.get("hide_out_of_scope", False))
        self._use_current_stats   = bool(data.get("use_current_stats", False))
        self._add_mutation_stats  = bool(data.get("add_mutation_stats", False))
        _sv = data.get("display_mode", "values" if data.get("show_values", False) else "score")
        if _sv == "heatmap":
            self._display_mode = "score"
            self._heatmap_on = True
        else:
            self._display_mode = _sv if _sv in ("score", "values", "both") else "score"
            self._heatmap_on = bool(data.get("heatmap_on", False))
        _ha = data.get("heat_algo", "column")
        self._heat_algo         = _ha if _ha in ("column", "row") else "column"
        self._show_stats        = bool(data.get("show_stats", False))
        # Complex Weights
        _raw_cws = data.get("complex_weights", [])
        self._complex_weights = []
        if isinstance(_raw_cws, list):
            for _cw_d in _raw_cws:
                try:
                    self._complex_weights.append(ComplexWeight.from_dict(_cw_d))
                except Exception:
                    log_suppressed()
        if self._cw_dialog is not None:
            self._cw_dialog._cws = self._complex_weights
            self._cw_dialog._rebuild()

        _saved_sort = int(data.get("sort_col", COL_SCORE))
        _cw_enabled_count = sum(1 for cw in self._complex_weights if cw.enabled)
        _max_valid_cw_col = (COL_CW_SECTION_START + _cw_enabled_count - 1
                             if _cw_enabled_count else COL_SCORE)
        if _saved_sort in _SEP_COLS or _saved_sort > _max_valid_cw_col:
            _saved_sort = COL_SCORE
        self._sort_col          = _saved_sort
        self._sort_order        = (Qt.DescendingOrder if data.get("sort_desc", True)
                                   else Qt.AscendingOrder)
        if "filters" in data:
            self._filters = FilterState.from_dict(data["filters"])
        self._filters_enabled = data.get("filters_enabled", True)

        # Profile name
        self._profile_name_text = data.get("name", "")
        if hasattr(self, "_profile_name_edit"):
            self._profile_name_edit.blockSignals(True)
            self._profile_name_edit.setText(self._profile_name_text)
            self._profile_name_edit.blockSignals(False)

        # Stop here if UI hasn't been built yet
        if not hasattr(self, "_chk_hide_kittens"):
            return

        # Option checkboxes
        for chk, val in [
            (self._chk_hide_kittens,        self._hide_kittens),
            (self._chk_hide_out_of_scope,   self._hide_out_of_scope),
            (self._chk_use_current_stats,   self._use_current_stats),
            (self._chk_add_mutation_stats,  self._add_mutation_stats),
            (self._chk_show_stats,          self._show_stats),
        ]:
            chk.blockSignals(True)
            chk.setChecked(val)
            chk.blockSignals(False)

        # Segmented display-mode control
        if hasattr(self, "_btn_mode_score"):
            _mode_map = {"score": self._btn_mode_score,
                         "values": self._btn_mode_values,
                         "both": self._btn_mode_both}
            for _b in _mode_map.values():
                _b.blockSignals(True)
            _mode_map.get(self._display_mode, self._btn_mode_score).setChecked(True)
            for _b in _mode_map.values():
                _b.blockSignals(False)
            # Heatmap toggle
            self._btn_heatmap_toggle.blockSignals(True)
            self._btn_heatmap_toggle.setChecked(self._heatmap_on)
            self._btn_heatmap_toggle.blockSignals(False)
            self._update_heat_options_enabled()
            # Sync heat algo buttons
            _ha_map = {"column": self._btn_heat_col, "row": self._btn_heat_row}
            for _hb in _ha_map.values():
                _hb.blockSignals(True)
            _ha_map.get(self._heat_algo, self._btn_heat_col).setChecked(True)
            for _hb in _ha_map.values():
                _hb.blockSignals(False)
            self._apply_mode_col_widths()
        self._apply_stat_column_visibility()

        # Scope UI
        all_cats_on  = self._saved_scope.get("all_cats", True)
        saved_rooms  = self._saved_scope.get("rooms", {})
        self._chk_all_cats.blockSignals(True)
        self._chk_all_cats.setChecked(all_cats_on)
        self._chk_all_cats.blockSignals(False)
        for room, chk in self._room_checks.items():
            chk.blockSignals(True)
            chk.setChecked(all_cats_on or saved_rooms.get(room, False))
            chk.blockSignals(False)

        # Sort indicator
        _hdr = self._score_table.horizontalHeader()
        _hdr.blockSignals(True)
        _hdr.setSortIndicator(self._sort_col, self._sort_order)
        _hdr._sort_col = self._sort_col
        _hdr.blockSignals(False)

        # Trait tables + recompute
        if self._cats:
            for defect in getattr(self, "_defect_names", set()):
                if defect not in self._ma_ratings:
                    self._ma_ratings[defect] = -1
            self._selected_cat = None
            self._populate_trait_table(self._active_abilities_table, self._all_active_abilities)
            self._populate_trait_table(self._passive_abilities_table, self._all_passive_abilities)
            self._populate_trait_table(self._disorders_table, self._all_disorders)
            self._populate_trait_table(self._good_mutations_table, self._all_good_mutations)
            self._populate_trait_table(self._defects_table, self._all_defects)
        self.recompute()
        self._update_filter_btn()

    def _update_profile_bar(self):
        """Refresh profile button styles, name widgets, and status indicators."""
        if not hasattr(self, "_profile_widget_refs"):
            return
        _update_profile_bar_impl(
            self._profile_widget_refs,
            self._active_profile,
            self._loaded_profile,
            self._profiles,
            self._is_dirty(),
        )

    def _build_profile_bar(self) -> QWidget:
        """Build the centered profile selector bar above the score table."""
        bar, refs = _build_profile_bar_impl(
            parent=self,
            profile_name_text=self._profile_name_text,
            profile_traits_only=self._profile_traits_only,
            on_name_changed=self._on_profile_name_changed,
            on_traits_only_changed=self._on_traits_only_changed,
            on_btn_clicked=self._on_profile_btn_clicked,
            on_load=self._on_profile_load,
            on_save=self._on_profile_save,
            on_delete=self._on_profile_delete,
        )
        self._profile_widget_refs = refs
        self._profile_name_edit = refs["name_edit"]
        self._profile_sel_arrow_lbl = refs["sel_arrow_lbl"]
        self._profile_sel_name_lbl = refs["sel_name_lbl"]
        self._profile_btns = refs["profile_btns"]
        self._profile_load_btn = refs["load_btn"]
        self._profile_save_btn = refs["save_btn"]
        self._profile_delete_btn = refs["delete_btn"]
        self._profile_loaded_lbl = refs["loaded_lbl"]
        self._profile_dirty_lbl = refs["dirty_lbl"]
        self._chk_traits_only = refs["chk_traits_only"]
        self._update_profile_bar()
        return bar

    def _on_profile_name_changed(self, text: str):
        """User edited the profile name — update state and mark dirty."""
        self._profile_name_text = text
        self._save_ratings()

    def _on_traits_only_changed(self, state: int):
        self._profile_traits_only = bool(state)
        self._save_ratings()

    def _on_profile_btn_clicked(self, n: int):
        self._active_profile = n
        self._update_profile_bar()

    def _on_profile_load(self):
        profile_data = _handle_profile_load_impl(
            self, self._active_profile, self._profiles,
            self._profile_traits_only, self._is_dirty(),
        )
        if profile_data is None:
            return
        n = self._active_profile
        if self._profile_traits_only:
            self._ma_ratings = {k: v for k, v in profile_data.get("ma_ratings", {}).items()
                                 if v in (-1, 0, 1, 2)}
            self._profile_name_text = profile_data.get("name", "")
            if hasattr(self, "_profile_name_edit"):
                self._profile_name_edit.blockSignals(True)
                self._profile_name_edit.setText(self._profile_name_text)
                self._profile_name_edit.blockSignals(False)
            if self._cats:
                for defect in getattr(self, "_defect_names", set()):
                    if defect not in self._ma_ratings:
                        self._ma_ratings[defect] = -1
                self._selected_cat = None
                self._populate_trait_table(self._active_abilities_table, self._all_active_abilities)
                self._populate_trait_table(self._passive_abilities_table, self._all_passive_abilities)
                self._populate_trait_table(self._disorders_table, self._all_disorders)
                self._populate_trait_table(self._good_mutations_table, self._all_good_mutations)
                self._populate_trait_table(self._defects_table, self._all_defects)
            self.recompute()
        else:
            self._apply_profile_data(profile_data)
        self._loaded_profile = n
        self._active_profile = n
        self._profile_snapshot = dict(profile_data)
        self._save_ratings()

    def _on_profile_save(self):
        snapshot = _handle_profile_save_impl(
            self, self._active_profile, self._profiles,
            self._profile_traits_only, self._ma_ratings,
            self._serialize_current,
        )
        if snapshot is None:
            return
        n = self._active_profile
        self._profiles[n] = snapshot
        self._loaded_profile = n
        self._active_profile = n
        self._profile_snapshot = snapshot
        self._save_ratings()

    def _on_profile_delete(self):
        slot = _handle_profile_delete_impl(self, self._active_profile, self._profiles)
        if slot is None:
            return
        del self._profiles[slot]
        next_n = min(self._profiles.keys())
        self._apply_profile_data(self._profiles[next_n])
        self._loaded_profile = next_n
        self._active_profile = next_n
        self._profile_snapshot = dict(self._profiles[next_n])
        self._save_ratings()
