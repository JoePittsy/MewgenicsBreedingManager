"""Plan calculation (pair evaluation, SA refinement, stage table) for PerfectCatPlannerView."""
from __future__ import annotations

from typing import Optional

from PySide6.QtWidgets import QTableWidgetItem
from PySide6.QtCore import Qt
from PySide6.QtGui import QBrush, QColor

from save_parser import (
    Cat, STAT_NAMES, kinship_coi, get_parents,
    shared_ancestor_counts,
)
from breeding import (
    pair_projection, is_mutual_lover_pair,
    planner_inbreeding_penalty, planner_pair_allows_breeding,
    planner_pair_bias, score_pair as score_pair_factors,
    tracked_offspring, pair_breeding_compatibility,
)
from room_optimizer.parallel import run_parallel_p7p_sa

from mewgenics.constants import _room_key_from_display
from mewgenics.utils.localization import ROOM_DISPLAY, _tr
from mewgenics.utils.tags import _cat_tags
from mewgenics.utils.planner_state import _load_perfect_planner_foundation_pairs
from mewgenics.utils.optimizer_settings import (
    _saved_optimizer_search_temperature, _saved_optimizer_search_neighbors,
)
from mewgenics.utils.calibration import _trait_label_from_value
from mewgenics.utils.cat_analysis import (
    _cat_uid, _cat_base_sum, _pair_breakpoint_analysis,
)

from mewgenics.views.planner_traits import (
    _planner_trait_color, _planner_trait_summary_for_cat,
    _planner_trait_summary_for_pair,
)


class _PerfectPlannerCalculationMixin:
    """Builds the staged breeding plan and populates the stage/tracker tables."""

    def _run_sa_refinement(
        self,
        evaluated_pairs: list[dict],
        selected_pairs: list[dict],
        starter_pairs: int,
        sa_temperature: float,
        sa_neighbors: int,
    ) -> list[dict]:
        """Refine greedy pair picks using parallel simulated annealing."""
        if len(selected_pairs) < 2:
            return sorted(selected_pairs, key=lambda pair: pair["score"], reverse=True)

        pair_by_id = {pair["pair_index"]: pair for pair in evaluated_pairs}
        if len(pair_by_id) < 2:
            return sorted(selected_pairs, key=lambda pair: pair["score"], reverse=True)

        # Serialize pair data for subprocess workers (no Cat objects)
        serial_pairs = [
            {
                "pair_index": p["pair_index"],
                "cat_a_key": p["cat_a"].db_key,
                "cat_b_key": p["cat_b"].db_key,
                "score": p["score"],
            }
            for p in evaluated_pairs
        ]
        initial_ids = sorted(p["pair_index"] for p in selected_pairs)

        best_ids = run_parallel_p7p_sa(
            pair_data=serial_pairs,
            initial_ids=initial_ids,
            starter_pairs=starter_pairs,
            sa_temperature=sa_temperature,
            sa_neighbors=sa_neighbors,
        )

        refined = [pair_by_id[pid] for pid in best_ids if pid in pair_by_id]
        refined.sort(key=lambda pair: pair["score"], reverse=True)
        return refined

    def _calculate_plan(self):
        self._save_session_state(has_run=True)
        excluded_keys = getattr(self, "_excluded_keys", set())
        alive_cats = [c for c in self._cats if c.status != "Gone" and c.db_key not in excluded_keys]
        excluded_cats = [c for c in self._cats if c.status != "Gone" and c.db_key in excluded_keys]

        min_stats = 0
        try:
            if self._min_stats_input.text().strip():
                min_stats = int(self._min_stats_input.text().strip())
        except ValueError:
            pass

        max_risk = 10.0
        try:
            if self._max_risk_input.text().strip():
                max_risk = float(self._max_risk_input.text().strip())
        except ValueError:
            pass

        min_compat = max(0.0, min(1.0, float(self._min_compat_input.value()) / 100.0))

        starter_pairs = int(self._starter_pairs_input.value())
        stimulation = float(self._stimulation_input.value())
        sa_temperature = _saved_optimizer_search_temperature()
        sa_neighbors = _saved_optimizer_search_neighbors()
        use_sa = self._deep_optimize_btn.isChecked()
        avoid_lovers = self._avoid_lovers_checkbox.isChecked()
        prefer_low_aggression = self._prefer_low_aggression_checkbox.isChecked()
        prefer_high_libido = self._prefer_high_libido_checkbox.isChecked()
        self._sync_mutation_traits()
        planner_traits = list(self._mutation_planner_traits)

        def _mutation_payload(cat_a: Cat, cat_b: Cat) -> dict:
            if not planner_traits:
                return {}
            return {
                "pair": _planner_trait_summary_for_pair(cat_a, cat_b, planner_traits),
                "parents": [
                    _planner_trait_summary_for_cat(cat_a, planner_traits),
                    _planner_trait_summary_for_cat(cat_b, planner_traits),
                ],
            }

        def _stage_mutation_ratio(actions: list[dict]) -> float:
            ratios: list[float] = []
            for action in actions:
                summary = action.get("mutation_summary") or {}
                pair_summary = summary.get("pair") if isinstance(summary, dict) else None
                if isinstance(pair_summary, dict):
                    ratios.append(float(pair_summary.get("ratio", 0.0)))
            return sum(ratios) / len(ratios) if ratios else 0.0

        if min_stats > 0:
            alive_cats = [c for c in alive_cats if sum(c.base_stats.values()) >= min_stats]

        if len(alive_cats) < 2:
            self._table.setRowCount(0)
            self._details_pane.show_stage(None)
            self._cat_locator.clear()
            self._offspring_tracker.clear()
            self._summary.setText(_tr("perfect_planner.status.not_enough_cats"))
            return

        stat_sum = {cat.db_key: sum(cat.base_stats.values()) for cat in alive_cats}
        cache = self._cache
        parent_key_map = {
            cat.db_key: {parent.db_key for parent in get_parents(cat)}
            for cat in alive_cats
        }
        hater_key_map = {
            cat.db_key: {other.db_key for other in getattr(cat, "haters", [])}
            for cat in alive_cats
        }
        lover_key_map = {
            cat.db_key: {other.db_key for other in getattr(cat, "lovers", [])}
            for cat in alive_cats
        }
        has_mutual_lover = {
            cat.db_key
            for cat in alive_cats
            if any(cat.db_key in lover_key_map.get(o.db_key, set()) for o in getattr(cat, "lovers", []))
        }
        lover_locked: set[int] = has_mutual_lover if avoid_lovers else set()
        pair_eval_cache: dict[tuple[int, int], tuple[bool, str, float]] = {}
        pair_factor_cache: dict[tuple[int, int, float], object] = {}

        def _pair_factor_key(cat_a: Cat, cat_b: Cat, stimulation_value: float) -> tuple[int, int, float]:
            a_key, b_key = cat_a.db_key, cat_b.db_key
            return (a_key, b_key, float(stimulation_value)) if a_key < b_key else (b_key, a_key, float(stimulation_value))

        def _score_pair_cached(cat_a: Cat, cat_b: Cat, stimulation_value: float):
            key = _pair_factor_key(cat_a, cat_b, stimulation_value)
            cached = pair_factor_cache.get(key)
            if cached is None:
                cached = score_pair_factors(
                    cat_a,
                    cat_b,
                    hater_key_map=hater_key_map,
                    lover_key_map=lover_key_map,
                    avoid_lovers=avoid_lovers,
                    parent_key_map=parent_key_map,
                    pair_eval_cache=pair_eval_cache,
                    cache=cache,
                    stimulation=stimulation_value,
                    minimize_variance=False,
                    prefer_low_aggression=prefer_low_aggression,
                    prefer_high_libido=prefer_high_libido,
                    planner_traits=planner_traits,
                )
                pair_factor_cache[key] = cached
            return cached

        candidate_pairs = [(cat_a, cat_b) for i, cat_a in enumerate(alive_cats) for cat_b in alive_cats[i + 1:]]

        evaluated_pairs = []
        for pair_index, (cat_a, cat_b) in enumerate(candidate_pairs):
            if not planner_pair_allows_breeding(cat_a, cat_b):
                continue
            if min_compat > 0.0 and pair_breeding_compatibility(cat_a, cat_b) < min_compat:
                continue
            if avoid_lovers and (cat_a.db_key in lover_locked or cat_b.db_key in lover_locked):
                if not is_mutual_lover_pair(cat_a, cat_b, lover_key_map):
                    continue
            factors = _score_pair_cached(cat_a, cat_b, stimulation)
            if not factors.compatible or factors.risk > max_risk:
                continue

            projection = factors.projection
            founder_bonus = sum(1.0 for cat in (cat_a, cat_b) if not get_parents(cat)) * 2.0
            must_breed_bonus = 50.0 if cat_a.must_breed or cat_b.must_breed else 0.0
            personality = factors.personality_bonus * 3.0
            planner_bias = planner_pair_bias(cat_a, cat_b)
            ancestry_penalty = planner_inbreeding_penalty(cat_a, cat_b)
            progress_score = (
                projection["seven_plus_total"] * 16.0
                + len(projection["locked_stats"]) * 12.0
                + len(projection["reachable_stats"]) * 6.0
                - len(projection["missing_stats"]) * 7.0
                - projection["distance_total"] * 2.5
                - factors.risk * 1.2
                + founder_bonus
                + personality
                + must_breed_bonus
                + planner_bias
                - ancestry_penalty
                + factors.trait_bonus
                + factors.lover_bonus
            )

            evaluated_pairs.append({
                "pair_index": pair_index,
                "cat_a": cat_a,
                "cat_b": cat_b,
                "risk": factors.risk,
                "projection": projection,
                "score": progress_score,
                "personality": personality,
            })

        evaluated_pairs.sort(
            key=lambda pair: (
                pair["projection"]["seven_plus_total"],
                len(pair["projection"]["locked_stats"]),
                pair["score"],
                stat_sum[pair["cat_a"].db_key] + stat_sum[pair["cat_b"].db_key],
            ),
            reverse=True,
        )

        if hasattr(self, "_foundation_panel"):
            self._foundation_panel.set_slot_count(starter_pairs)
            foundation_slots = self._foundation_panel.get_config()[:starter_pairs]
        else:
            foundation_slots = _load_perfect_planner_foundation_pairs()[:starter_pairs]
        pair_lookup = {_cat_uid(cat): cat for cat in alive_cats if _cat_uid(cat)}
        selected_pairs_by_slot: list[Optional[dict]] = [None] * starter_pairs
        used_keys: set[int] = set()
        plan_notes: list[str] = []
        foundation_input_count = sum(
            1
            for slot in foundation_slots
            if str(slot.get("cat_a_uid") or "").strip() and str(slot.get("cat_b_uid") or "").strip()
        )
        manual_using_count = 0
        extra_foundation_ignored = False

        for slot_index, slot in enumerate(foundation_slots, 1):
            if slot_index > starter_pairs:
                extra_foundation_ignored = True
                break
            if not slot.get("using"):
                continue
            a_uid = str(slot.get("cat_a_uid") or "").strip().lower()
            b_uid = str(slot.get("cat_b_uid") or "").strip().lower()
            if not a_uid and not b_uid:
                continue
            if not a_uid or not b_uid:
                plan_notes.append(f"Foundation pair {slot_index} is missing one cat and was skipped.")
                continue

            cat_a = pair_lookup.get(a_uid)
            cat_b = pair_lookup.get(b_uid)
            if cat_a is None or cat_b is None:
                plan_notes.append(f"Foundation pair {slot_index} references a cat that is no longer available.")
                continue
            if cat_a.db_key == cat_b.db_key:
                plan_notes.append(f"Foundation pair {slot_index} uses the same cat twice and was skipped.")
                continue
            if cat_a.db_key in used_keys or cat_b.db_key in used_keys:
                plan_notes.append(f"Foundation pair {slot_index} reuses a cat from another pair and was skipped.")
                continue
            if not planner_pair_allows_breeding(cat_a, cat_b):
                plan_notes.append(f"Foundation pair {slot_index} is not a valid breeding pair.")
                continue

            factors = _score_pair_cached(cat_a, cat_b, stimulation)
            if not factors.compatible or factors.risk > max_risk:
                plan_notes.append(f"Foundation pair {slot_index} exceeded the current risk limit.")
                continue

            source = "using"
            manual_using_count += 1

            selected_pairs_by_slot[slot_index - 1] = {
                "pair_index": len(evaluated_pairs) + slot_index,
                "cat_a": cat_a,
                "cat_b": cat_b,
                "risk": factors.risk,
                "projection": factors.projection,
                "score": 999999.0,
                "personality": factors.personality_bonus * 3.0,
                "source": source,
                "slot_index": slot_index,
                "manual": True,
            }
            used_keys.add(cat_a.db_key)
            used_keys.add(cat_b.db_key)

        if extra_foundation_ignored:
            plan_notes.append("Extra foundation pairs beyond Start pairs were ignored.")

        target_pairs = starter_pairs
        for pair in evaluated_pairs:
            if all(slot is not None for slot in selected_pairs_by_slot):
                break
            cat_a = pair["cat_a"]
            cat_b = pair["cat_b"]
            if cat_a.db_key in used_keys or cat_b.db_key in used_keys:
                continue
            for slot_idx, slot in enumerate(selected_pairs_by_slot):
                if slot is None:
                    selected_pairs_by_slot[slot_idx] = {
                        **pair,
                        "source": "suggested",
                        "slot_index": slot_idx + 1,
                        "manual": False,
                    }
                    break
            used_keys.add(cat_a.db_key)
            used_keys.add(cat_b.db_key)

        selected_pairs = [pair for pair in selected_pairs_by_slot if pair is not None]

        if use_sa and len(selected_pairs) >= 2 and foundation_input_count == 0:
            selected_meta = {
                pair["pair_index"]: {
                    "source": pair.get("source", "suggested"),
                    "slot_index": pair.get("slot_index"),
                    "manual": pair.get("manual", False),
                }
                for pair in selected_pairs
            }
            selected_pairs = self._run_sa_refinement(
                evaluated_pairs,
                selected_pairs,
                starter_pairs,
                sa_temperature,
                sa_neighbors,
            )
            for pair in selected_pairs:
                pair.update(selected_meta.get(pair["pair_index"], {}))

        if not selected_pairs:
            self._table.setRowCount(0)
            self._details_pane.show_stage(None)
            self._cat_locator.clear()
            self._offspring_tracker.clear()
            self._summary.setText(_tr("perfect_planner.status.no_pairs_found"))
            return

        header = self._table.horizontalHeader()
        table_sorting_was_enabled = self._table.isSortingEnabled()
        had_sort_indicator = header.isSortIndicatorShown()
        sort_column = header.sortIndicatorSection()
        sort_order = header.sortIndicatorOrder()
        if table_sorting_was_enabled:
            self._table.setSortingEnabled(False)

        tracker_rows: list[dict] = []
        for idx, pair in enumerate(selected_pairs, 1):
            cat_a = pair["cat_a"]
            cat_b = pair["cat_b"]
            tracker_rows.append({
                "pair_index": idx,
                "cat_a": cat_a,
                "cat_b": cat_b,
                "known_offspring": tracked_offspring(cat_a, cat_b),
                "projection": pair["projection"],
                "risk": pair["risk"],
                "coi": kinship_coi(cat_a, cat_b),
                "shared": shared_ancestor_counts(cat_a, cat_b, recent_depth=3, max_depth=8),
                "source": pair.get("source", "suggested"),
                "slot_index": pair.get("slot_index"),
            })
        self._offspring_tracker.set_rows(tracker_rows)
        self._summary.setText(
            f"{len(selected_pairs)} pairs planned | {manual_using_count} using | {len(selected_pairs) - manual_using_count} suggested"
        )

        def _fmt_stats(stats: list[str]) -> str:
            return ", ".join(stats) if stats else "none"

        def _pair_name(pair: dict) -> str:
            return f"{pair['cat_a'].name} ({pair['cat_a'].gender_display}) x {pair['cat_b'].name} ({pair['cat_b'].gender_display})"

        def _stage1_target_grid(pair: dict) -> dict:
            projection = pair["projection"]
            return {
                "parents": [
                    {
                        "name": f"{pair['cat_a'].name}\n{pair['cat_a'].gender_display}",
                        "stats": pair["cat_a"].base_stats,
                        "sum": sum(pair["cat_a"].base_stats.values()),
                    },
                    {
                        "name": f"{pair['cat_b'].name}\n{pair['cat_b'].gender_display}",
                        "stats": pair["cat_b"].base_stats,
                        "sum": sum(pair["cat_b"].base_stats.values()),
                    },
                ],
                "offspring": {
                    "stats": {
                        stat: {
                            "lo": projection["stat_ranges"][stat][0],
                            "hi": projection["stat_ranges"][stat][1],
                            "expected": projection["expected_stats"][stat],
                        }
                        for stat in STAT_NAMES
                    },
                    "sum_range": projection["sum_range"],
                },
            }

        def _planner_pair_grid(cat_a: Cat, cat_b: Cat, projection: dict) -> dict:
            return {
                "parents": [
                    {
                        "name": f"{cat_a.name}\n{cat_a.gender_display}",
                        "stats": cat_a.base_stats,
                        "sum": sum(cat_a.base_stats.values()),
                    },
                    {
                        "name": f"{cat_b.name}\n{cat_b.gender_display}",
                        "stats": cat_b.base_stats,
                        "sum": sum(cat_b.base_stats.values()),
                    },
                ],
                "offspring": {
                    "stats": {
                        stat: {
                            "lo": projection["stat_ranges"][stat][0],
                            "hi": projection["stat_ranges"][stat][1],
                            "expected": projection["expected_stats"][stat],
                        }
                        for stat in STAT_NAMES
                    },
                    "sum_range": projection["sum_range"],
                },
            }

        def _rotation_candidate(pair: dict) -> Optional[dict]:
            missing_stats = pair["projection"]["missing_stats"]
            if not missing_stats:
                return None
            best = None
            pair_cats = {pair["cat_a"].db_key, pair["cat_b"].db_key}
            for parent in (pair["cat_a"], pair["cat_b"]):
                for candidate in alive_cats:
                    if candidate.db_key in pair_cats:
                        continue
                    if not planner_pair_allows_breeding(parent, candidate):
                        continue
                    if min_compat > 0.0 and pair_breeding_compatibility(parent, candidate) < min_compat:
                        continue
                    factors = _score_pair_cached(parent, candidate, stimulation)
                    if not factors.compatible or factors.risk > max_risk:
                        continue
                    bring_stats = [stat for stat in missing_stats if candidate.base_stats[stat] >= 7]
                    if not bring_stats:
                        continue
                    planner_bias = planner_pair_bias(parent, candidate)
                    ancestry_penalty = planner_inbreeding_penalty(parent, candidate)
                    score = (
                        len(bring_stats) * 15.0
                        + sum(candidate.base_stats[stat] for stat in bring_stats)
                        - factors.risk
                        + factors.personality_bonus * 3.0
                        + (4.0 if not get_parents(candidate) else 0.0)
                        + planner_bias
                        - ancestry_penalty
                        + factors.trait_bonus
                    )
                    record = {
                        "parent": parent,
                        "candidate": candidate,
                        "risk": factors.risk,
                        "bring_stats": bring_stats,
                        "score": score,
                    }
                    if best is None or record["score"] > best["score"]:
                        best = record
            return best

        stage_rows: list[dict] = []

        stage1_actions = []
        for idx, pair in enumerate(selected_pairs, 1):
            projection = pair["projection"]
            bp = _pair_breakpoint_analysis(pair["cat_a"], pair["cat_b"], stimulation)
            mode = _tr("perfect_planner.foundation.using", default="Using these") if pair.get("source") == "using" else _tr("perfect_planner.foundation.suggested", default="Suggested")
            stage1_actions.append({
                "action": _tr("perfect_planner.action.pair", index=idx),
                "target": f"{mode}: {_pair_name(pair)}",
                "parents": [pair["cat_a"], pair["cat_b"]],
                "mutation_summary": _mutation_payload(pair["cat_a"], pair["cat_b"]),
                "detail_projection": projection,
                "coverage_value": float(projection["seven_plus_total"]),
                "target_grid": _stage1_target_grid(pair),
                "risk": pair["risk"],
                "why": (
                    _tr(
                        "perfect_planner.stage1.why",
                        coverage=f"{projection['seven_plus_total']:.1f}",
                        stim=int(stimulation),
                        headline=bp["headline"],
                        hints=" ".join(bp["hints"][:2]),
                    )
                ),
                "children": (
                    _tr("perfect_planner.stage1.children")
                ),
                "rotate": (
                    _tr("perfect_planner.stage1.rotate")
                ),
            })

        stage_rows.append({
            "stage": _tr("perfect_planner.stage1.title"),
            "goal": (
                f"{len(selected_pairs)} pairs"
                f" | {manual_using_count} using"
                f" | {len(selected_pairs) - manual_using_count} suggested"
            ),
            "pairs": len(selected_pairs),
            "coverage": sum(pair["projection"]["seven_plus_total"] for pair in selected_pairs) / len(selected_pairs) if selected_pairs else 0.0,
            "risk": max((pair["risk"] for pair in selected_pairs), default=0.0),
            "mutation_ratio": _stage_mutation_ratio(stage1_actions),
            "details": _tr("perfect_planner.stage1.details"),
            "summary": _tr("perfect_planner.stage1.summary", count=len(selected_pairs)),
            "notes": [
                _tr("perfect_planner.stage1.note1"),
                _tr("perfect_planner.stage1.note2"),
                *plan_notes[:3],
            ],
            "actions": stage1_actions,
        })

        stage2_actions = []
        for idx, pair in enumerate(selected_pairs, 1):
            projection = pair["projection"]
            stage2_actions.append({
                "action": _tr("perfect_planner.stage2.action", index=idx),
                "target": _tr("perfect_planner.stage2.target", stats=_fmt_stats(projection["locked_stats"])),
                "parents": [pair["cat_a"], pair["cat_b"]],
                "mutation_summary": _mutation_payload(pair["cat_a"], pair["cat_b"]),
                "detail_projection": projection,
                "coverage_value": float(projection["seven_plus_total"]),
                "target_grid": _planner_pair_grid(pair["cat_a"], pair["cat_b"], projection),
                "risk": None,
                "why": _tr("perfect_planner.stage2.why"),
                "children": _tr(
                    "perfect_planner.stage2.children",
                    index=idx,
                    a=pair["cat_a"].name,
                    b=pair["cat_b"].name,
                ),
                "rotate": _tr("perfect_planner.stage2.rotate"),
            })

        stage_rows.append({
            "stage": _tr("perfect_planner.stage2.title"),
            "goal": _tr("perfect_planner.stage2.goal"),
            "pairs": len(stage2_actions),
            "coverage": sum(len(pair["projection"]["locked_stats"]) for pair in selected_pairs) / len(selected_pairs) if selected_pairs else 0.0,
            "risk": 0.0,
            "mutation_ratio": _stage_mutation_ratio(stage2_actions),
            "details": _tr("perfect_planner.stage2.details"),
            "summary": _tr("perfect_planner.stage2.summary"),
            "notes": [
                _tr("perfect_planner.stage2.note1"),
                _tr("perfect_planner.stage2.note2"),
            ],
            "actions": stage2_actions,
        })

        stage3_actions = []
        stage3_import_counts: list[float] = []
        for idx, pair in enumerate(selected_pairs, 1):
            rotation = _rotation_candidate(pair)
            missing = pair["projection"]["missing_stats"]
            if rotation is None:
                stage3_import_counts.append(0.0)
                stage3_actions.append({
                    "action": _tr("perfect_planner.stage3.action_later", index=idx),
                    "target": _tr("perfect_planner.stage3.target_missing", stats=_fmt_stats(missing)),
                    "parents": [pair["cat_a"], pair["cat_b"]],
                    "mutation_summary": _mutation_payload(pair["cat_a"], pair["cat_b"]),
                    "detail_projection": pair["projection"],
                    "coverage_value": float(pair["projection"]["seven_plus_total"]),
                    "risk": None,
                    "why": _tr("perfect_planner.stage3.why_none"),
                    "children": _tr("perfect_planner.stage3.children_none"),
                    "rotate": _tr("perfect_planner.stage3.rotate_none", stats=_fmt_stats(missing)),
                })
            else:
                source_note = (
                    _tr("perfect_planner.stage3.source.founder")
                    if not get_parents(rotation["candidate"])
                    else _tr("perfect_planner.stage3.source.existing")
                )
                rotated_projection = pair_projection(rotation["parent"], rotation["candidate"], stimulation=stimulation)
                rotated_bp = _pair_breakpoint_analysis(rotation["parent"], rotation["candidate"], stimulation)
                stage3_import_counts.append(float(len(rotation["bring_stats"])))
                stage3_actions.append({
                    "action": _tr("perfect_planner.stage3.action_rotation", index=idx),
                    "target": (
                        f"{rotation['parent'].name} ({rotation['parent'].gender_display}) x "
                        f"{rotation['candidate'].name} ({rotation['candidate'].gender_display})"
                    ),
                    "parents": [rotation["parent"], rotation["candidate"]],
                    "mutation_summary": _mutation_payload(rotation["parent"], rotation["candidate"]),
                    "detail_projection": rotated_projection,
                    "coverage_value": float(rotated_projection["seven_plus_total"]),
                    "target_grid": _planner_pair_grid(
                        rotation["parent"],
                        rotation["candidate"],
                        rotated_projection,
                    ),
                    "risk": rotation["risk"],
                    "why": (
                        _tr(
                            "perfect_planner.stage3.why_rotation",
                            source=source_note,
                            index=idx,
                            missing=_fmt_stats(missing),
                            coverage=f"{rotated_projection['seven_plus_total']:.1f}",
                            stim=int(stimulation),
                            headline=rotated_bp["headline"],
                            hints=" ".join(rotated_bp["hints"][:2]),
                        )
                    ),
                    "children": _tr("perfect_planner.stage3.children_rotation"),
                    "rotate": _tr("perfect_planner.stage3.rotate_rotation"),
                })

        stage_rows.append({
            "stage": _tr("perfect_planner.stage3.title"),
            "goal": _tr("perfect_planner.stage3.goal"),
            "pairs": len(stage3_actions),
            "coverage": sum(stage3_import_counts) / max(1, len(stage3_import_counts)),
            "risk": max(
                [float(action["risk"]) for action in stage3_actions if action["risk"] is not None] or [0.0]
            ),
            "mutation_ratio": _stage_mutation_ratio(stage3_actions),
            "details": _tr("perfect_planner.stage3.details"),
            "summary": _tr("perfect_planner.stage3.summary"),
            "notes": [
                _tr("perfect_planner.stage3.note1"),
                _tr("perfect_planner.stage3.note2"),
            ],
            "actions": stage3_actions,
        })

        stage4_actions = []
        for idx, pair in enumerate(selected_pairs, 1):
            missing = pair["projection"]["missing_stats"]
            if missing:
                stage4_actions.append({
                    "action": _tr("perfect_planner.stage4.action_finish", index=idx),
                    "target": _tr("perfect_planner.stage4.target_finish", stats=_fmt_stats(missing)),
                    "parents": [pair["cat_a"], pair["cat_b"]],
                    "mutation_summary": _mutation_payload(pair["cat_a"], pair["cat_b"]),
                    "detail_projection": pair["projection"],
                    "coverage_value": float(pair["projection"]["seven_plus_total"]),
                    "risk": pair["risk"],
                    "why": _tr("perfect_planner.stage4.why_finish"),
                    "children": _tr("perfect_planner.stage4.children_finish"),
                    "rotate": _tr("perfect_planner.stage4.rotate_finish"),
                })
            else:
                stage4_actions.append({
                    "action": _tr("perfect_planner.stage4.action_maintain", index=idx),
                    "target": _tr("perfect_planner.stage4.target_maintain"),
                    "parents": [pair["cat_a"], pair["cat_b"]],
                    "mutation_summary": _mutation_payload(pair["cat_a"], pair["cat_b"]),
                    "detail_projection": pair["projection"],
                    "coverage_value": float(pair["projection"]["seven_plus_total"]),
                    "risk": pair["risk"],
                    "why": _tr("perfect_planner.stage4.why_maintain"),
                    "children": _tr("perfect_planner.stage4.children_maintain"),
                    "rotate": _tr("perfect_planner.stage4.rotate_maintain"),
                })

        stage_rows.append({
            "stage": _tr("perfect_planner.stage4.title"),
            "goal": _tr("perfect_planner.stage4.goal"),
            "pairs": len(stage4_actions),
            "coverage": sum(len(pair["projection"]["reachable_stats"]) for pair in selected_pairs) / len(selected_pairs) if selected_pairs else 0.0,
            "risk": max((pair["risk"] for pair in selected_pairs), default=0.0),
            "mutation_ratio": _stage_mutation_ratio(stage4_actions),
            "details": _tr("perfect_planner.stage4.details"),
            "summary": _tr("perfect_planner.stage4.summary"),
            "notes": [
                _tr("perfect_planner.stage4.note1"),
                _tr("perfect_planner.stage4.note2"),
            ],
            "actions": stage4_actions,
        })

        self._table.setRowCount(0)
        self._details_pane.show_stage(None)

        for row_idx, stage in enumerate(stage_rows):
            self._table.insertRow(row_idx)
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

        if excluded_cats:
            row_idx = self._table.rowCount()
            self._table.insertRow(row_idx)
            stage_item = QTableWidgetItem(_tr("perfect_planner.stage.excluded"))
            stage_item.setTextAlignment(Qt.AlignCenter)
            stage_item.setForeground(QBrush(QColor(170, 120, 120)))
            stage_item.setData(Qt.UserRole, {
                "stage": _tr("perfect_planner.stage.excluded"),
                "excluded_cat_rows": [
                    {
                        "name": f"{cat.name} ({cat.gender_display})",
                        "tags": list(_cat_tags(cat)),
                        "stats": dict(cat.base_stats),
                        "sum": _cat_base_sum(cat),
                        "traits": {
                            "aggression": _trait_label_from_value("aggression", cat.aggression) or "unknown",
                            "libido": _trait_label_from_value("libido", cat.libido) or "unknown",
                            "inbredness": _trait_label_from_value("inbredness", cat.inbredness) or "unknown",
                        },
                    }
                    for cat in excluded_cats
                ],
            })
            details_item = QTableWidgetItem(_tr("perfect_planner.excluded.details"))
            dash_pair = QTableWidgetItem("\u2014"); dash_pair.setTextAlignment(Qt.AlignCenter)
            dash_cov = QTableWidgetItem("\u2014"); dash_cov.setTextAlignment(Qt.AlignCenter)
            dash_risk = QTableWidgetItem("\u2014"); dash_risk.setTextAlignment(Qt.AlignCenter)
            self._table.setItem(row_idx, 0, stage_item)
            self._table.setItem(row_idx, 1, QTableWidgetItem(_tr("perfect_planner.excluded.count", count=len(excluded_cats))))
            self._table.setItem(row_idx, 2, dash_pair)
            self._table.setItem(row_idx, 3, dash_cov)
            self._table.setItem(row_idx, 4, dash_risk)
            self._table.setItem(row_idx, 5, details_item)

        # Build cat locator data from all cats involved in the plan
        locator_cats: dict[int, dict] = {}  # keyed by db_key to deduplicate
        room_order_counter = 0
        tracker_rows_by_pair_index = {row["pair_index"]: row for row in tracker_rows}
        for idx, pair in enumerate(selected_pairs):
            pair_label = f"Pair {idx + 1}"
            cat_a, cat_b = pair["cat_a"], pair["cat_b"]
            row_info = tracker_rows_by_pair_index.get(idx + 1, {})
            room_a = cat_a.room_display or cat_a.status or "?"
            room_b = cat_b.room_display or cat_b.status or "?"
            # Pair needs to move if the two cats aren't already in the same room together
            pair_needs_move = (cat_a.status != "In House" or cat_b.status != "In House"
                               or room_a != room_b)
            base_order = float(room_order_counter)
            for cat in (cat_a, cat_b):
                if cat.db_key not in locator_cats:
                    current = cat.room_display or cat.status or "?"
                    current_room_key = cat.room if cat.room in ROOM_DISPLAY else _room_key_from_display(cat.room_display)
                    locator_cats[cat.db_key] = {
                        "name": cat.name,
                        "gender_display": cat.gender_display,
                        "db_key": cat.db_key, "tags": list(_cat_tags(cat)),
                        "has_lover": bool(getattr(cat, "lovers", None)),
                        "age": cat.age if cat.age is not None else cat.db_key,
                        "current_room": current,
                        "current_room_key": current_room_key,
                        "assigned_room": pair_label,
                        "room_order": base_order,
                        "needs_move": pair_needs_move,
                    }
            for child_idx, child in enumerate(row_info.get("known_offspring", []), 1):
                if child.db_key in locator_cats:
                    continue
                current = child.room_display or child.status or "?"
                current_room_key = child.room if child.room in ROOM_DISPLAY else _room_key_from_display(child.room_display)
                locator_cats[child.db_key] = {
                    "name": child.name,
                    "gender_display": child.gender_display,
                    "db_key": child.db_key,
                    "has_lover": bool(getattr(child, "lovers", None)),
                    "tags": list(_cat_tags(child)),
                    "age": child.age if child.age is not None else child.db_key,
                    "current_room": current,
                    "current_room_key": current_room_key,
                    "assigned_room": f"{pair_label} offspring",
                    "room_order": base_order + 0.2 + (child_idx * 0.01),
                    "needs_move": child.status != "In House",
                }

            rotation = _rotation_candidate(pair)
            if rotation is not None:
                cat = rotation["candidate"]
                if cat.db_key not in locator_cats:
                    current = cat.room_display or cat.status or "?"
                    current_room_key = cat.room if cat.room in ROOM_DISPLAY else _room_key_from_display(cat.room_display)
                    locator_cats[cat.db_key] = {
                        "name": cat.name,
                        "gender_display": cat.gender_display,
                        "db_key": cat.db_key, "tags": list(_cat_tags(cat)),
                        "has_lover": bool(getattr(cat, "lovers", None)),
                        "age": cat.age if cat.age is not None else cat.db_key,
                        "current_room": current,
                        "current_room_key": current_room_key,
                        "assigned_room": f"Rotation {idx + 1}",
                        "room_order": base_order + 0.4,
                        "needs_move": cat.status != "In House",
                    }
            room_order_counter += 1
        self._cat_locator.show_assignments(list(locator_cats.values()))

        if excluded_cats:
            self._summary.setText(
                _tr(
                    "perfect_planner.status.planned_with_excluded",
                    pairs=len(selected_pairs),
                    alive=len(alive_cats),
                    excluded=len(excluded_cats),
                ) + f" \u00b7 {'SA' if use_sa else 'greedy'}"
            )
        else:
            self._summary.setText(
                _tr("perfect_planner.status.planned", pairs=len(selected_pairs), alive=len(alive_cats))
                + f" \u00b7 {'SA' if use_sa else 'greedy'}"
            )

        if stage_rows:
            self._selected_stage_row = min(max(int(getattr(self, "_selected_stage_row", 0) or 0), 0), len(stage_rows) - 1)
            self._table.selectRow(self._selected_stage_row)
            self._show_stage_row(self._selected_stage_row, context_note=self._pending_stage_context)
        else:
            self._selected_stage_row = 0

        if table_sorting_was_enabled:
            self._table.setSortingEnabled(True)
            if had_sort_indicator and sort_column >= 0:
                self._table.sortItems(sort_column, sort_order)
            else:
                self._table.sortItems(0, Qt.AscendingOrder)

        # Cache results for cross-session restore
        self._save_cached_results(
            stage_rows, tracker_rows,
            list(locator_cats.values()),
            self._summary.text(),
        )
