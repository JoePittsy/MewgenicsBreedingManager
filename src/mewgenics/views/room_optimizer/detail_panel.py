"""RoomOptimizerDetailPanel: breeding-pair details for the selected room."""

from typing import Optional

from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QToolButton, QTableWidget,
    QTableWidgetItem, QHeaderView, QAbstractItemView,
)
from PySide6.QtCore import Qt
from PySide6.QtGui import QColor, QBrush

from save_parser import STAT_NAMES
from mewgenics.constants import STAT_COLORS, PAIR_COLORS
from mewgenics.utils.localization import _tr
from mewgenics.utils.abilities import _planner_trait_name_html, _planner_trait_weight
from mewgenics.utils.planner_state import _normalize_mutation_mode_profiles
from mewgenics.utils.tags import _make_tag_icon
from mewgenics.utils.calibration import _trait_level_color


class RoomOptimizerDetailPanel(QWidget):
    def __init__(self):
        super().__init__()
        self.setStyleSheet("background:#100e0b; border-top:1px solid #24201a;")
        root = QVBoxLayout(self)
        root.setContentsMargins(14, 10, 14, 10)
        root.setSpacing(8)

        # Header with summary label and best pairs toggle
        hdr = QHBoxLayout()
        hdr.setSpacing(8)
        self._summary = QLabel(_tr("room_optimizer.detail.summary.select_room"))
        self._summary.setStyleSheet("color:#a0968a; font-size:12px;")
        self._summary.setWordWrap(True)
        hdr.addWidget(self._summary, 1)

        self._best_pairs_btn = QPushButton(_tr("room_optimizer.detail.toggle.all_pairs"))
        self._best_pairs_btn.setCheckable(True)
        self._best_pairs_btn.setChecked(False)
        self._best_pairs_btn.setMinimumWidth(90)
        self._best_pairs_btn.setStyleSheet(
            "QPushButton { background:#24201a; color:#cfc6b4; border:1px solid #2c2821; padding:4px;"
            "             font-size:11px; border-radius:3px; }"
            "QPushButton:hover { background:#2c2821; }"
            "QPushButton:checked { background:#4b6d89; color:#efe8d9; }"
        )
        self._best_pairs_btn.setToolTip(_tr("room_optimizer.detail.toggle.tooltip"))
        self._best_pairs_btn.clicked.connect(self._on_toggle_best_pairs)
        hdr.addWidget(self._best_pairs_btn)

        root.addLayout(hdr)

        self._current_data: Optional[dict] = None
        self._mode_profiles: dict[str, dict] = _normalize_mutation_mode_profiles({})
        self._navigate_to_cat_callback = None  # Callback to navigate to a cat by name
        self._navigate_to_pair_callback = None  # Callback to navigate to a cat pair

        self._pairs_table = QTableWidget(0, 16)
        self._pairs_table.setHorizontalHeaderLabels([
            "",
            _tr("room_optimizer.detail.table.cat_a"),
            _tr("room_optimizer.detail.table.cat_b"),
            "\u2665",
            "STR", "DEX", "CON", "INT", "SPD", "CHA", "LCK",
            _tr("room_optimizer.detail.table.sum"),
            _tr("room_optimizer.detail.table.avg"),
            _tr("room_optimizer.detail.table.risk"),
            _tr("room_optimizer.detail.table.rank"),
            _tr("room_optimizer.detail.table.mutations", default="Mutations"),
        ])
        self._pairs_table.verticalHeader().setVisible(False)
        self._pairs_table.setSelectionMode(QAbstractItemView.NoSelection)
        self._pairs_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self._pairs_table.setFocusPolicy(Qt.NoFocus)
        self._pairs_table.setWordWrap(False)
        self._pairs_table.setAlternatingRowColors(True)
        hh = self._pairs_table.horizontalHeader()
        hh.setSectionResizeMode(0, QHeaderView.Fixed)
        hh.setSectionResizeMode(1, QHeaderView.Interactive)
        hh.setSectionResizeMode(2, QHeaderView.Interactive)
        for col in range(3, 15):
            hh.setSectionResizeMode(col, QHeaderView.Interactive)
        hh.setSectionResizeMode(15, QHeaderView.Stretch)
        self._pairs_table.setColumnWidth(0, 34)
        self._pairs_table.setColumnWidth(1, 120)
        self._pairs_table.setColumnWidth(2, 120)
        self._pairs_table.setColumnWidth(3, 24)
        for col in range(4, 11):
            self._pairs_table.setColumnWidth(col, 40)
        self._pairs_table.setColumnWidth(11, 60)
        self._pairs_table.setColumnWidth(12, 50)
        self._pairs_table.setColumnWidth(13, 75)
        self._pairs_table.setColumnWidth(14, 50)
        self._pairs_table.setStyleSheet("""
            QTableWidget {
                background:#100e0b; alternate-background-color:#16140f;
                color:#efe8d9; border:1px solid #2c2821; font-size:12px;
            }
            QTableWidget::item { padding:3px 4px; }
            QHeaderView::section {
                background:#24201a; color:#a0968a; padding:5px 4px;
                border:none; border-bottom:1px solid #24201a;
                border-right:1px solid #24201a; font-size:11px; font-weight:bold;
            }
        """)
        self._pairs_table.itemClicked.connect(self._on_pair_cell_clicked)
        root.addWidget(self._pairs_table, 1)

        self._excluded_table = QTableWidget(0, 12)
        self._excluded_table.setHorizontalHeaderLabels([
            _tr("room_optimizer.detail.excluded.cat"), "STR", "DEX", "CON", "INT", "SPD", "CHA", "LCK",
            _tr("room_optimizer.detail.excluded.sum"),
            _tr("room_optimizer.detail.excluded.agg"),
            _tr("room_optimizer.detail.excluded.lib"),
            _tr("room_optimizer.detail.excluded.inbred"),
        ])
        self._excluded_table.verticalHeader().setVisible(False)
        self._excluded_table.setSelectionMode(QAbstractItemView.NoSelection)
        self._excluded_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self._excluded_table.setFocusPolicy(Qt.NoFocus)
        self._excluded_table.setAlternatingRowColors(True)
        self._excluded_table.hide()
        ex_hh = self._excluded_table.horizontalHeader()
        ex_hh.setSectionResizeMode(0, QHeaderView.Stretch)
        for col in range(1, 9):
            ex_hh.setSectionResizeMode(col, QHeaderView.Interactive)
        for col in range(1, 8):
            self._excluded_table.setColumnWidth(col, 50)
        self._excluded_table.setColumnWidth(8, 60)
        for col in range(9, 12):
            self._excluded_table.setColumnWidth(col, 60)
            ex_hh.setSectionResizeMode(col, QHeaderView.Interactive)
        self._excluded_table.setStyleSheet("""
            QTableWidget {
                background:#100e0b; alternate-background-color:#16140f;
                color:#efe8d9; border:1px solid #2c2821; font-size:12px;
            }
            QTableWidget::item { padding:3px 4px; }
            QHeaderView::section {
                background:#24201a; color:#a0968a; padding:5px 4px;
                border:none; border-bottom:1px solid #24201a;
                border-right:1px solid #24201a; font-size:11px; font-weight:bold;
            }
        """)
        root.addWidget(self._excluded_table, 1)

    def retranslate_ui(self):
        self._best_pairs_btn.setText(
            _tr("room_optimizer.detail.toggle.best_pairs")
            if self._best_pairs_btn.isChecked()
            else _tr("room_optimizer.detail.toggle.all_pairs")
        )
        self._best_pairs_btn.setToolTip(_tr("room_optimizer.detail.toggle.tooltip"))
        self._pairs_table.setHorizontalHeaderLabels([
            "",
            _tr("room_optimizer.detail.table.cat_a"),
            _tr("room_optimizer.detail.table.cat_b"),
            "\u2665",
            "STR", "DEX", "CON", "INT", "SPD", "CHA", "LCK",
            _tr("room_optimizer.detail.table.sum"),
            _tr("room_optimizer.detail.table.avg"),
            _tr("room_optimizer.detail.table.risk"),
            _tr("room_optimizer.detail.table.rank"),
            _tr("room_optimizer.detail.table.mutations", default="Mutations"),
        ])
        self._excluded_table.setHorizontalHeaderLabels([
            _tr("room_optimizer.detail.excluded.cat"), "STR", "DEX", "CON", "INT", "SPD", "CHA", "LCK",
            _tr("room_optimizer.detail.excluded.sum"),
            _tr("room_optimizer.detail.excluded.agg"),
            _tr("room_optimizer.detail.excluded.lib"),
            _tr("room_optimizer.detail.excluded.inbred"),
        ])

    def set_navigate_to_cat_callback(self, callback):
        self._navigate_to_cat_callback = callback

    def set_navigate_to_pair_callback(self, callback):
        self._navigate_to_pair_callback = callback

    def set_mode_profiles(self, mode_profiles: dict[str, dict]):
        self._mode_profiles = _normalize_mutation_mode_profiles(mode_profiles)
        if self._current_data:
            self.show_room(self._current_data)

    def _on_pair_cell_clicked(self, item):
        """Handle clicks on cat names to navigate to the cat in the main view."""
        col = self._pairs_table.column(item)
        # Only handle clicks on Cat A (column 1) or Cat B (column 2)
        if col not in (1, 2):
            return

        cat_name = item.text().replace(" \u2665", "")
        if not cat_name or not self._navigate_to_cat_callback:
            return

        # Call the navigate callback with the cat name
        self._navigate_to_cat_callback(cat_name)

    def _on_toggle_best_pairs(self):
        """Re-render pairs table based on toggle state."""
        checked = self._best_pairs_btn.isChecked()
        self._best_pairs_btn.setText(
            _tr("room_optimizer.detail.toggle.best_pairs")
            if checked
            else _tr("room_optimizer.detail.toggle.all_pairs")
        )
        if self._current_data:
            self.show_room(self._current_data)

    @staticmethod
    def _apply_best_pairs_filter(pairs: list[dict]) -> list[dict]:
        """Greedy non-overlapping pair selection. Lover pairs take priority."""
        # Sort lover pairs first so they get picked before rank-based pairs
        sorted_pairs = sorted(enumerate(pairs), key=lambda ip: (not ip[1].get("is_lovers"), ip[0]))
        sorted_pairs = [p for _, p in sorted_pairs]
        used = set()
        result = []
        for pair in sorted_pairs:
            a, b = pair["cat_a"], pair["cat_b"]
            if a not in used and b not in used:
                result.append(pair)
                used.add(a)
                used.add(b)
        # Re-sort by original rank for display
        result.sort(key=lambda p: p.get("_original_rank", 0))
        return result

    @staticmethod
    def _range_background(lo: int, hi: int) -> QColor:
        base = STAT_COLORS.get(max(lo, hi), QColor(117, 109, 97))
        if lo != hi:
            return QColor(
                min(255, int(base.red() * 0.55) + 22),
                min(255, int(base.green() * 0.55) + 22),
                min(255, int(base.blue() * 0.55) + 22),
            )
        return QColor(
            min(255, int(base.red() * 0.7) + 18),
            min(255, int(base.green() * 0.7) + 18),
            min(255, int(base.blue() * 0.7) + 18),
        )

    @staticmethod
    def _pair_color(room_order: int) -> QColor:
        rank = max(1, int(room_order or 1))
        return PAIR_COLORS[(rank - 1) % len(PAIR_COLORS)]

    @staticmethod
    def _pair_tint(color: QColor, strength: float = 0.28, lift: int = 18) -> QColor:
        return QColor(
            min(255, int(color.red() * strength) + lift),
            min(255, int(color.green() * strength) + lift),
            min(255, int(color.blue() * strength) + lift),
        )

    def show_room(self, data: Optional[dict]):
        if not data:
            self._summary.setText(_tr("room_optimizer.detail.summary.select_room"))
            self._summary.setToolTip("")
            self._pairs_table.setRowCount(0)
            self._pairs_table.show()
            self._excluded_table.hide()
            return

        self._current_data = data

        room = data.get("room", _tr("common.unknown", default="Unknown"))
        cats = data.get("cats", [])
        cat_keys = list(data.get("cat_keys", []) or [])
        total_pairs = int(data.get("total_pairs", 0))
        avg_stats = float(data.get("avg_stats", 0))
        avg_risk = float(data.get("avg_risk", 0))
        pairs = data.get("pairs", [])
        excluded_cats = data.get("excluded_cats", [])
        excluded_cat_rows = data.get("excluded_cat_rows", [])
        room_mode = str(data.get("room_mode") or ("fallback" if data.get("is_fallback") else "best_pairs")).strip().lower()
        room_traits = list((self._mode_profiles.get(room_mode, {}) or {}).get("traits", []) or [])
        room_cat_lookup = {}
        for name, key in zip(cats, cat_keys):
            try:
                room_cat_lookup[str(name).replace(" \u2665", "").split(" (", 1)[0]] = int(key)
            except (TypeError, ValueError):
                continue

        def _pair_keys(pair: dict) -> tuple[Optional[int], Optional[int]]:
            a_key = pair.get("cat_a_db_key")
            b_key = pair.get("cat_b_db_key")
            if a_key is not None and b_key is not None:
                try:
                    return int(a_key), int(b_key)
                except (TypeError, ValueError):
                    pass
            a_name = str(pair.get("cat_a", "")).replace(" \u2665", "").split(" (", 1)[0]
            b_name = str(pair.get("cat_b", "")).replace(" \u2665", "").split(" (", 1)[0]
            return room_cat_lookup.get(a_name), room_cat_lookup.get(b_name)

        if room == "Excluded":
            self._pairs_table.hide()
            self._excluded_table.show()
            self._summary.setText(
                _tr("room_optimizer.detail.summary.excluded", count=len(excluded_cat_rows))
            )
            self._summary.setToolTip(_tr("room_optimizer.detail.summary.excluded_tooltip"))
            self._excluded_table.setRowCount(len(excluded_cat_rows))
            for row_idx, cat_row in enumerate(excluded_cat_rows):
                name_item = QTableWidgetItem(cat_row["name"])
                icon = _make_tag_icon(cat_row.get("tags", []))
                if not icon.isNull():
                    name_item.setIcon(icon)
                self._excluded_table.setItem(row_idx, 0, name_item)
                for stat_col, stat in enumerate(STAT_NAMES, start=1):
                    value = int(cat_row["stats"].get(stat, 0))
                    item = QTableWidgetItem(str(value))
                    item.setTextAlignment(Qt.AlignCenter)
                    item.setBackground(QBrush(STAT_COLORS.get(value, QColor(117, 109, 97))))
                    self._excluded_table.setItem(row_idx, stat_col, item)
                sum_item = QTableWidgetItem(str(int(cat_row["sum"])))
                sum_item.setTextAlignment(Qt.AlignCenter)
                self._excluded_table.setItem(row_idx, 8, sum_item)
                for trait_col, trait_key in enumerate(("aggression", "libido", "inbredness"), start=9):
                    trait_text = cat_row["traits"][trait_key]
                    trait_display = trait_text.replace("average", "avg")
                    trait_item = QTableWidgetItem(trait_display)
                    trait_item.setTextAlignment(Qt.AlignCenter)
                    trait_item.setBackground(QBrush(_trait_level_color(trait_text)))
                    self._excluded_table.setItem(row_idx, trait_col, trait_item)
            return

        self._pairs_table.show()
        self._excluded_table.hide()

        def _compact_names(names: list[str], limit: int = 8) -> str:
            if len(names) <= limit:
                return ", ".join(names)
            shown = ", ".join(names[:limit])
            return f"{shown}, ... (+{len(names) - limit} more)"

        cats_text = _compact_names(cats)
        self._summary.setText(
            _tr(
                "room_optimizer.detail.summary.room",
                room=room,
                pairs=total_pairs,
                avg=f"{avg_stats:.1f}",
                risk=f"{avg_risk:.0f}",
            )
        )
        self._summary.setToolTip(
            _tr("room_optimizer.detail.summary.cats", cats=", ".join(cats)) if cats else ""
        )

        # Preserve original rank before filtering
        for i, pair in enumerate(pairs, 1):
            pair["_original_rank"] = i

        # Apply best pairs filter if enabled
        if self._best_pairs_btn.isChecked():
            pairs = self._apply_best_pairs_filter(pairs)

        self._pairs_table.setRowCount(len(pairs))
        for i, pair in enumerate(pairs, 1):
            jump_btn = QToolButton()
            jump_btn.setText("↗")
            jump_btn.setCursor(Qt.PointingHandCursor)
            jump_btn.setToolTip(_tr(
                "room_optimizer.detail.button.jump_to_pair",
                default="Show these two cats in the Alive Cats view",
            ))
            jump_btn.setAutoRaise(True)
            jump_btn.setFixedSize(24, 22)
            jump_btn.setStyleSheet(
                "QToolButton { background:#1c1914; color:#b9d0e2; border:1px solid #2c2821;"
                " border-radius:4px; font-size:12px; font-weight:bold; }"
                "QToolButton:hover { background:#2c2821; }"
                "QToolButton:pressed { background:#100e0b; }"
            )
            a_key, b_key = _pair_keys(pair)
            if self._navigate_to_pair_callback and a_key is not None and b_key is not None:
                jump_btn.clicked.connect(lambda checked=False, ak=a_key, bk=b_key: self._navigate_to_pair_callback(ak, bk))
            else:
                jump_btn.setEnabled(False)
            self._pairs_table.setCellWidget(i - 1, 0, jump_btn)

            # Cat A and B items with hyperlink styling
            cat_a_text = pair['cat_a']
            cat_b_text = pair['cat_b']
            if pair.get("cat_a_has_lover"):
                cat_a_text += " \u2665"
            if pair.get("cat_b_has_lover"):
                cat_b_text += " \u2665"
            cat_a_item = QTableWidgetItem(cat_a_text)
            cat_b_item = QTableWidgetItem(cat_b_text)
            # Style as hyperlinks
            hyperlink_color = QColor(0x5b9bd5)  # Blue
            cat_a_item.setForeground(QBrush(hyperlink_color))
            cat_b_item.setForeground(QBrush(hyperlink_color))
            font = cat_a_item.font()
            font.setUnderline(True)
            cat_a_item.setFont(font)
            cat_b_item.setFont(font)
            cat_a_item.setToolTip(_tr("room_optimizer.locator.tooltip.jump_to_cat"))
            cat_b_item.setToolTip(_tr("room_optimizer.locator.tooltip.jump_to_cat"))
            sum_lo, sum_hi = pair.get("sum_range", (0, 0))
            sum_item = QTableWidgetItem(f"{sum_lo}-{sum_hi}")
            sum_item.setToolTip(
                _tr("room_optimizer.detail.tooltip.sum_range", lo=sum_lo, hi=sum_hi)
            )
            avg_item = QTableWidgetItem(f"{pair['avg_stats']:.1f}")
            stat_ranges = pair.get("stat_ranges", {})
            stat_items = []
            for stat in STAT_NAMES:
                lo, hi = stat_ranges.get(stat, (0, 0))
                item = QTableWidgetItem(f"{lo}-{hi}")
                item.setToolTip(_tr("room_optimizer.detail.tooltip.stat_range", stat=stat.upper(), lo=lo, hi=hi))
                item.setBackground(QBrush(self._range_background(lo, hi)))
                stat_items.append(item)
            risk_item = QTableWidgetItem(f"{pair['risk']:.0f}%")
            rank_item = QTableWidgetItem(str(pair.get("_original_rank", i)))

            for item in stat_items:
                item.setTextAlignment(Qt.AlignCenter)
            sum_item.setTextAlignment(Qt.AlignCenter)
            avg_item.setTextAlignment(Qt.AlignCenter)
            risk_item.setTextAlignment(Qt.AlignCenter)
            rank_item.setTextAlignment(Qt.AlignCenter)
            sum_item.setBackground(QBrush(self._range_background(sum_lo // len(STAT_NAMES), sum_hi // len(STAT_NAMES))))
            avg_item.setBackground(QBrush(self._range_background(int(pair['avg_stats']), int(pair['avg_stats']))))

            risk = float(pair["risk"])
            if risk >= 50:
                risk_item.setForeground(QBrush(QColor(217, 105, 93)))
            elif risk >= 20:
                risk_item.setForeground(QBrush(QColor(220, 171, 72)))
            else:
                risk_item.setForeground(QBrush(QColor(147, 184, 111)))

            self._pairs_table.setItem(i - 1, 1, cat_a_item)
            self._pairs_table.setItem(i - 1, 2, cat_b_item)
            # Lovers indicator column
            lover_item = QTableWidgetItem("\u2665" if pair.get("is_lovers") else "")
            lover_item.setTextAlignment(Qt.AlignCenter)
            if pair.get("is_lovers"):
                lover_item.setForeground(QBrush(QColor(217, 105, 93)))
                lover_item.setToolTip("Mutual lovers")
            self._pairs_table.setItem(i - 1, 3, lover_item)
            for j, item in enumerate(stat_items, 4):
                self._pairs_table.setItem(i - 1, j, item)
            self._pairs_table.setItem(i - 1, 11, sum_item)
            self._pairs_table.setItem(i - 1, 12, avg_item)
            self._pairs_table.setItem(i - 1, 13, risk_item)
            self._pairs_table.setItem(i - 1, 14, rank_item)

            mutations = pair.get("mutations") or []
            if mutations:
                shown = [
                    f"{_planner_trait_name_html(name, _planner_trait_weight(room_traits, display=name))} "
                    f"<span style=\"color:#82a9c8;\">{prob * 100:.0f}%</span>"
                    for name, prob in mutations[:4]
                ]
                cell_text = ", ".join(shown)
                if len(mutations) > 4:
                    cell_text += f" <span style=\"color:#82a9c8;\">(+{len(mutations) - 4})</span>"
                tooltip_lines = [f"{name}: {prob * 100:.0f}%" for name, prob in mutations]
                mut_label = QLabel(cell_text)
                mut_label.setTextFormat(Qt.RichText)
                mut_label.setWordWrap(True)
                mut_label.setStyleSheet("background:transparent; color:#efe8d9; padding:2px 4px;")
                mut_label.setToolTip("\n".join(tooltip_lines))
            else:
                mut_label = QLabel("—")
                mut_label.setStyleSheet("background:transparent; color:#756d61; padding:2px 4px;")
            self._pairs_table.setCellWidget(i - 1, 15, mut_label)
        self._pairs_table.resizeRowsToContents()
