"""RoomOptimizerView mixin: Populating the results table, details pane and cat locator from a result."""

from PySide6.QtWidgets import QTableWidgetItem
from PySide6.QtCore import Qt
from PySide6.QtGui import QColor, QBrush

from mewgenics.constants import _room_color, _room_tint
from mewgenics.utils.localization import _tr
from mewgenics.utils.planner_state import _mutation_class_label


class _RoomOptimizerResultsMixin:
    """Populating the results table, details pane and cat locator from a result."""

    def _on_optimizer_result(self, result: dict):
        self._optimizer_worker = None
        self._optimize_btn.setEnabled(True)
        self._cancel_btn.setVisible(False)
        self._cancel_btn.setEnabled(True)

        if result.get("cancelled"):
            self._summary.setText(_tr("room_optimizer.status.cancelled", default="Optimization cancelled."))
            return

        if "error" in result:
            self._table.setRowCount(0)
            self._selected_room_data = None
            self._refresh_room_action_buttons()
            self._summary.setText(_tr("room_optimizer.status.error", message=result["error"]))
            return

        room_rows = result["room_rows"]
        locator_data = result["locator_data"]
        excluded_rows = result["excluded_rows"]
        mode_family = result["mode_family"]
        min_stats = result["min_stats"]
        max_risk = result["max_risk"]
        minimize_variance = result["minimize_variance"]
        avoid_lovers = result["avoid_lovers"]
        prefer_low_aggression = result["prefer_low_aggression"]
        prefer_high_libido = result["prefer_high_libido"]
        maximize_throughput = result.get("maximize_throughput", False)
        sa_temperature = float(result.get("sa_temperature", 0.0) or 0.0)
        sa_neighbors = int(result.get("sa_neighbors", 0) or 0)
        use_sa = result.get("use_sa", False)

        self._cat_locator.show_assignments(locator_data)

        # Prevent Qt from reshuffling rows while we are still inserting items.
        # If sorting stays on here, the room labels and cat lists can get split
        # across different rows as the table keeps resorting itself.
        sorting_was_enabled = self._table.isSortingEnabled()
        header = self._table.horizontalHeader()
        sort_column = header.sortIndicatorSection()
        sort_order = header.sortIndicatorOrder()
        self._table.setSortingEnabled(False)

        self._table.setRowCount(0)
        self._selected_room_data = None
        self._details_pane.show_room(None)
        self._refresh_room_action_buttons()

        row_idx = 0
        total_pairs = 0
        total_assigned = 0

        for room_data in room_rows:
            room_label = room_data["room_label"]
            room_key = room_data.get("room")
            is_fallback = bool(room_data.get("is_fallback"))
            room_mode = str(room_data.get("room_mode") or ("fallback" if is_fallback else "best_pairs")).strip().lower()
            room_mode_label = str(room_data.get("room_mode_label") or _mutation_class_label(room_mode))
            cat_names = room_data["cat_names"]
            cat_keys = room_data.get("cat_keys", [])
            room_pairs = room_data["pairs"]
            avg_stats = room_data["avg_stats"]
            avg_risk = room_data["avg_risk"]
            room_capacity = room_data.get("capacity")
            room_stim = room_data.get("base_stim")

            best_pairs_count = room_data.get("best_pairs_count", len(room_pairs))
            total_assigned += len(cat_names)
            total_pairs += best_pairs_count

            self._table.insertRow(row_idx)
            room_color = _room_color(room_key)
            room_bg = _room_tint(room_key, strength=0.16, lift=14)

            room_item = QTableWidgetItem(room_label)
            room_item.setTextAlignment(Qt.AlignCenter)
            room_item.setForeground(QBrush(room_color))
            room_item.setBackground(QBrush(room_bg))
            room_item.setToolTip(
                f"Capacity: {'∞' if room_capacity in (None, 0) else int(room_capacity)}\n"
                f"Base stimulation: {float(room_stim or 0.0):.0f}"
            )

            type_item = QTableWidgetItem(
                _tr("room_optimizer.table.fallback", default="Fallback")
                if is_fallback
                else room_mode_label
            )
            type_item.setTextAlignment(Qt.AlignCenter)
            type_item.setForeground(QBrush(QColor(208, 208, 224) if is_fallback else QColor(147, 224, 160)))
            type_item.setBackground(QBrush(room_bg))

            cats_item = QTableWidgetItem(", ".join(cat_names) or "—")
            cats_item.setBackground(QBrush(room_bg))

            pairs_item = QTableWidgetItem(str(best_pairs_count))
            pairs_item.setTextAlignment(Qt.AlignCenter)
            pairs_item.setBackground(QBrush(room_bg))

            stats_item = QTableWidgetItem(f"{avg_stats:.1f}")
            stats_item.setTextAlignment(Qt.AlignCenter)
            stats_item.setBackground(QBrush(room_bg))
            if avg_stats >= 200:
                stats_item.setForeground(QBrush(QColor(98, 194, 135)))
            elif avg_stats >= 150:
                stats_item.setForeground(QBrush(QColor(143, 201, 230)))
            else:
                stats_item.setForeground(QBrush(QColor(190, 145, 40)))

            risk_item = QTableWidgetItem(f"{avg_risk:.0f}%")
            risk_item.setTextAlignment(Qt.AlignCenter)
            risk_item.setBackground(QBrush(room_bg))
            if avg_risk >= 50:
                risk_item.setForeground(QBrush(QColor(217, 119, 119)))
            elif avg_risk >= 20:
                risk_item.setForeground(QBrush(QColor(216, 181, 106)))
            else:
                risk_item.setForeground(QBrush(QColor(98, 194, 135)))

            details_lines = []
            for p in room_pairs[:3]:
                details_lines.append(
                    f"{p['cat_a']} × {p['cat_b']} "
                    f"(stats: {p['avg_stats']:.0f}, risk: {p['risk']:.0f}%)"
                )
            if len(room_pairs) > 3:
                details_lines.append(f"... and {len(room_pairs) - 3} more")
            details_item = QTableWidgetItem("; ".join(details_lines) or "—")
            details_item.setBackground(QBrush(room_bg))

            room_item.setData(Qt.UserRole, {
                "room": room_label,
                "cats": cat_names,
                "cat_keys": cat_keys,
                "room_mode": room_mode,
                "room_mode_label": room_mode_label,
                "total_pairs": best_pairs_count,
                "avg_stats": avg_stats,
                "avg_risk": avg_risk,
                "excluded_cats": [],
                "pairs": room_pairs,
            })

            self._table.setItem(row_idx, 0, room_item)
            self._table.setItem(row_idx, 1, type_item)
            self._table.setItem(row_idx, 2, cats_item)
            self._table.setItem(row_idx, 3, pairs_item)
            self._table.setItem(row_idx, 4, stats_item)
            self._table.setItem(row_idx, 5, risk_item)
            self._table.setItem(row_idx, 6, details_item)
            row_idx += 1

        if excluded_rows:
            excluded_names = [r["name"] for r in excluded_rows]
            excluded_keys = [r.get("db_key") for r in excluded_rows if r.get("db_key") is not None]
            self._table.insertRow(row_idx)
            excluded_room_item = QTableWidgetItem("Excluded")
            excluded_room_item.setTextAlignment(Qt.AlignCenter)
            excluded_room_item.setForeground(QBrush(QColor(170, 120, 120)))
            excluded_room_item.setData(Qt.UserRole, {
                "room": "Excluded",
                "cats": excluded_names,
                "cat_keys": excluded_keys,
                "total_pairs": 0,
                "avg_stats": 0.0,
                "avg_risk": 0.0,
                "excluded_cats": excluded_names,
                "excluded_cat_rows": excluded_rows,
                "pairs": [],
            })
            self._table.setItem(row_idx, 0, excluded_room_item)
            excluded_type_item = QTableWidgetItem("—")
            excluded_type_item.setTextAlignment(Qt.AlignCenter)
            excluded_type_item.setForeground(QBrush(QColor(120, 120, 130)))
            self._table.setItem(row_idx, 1, excluded_type_item)
            self._table.setItem(row_idx, 2, QTableWidgetItem(f"{len(excluded_rows)} excluded cats"))
            for col in (3, 4, 5):
                dash = QTableWidgetItem("—")
                dash.setTextAlignment(Qt.AlignCenter)
                self._table.setItem(row_idx, col, dash)
            self._table.setItem(row_idx, 6, QTableWidgetItem("Excluded from optimizer breeding calculations"))
            row_idx += 1

        filter_info = [f"mode: {'family separation' if mode_family else 'pair quality'}"]
        filter_info.append(f"depth: {'SA' if use_sa else 'greedy'}")
        if min_stats > 0:
            filter_info.append(f"min stats: {min_stats}")
        if max_risk < 100:
            filter_info.append(f"max risk: {max_risk}%")
        if (not mode_family) and minimize_variance:
            filter_info.append("variance: on")
        if prefer_low_aggression:
            filter_info.append("prefer low aggression")
        if prefer_high_libido:
            filter_info.append("prefer high libido")
        if maximize_throughput and not mode_family:
            filter_info.append("maximize throughput")
        if use_sa:
            filter_info.append(f"temp: {sa_temperature:g}")
            filter_info.append(f"neighbors: {sa_neighbors}")
        if avoid_lovers:
            filter_info.append("keep lovers together")
        filter_str = f"  |  Filters: {', '.join(filter_info)}" if filter_info else ""

        self._summary.setText(
            f"Optimized {total_assigned} cats into {len(room_rows)} rooms  |  "
            f"{total_pairs} total breeding pairs{filter_str}"
        )

        if sorting_was_enabled:
            self._table.setSortingEnabled(True)
            if sort_column is not None and sort_column >= 0:
                self._table.sortByColumn(sort_column, sort_order)
        else:
            self._table.setSortingEnabled(False)

        # Cache the result for cross-session restore
        self._save_cached_results(result)
