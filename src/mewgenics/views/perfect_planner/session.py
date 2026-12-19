"""Session-state persistence and cached-result restore for PerfectCatPlannerView."""
from __future__ import annotations

from error_logging import log_suppressed
import dataclasses
from typing import Optional

from PySide6.QtWidgets import QTableWidgetItem
from PySide6.QtCore import Qt, QByteArray
from PySide6.QtGui import QBrush, QColor

from save_parser import Cat

from mewgenics.utils.planner_state import (
    _load_planner_state_value, _save_planner_state_value, _active_cat_fingerprint,
)

from mewgenics.views.planner_traits import _planner_trait_color



def _jsonable_projection(projection):
    """PairProjection -> plain dict so the cached plan can be saved as JSON.

    Every reader uses dict-style access (``p["stat_ranges"]`` / ``p.get``),
    which PairProjection also supports, so restored results behave the same.
    """
    if dataclasses.is_dataclass(projection) and not isinstance(projection, type):
        return dataclasses.asdict(projection)
    return projection


class _PerfectPlannerSessionMixin:
    """Session state save/restore, cached plan results and reset-to-defaults."""

    def _session_state_payload(self, *, has_run: Optional[bool] = None) -> dict:
        state = dict(self._session_state) if isinstance(self._session_state, dict) else {}
        actions_table_header_state = ""
        try:
            actions_table_header_state = self._details_pane._actions_table.horizontalHeader().saveState().toBase64().data().decode("ascii")
        except Exception:
            actions_table_header_state = ""
        state.update({
            "min_stats": self._min_stats_input.text().strip(),
            "max_risk": self._max_risk_input.text().strip(),
            "min_compat_pct": int(self._min_compat_input.value()),
            "starter_pairs": int(self._starter_pairs_input.value()),
            "stimulation": int(self._stimulation_input.value()),
            "use_sa": bool(self._deep_optimize_btn.isChecked()),
            "avoid_lovers": bool(self._avoid_lovers_checkbox.isChecked()),
            "prefer_low_aggression": bool(self._prefer_low_aggression_checkbox.isChecked()),
            "prefer_high_libido": bool(self._prefer_high_libido_checkbox.isChecked()),
            "splitter_sizes": list(self._splitter.sizes()) if hasattr(self, "_splitter") else [],
            "bottom_splitter_sizes": list(self._bottom_splitter.sizes()) if hasattr(self, "_bottom_splitter") else [],
            "actions_table_header_state": actions_table_header_state,
        })
        if has_run is not None:
            state["has_run"] = bool(has_run)
        else:
            state["has_run"] = bool(state.get("has_run", False))
        return state

    def _save_session_state(self, *, has_run: Optional[bool] = None):
        if getattr(self, "_restoring_session_state", False):
            return
        self._session_state = self._session_state_payload(has_run=has_run)
        _save_planner_state_value("perfect_planner_state", self._session_state, self._save_path)

    @staticmethod
    def _cats_fingerprint(cats: list[Cat]) -> str:
        return _active_cat_fingerprint(cats)

    def _save_cached_results(self, stage_rows: list[dict], tracker_rows: list[dict],
                              locator_data: list[dict], summary_text: str):
        if not self._save_path:
            return
        # Build serializable stage data (strip Cat objects from actions)
        serializable_stages = []
        for stage in stage_rows:
            s = {
                "stage": stage.get("stage", ""),
                "goal": stage.get("goal", ""),
                "pairs": stage.get("pairs", 0),
                "coverage": stage.get("coverage", 0.0),
                "risk": stage.get("risk", 0.0),
                "mutation_ratio": stage.get("mutation_ratio", 0.0),
                "details": stage.get("details", ""),
                "summary": stage.get("summary", ""),
                "notes": stage.get("notes", []),
            }
            # Save lightweight action summaries (no Cat objects)
            actions = []
            for action in stage.get("actions", []):
                a = {
                    "action": action.get("action", ""),
                    "target": action.get("target", ""),
                    "risk": action.get("risk"),
                    "why": action.get("why", ""),
                    "children": action.get("children", ""),
                    "rotate": action.get("rotate", ""),
                    "coverage_value": action.get("coverage_value", 0.0),
                    "target_grid": action.get("target_grid"),
                    "detail_projection": _jsonable_projection(action.get("detail_projection")),
                    "mutation_summary": action.get("mutation_summary"),
                }
                # Replace Cat objects in parents with identifiers
                parents = action.get("parents", [])
                a["parent_keys"] = [
                    {"db_key": p.db_key, "name": p.name, "gender_display": p.gender_display}
                    if hasattr(p, "db_key") else p
                    for p in parents
                ]
                actions.append(a)
            s["actions"] = actions
            serializable_stages.append(s)

        # Serialize tracker rows (replace Cat objects with db_keys)
        serializable_tracker = []
        for row in tracker_rows:
            r = {
                "pair_index": row.get("pair_index"),
                "cat_a_key": row["cat_a"].db_key if hasattr(row.get("cat_a"), "db_key") else None,
                "cat_b_key": row["cat_b"].db_key if hasattr(row.get("cat_b"), "db_key") else None,
                "cat_a_name": f"{row['cat_a'].name} ({row['cat_a'].gender_display})" if hasattr(row.get("cat_a"), "name") else "",
                "cat_b_name": f"{row['cat_b'].name} ({row['cat_b'].gender_display})" if hasattr(row.get("cat_b"), "name") else "",
                "projection": _jsonable_projection(row.get("projection")),
                "risk": row.get("risk", 0.0),
                "coi": row.get("coi", 0.0),
                "shared": row.get("shared", (0, 0)),
                "source": row.get("source", "suggested"),
                "slot_index": row.get("slot_index"),
                "offspring_keys": [c.db_key for c in row.get("known_offspring", []) if hasattr(c, "db_key")],
            }
            serializable_tracker.append(r)

        payload = {
            "fingerprint": self._cats_fingerprint(self._cats),
            "stage_rows": serializable_stages,
            "tracker_rows": serializable_tracker,
            "locator_data": locator_data,
            "summary_text": summary_text,
        }
        _save_planner_state_value("perfect_planner_results", payload, self._save_path)

    def _load_cached_results(self) -> Optional[dict]:
        if not self._save_path or not self._cats:
            return None
        payload = _load_planner_state_value("perfect_planner_results", None, self._save_path)
        if not isinstance(payload, dict):
            return None
        if payload.get("fingerprint") != self._cats_fingerprint(self._cats):
            return None
        if not payload.get("stage_rows"):
            return None
        return payload

    def _restore_from_cached_results(self, cached: dict):
        """Repopulate tables from a cached result snapshot."""
        stage_rows = cached.get("stage_rows", [])
        tracker_rows = cached.get("tracker_rows", [])
        locator_data = cached.get("locator_data", [])
        summary_text = cached.get("summary_text", "")

        # Repopulate stage table
        self._table.setRowCount(0)
        self._details_pane.show_stage(None)

        cat_lookup = {c.db_key: c for c in self._cats}

        for row_idx, stage in enumerate(stage_rows):
            self._table.insertRow(row_idx)

            # Restore Cat objects in actions where possible
            for action in stage.get("actions", []):
                parent_keys = action.pop("parent_keys", [])
                parents = []
                for pk in parent_keys:
                    if isinstance(pk, dict) and "db_key" in pk:
                        cat = cat_lookup.get(pk["db_key"])
                        if cat is not None:
                            parents.append(cat)
                action["parents"] = parents

            stage_item = QTableWidgetItem(stage["stage"])
            stage_item.setData(Qt.UserRole, stage)
            stage_item.setTextAlignment(Qt.AlignCenter)

            goal_item = QTableWidgetItem(stage["goal"])
            pair_item = QTableWidgetItem(str(stage["pairs"]))
            pair_item.setTextAlignment(Qt.AlignCenter)

            coverage_value = float(stage["coverage"])
            coverage_item = QTableWidgetItem(f"{coverage_value:.1f}/7")
            coverage_item.setTextAlignment(Qt.AlignCenter)
            if coverage_value >= 6.0:
                coverage_item.setForeground(QBrush(QColor(98, 194, 135)))
            elif coverage_value >= 4.5:
                coverage_item.setForeground(QBrush(QColor(216, 181, 106)))
            else:
                coverage_item.setForeground(QBrush(QColor(190, 145, 40)))

            risk_value = float(stage["risk"])
            risk_item = QTableWidgetItem(f"{risk_value:.0f}%")
            risk_item.setTextAlignment(Qt.AlignCenter)
            if risk_value >= 20:
                risk_item.setForeground(QBrush(QColor(217, 119, 119)))
            elif risk_value > 0:
                risk_item.setForeground(QBrush(QColor(216, 181, 106)))
            else:
                risk_item.setForeground(QBrush(QColor(98, 194, 135)))

            details_item = QTableWidgetItem(stage["details"])
            mutation_ratio = float(stage.get("mutation_ratio", 0.0))
            if abs(mutation_ratio) > 1e-6:
                mutation_color = _planner_trait_color(mutation_ratio)
                mutation_color.setAlpha(85)
                stage_item.setBackground(QBrush(mutation_color))

            self._table.setItem(row_idx, 0, stage_item)
            self._table.setItem(row_idx, 1, goal_item)
            self._table.setItem(row_idx, 2, pair_item)
            self._table.setItem(row_idx, 3, coverage_item)
            self._table.setItem(row_idx, 4, risk_item)
            self._table.setItem(row_idx, 5, details_item)

        # Restore tracker rows (re-resolve Cat objects)
        restored_tracker: list[dict] = []
        for row in tracker_rows:
            cat_a = cat_lookup.get(row.get("cat_a_key"))
            cat_b = cat_lookup.get(row.get("cat_b_key"))
            if cat_a is None or cat_b is None:
                continue
            offspring = [cat_lookup[k] for k in row.get("offspring_keys", []) if k in cat_lookup]
            restored_tracker.append({
                "pair_index": row.get("pair_index", 0),
                "cat_a": cat_a,
                "cat_b": cat_b,
                "known_offspring": offspring,
                "projection": row.get("projection", {}),
                "risk": row.get("risk", 0.0),
                "coi": row.get("coi", 0.0),
                "shared": tuple(row.get("shared", (0, 0))),
                "source": row.get("source", "suggested"),
                "slot_index": row.get("slot_index"),
            })
        self._offspring_tracker.set_rows(restored_tracker)

        # Restore cat locator
        if locator_data:
            self._cat_locator.show_assignments(locator_data)

        # Restore summary
        if summary_text:
            self._summary.setText(summary_text)

        # Select first stage row
        if stage_rows:
            self._selected_stage_row = 0
            self._table.selectRow(0)
            self._show_stage_row(0)

    def _restore_session_state(self):
        state = _load_planner_state_value("perfect_planner_state", {}, self._save_path)
        if not isinstance(state, dict):
            state = {}
        self._session_state = state
        self._restoring_session_state = True
        try:
            self._min_stats_input.setText(str(state.get("min_stats", "") or ""))
            self._max_risk_input.setText(str(state.get("max_risk", "") or ""))
            self._min_compat_input.setValue(int(state.get("min_compat_pct", 15) or 0))
            self._starter_pairs_input.setValue(int(state.get("starter_pairs", 4) or 4))
            self._stimulation_input.setValue(int(state.get("stimulation", 50) or 50))
            self._deep_optimize_btn.setChecked(bool(state.get("use_sa", False)))
            self._avoid_lovers_checkbox.setChecked(bool(state.get("avoid_lovers", False)))
            self._prefer_low_aggression_checkbox.setChecked(bool(state.get("prefer_low_aggression", True)))
            self._prefer_high_libido_checkbox.setChecked(bool(state.get("prefer_high_libido", True)))
            splitter_sizes = state.get("splitter_sizes", [])
            if isinstance(splitter_sizes, list) and len(splitter_sizes) == 2:
                self._splitter.setSizes([
                    max(10, int(splitter_sizes[0] or 0)),
                    max(10, int(splitter_sizes[1] or 0)),
                ])
            bottom_splitter_sizes = state.get("bottom_splitter_sizes", [])
            if isinstance(bottom_splitter_sizes, list) and len(bottom_splitter_sizes) == 2:
                self._bottom_splitter.setSizes([
                    max(500, int(bottom_splitter_sizes[0] or 0)),
                    max(10, int(bottom_splitter_sizes[1] or 0)),
                ])
            actions_table_header_state = state.get("actions_table_header_state", "")
            if isinstance(actions_table_header_state, str) and actions_table_header_state:
                try:
                    self._details_pane._actions_table.horizontalHeader().restoreState(
                        QByteArray.fromBase64(actions_table_header_state.encode("ascii"))
                    )
                except Exception:
                    log_suppressed()
        finally:
            self._restoring_session_state = False

    def reset_to_defaults(self):
        """Restore the perfect planner to its default layout and input state.

        Preserves foundation pairs and offspring selections so the user does
        not lose curated data.
        """
        self._session_state = {}
        self._restoring_session_state = True
        try:
            self._min_stats_input.setText("")
            self._max_risk_input.setText("")
            self._min_compat_input.setValue(15)
            self._starter_pairs_input.setValue(4)
            self._stimulation_input.setValue(50)
            self._deep_optimize_btn.setChecked(False)
            self._avoid_lovers_checkbox.setChecked(False)
            self._prefer_low_aggression_checkbox.setChecked(True)
            self._prefer_high_libido_checkbox.setChecked(True)
            self._splitter.setSizes([200, 520])
            self._bottom_splitter.setSizes([760, 520])
        finally:
            self._restoring_session_state = False
        self.retranslate_ui()
        self._save_session_state(has_run=False)
