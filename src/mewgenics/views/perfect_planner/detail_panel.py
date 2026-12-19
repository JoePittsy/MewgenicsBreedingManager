"""Perfect 7 planner stage detail panel."""
from __future__ import annotations

from typing import Optional

from PySide6.QtWidgets import (
    QAbstractItemView, QGridLayout, QHeaderView, QLabel, QSizePolicy, QTableWidget,
    QTableWidgetItem, QVBoxLayout, QWidget,
)
from PySide6.QtCore import Qt
from PySide6.QtGui import QBrush, QColor

from save_parser import STAT_NAMES

from mewgenics.constants import STAT_COLORS
from mewgenics.utils.localization import _tr
from mewgenics.utils.tags import _make_tag_icon
from mewgenics.utils.calibration import _trait_level_color

from mewgenics.views.planner_traits import _planner_trait_color, _planner_trait_tooltip


class PerfectPlannerDetailPanel(QWidget):
    def __init__(self):
        super().__init__()
        self.setStyleSheet("background:#100e0b; border-top:1px solid #24201a;")
        root = QVBoxLayout(self)
        root.setContentsMargins(10, 6, 10, 8)
        root.setSpacing(6)

        self._summary = QLabel(_tr("perfect_planner.detail.summary.select_stage"))
        self._summary.setStyleSheet("color:#a0968a; font-size:11px;")
        self._summary.setWordWrap(True)
        root.addWidget(self._summary)

        self._context = QLabel("")
        self._context.setStyleSheet("color:#82a9c8; font-size:10px; font-style:italic;")
        self._context.setWordWrap(True)
        self._context.hide()
        root.addWidget(self._context)

        self._actions_table = QTableWidget(0, 3)
        self._actions_table.setHorizontalHeaderLabels([
            _tr("perfect_planner.detail.table.target", default="Target"),
            _tr("perfect_planner.table.coverage", default="7s"),
            _tr("perfect_planner.table.risk", default="Risk%"),
        ])
        self._actions_table.verticalHeader().setVisible(False)
        self._actions_table.setSelectionMode(QAbstractItemView.NoSelection)
        self._actions_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self._actions_table.setFocusPolicy(Qt.NoFocus)
        self._actions_table.setWordWrap(True)
        self._actions_table.setAlternatingRowColors(True)
        self._actions_table.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Expanding)
        hh = self._actions_table.horizontalHeader()
        hh.setSectionResizeMode(0, QHeaderView.Interactive)
        hh.setSectionResizeMode(1, QHeaderView.Interactive)
        hh.setSectionResizeMode(2, QHeaderView.Interactive)
        self._actions_table.setColumnWidth(0, 450)
        self._actions_table.setColumnWidth(1, 52)
        self._actions_table.setColumnWidth(2, 52)
        self._actions_table.verticalHeader().setDefaultSectionSize(24)
        self._actions_table.setStyleSheet("""
            QTableWidget {
                background:#100e0b; alternate-background-color:#16140f;
                color:#efe8d9; border:1px solid #2c2821; font-size:10px;
            }
            QTableWidget::item { padding:2px 4px; }
            QHeaderView::section {
                background:#24201a; color:#a0968a; padding:5px 4px;
                border:none; border-bottom:1px solid #24201a;
                border-right:1px solid #24201a; font-size:10px; font-weight:bold;
            }
        """)
        root.addWidget(self._actions_table, 1)

        self._excluded_table = QTableWidget(0, 12)
        self._excluded_table.setHorizontalHeaderLabels([
            _tr("perfect_planner.detail.excluded.cat"), "STR", "DEX", "CON", "INT", "SPD", "CHA", "LCK",
            _tr("perfect_planner.detail.excluded.sum"),
            _tr("perfect_planner.detail.excluded.agg"),
            _tr("perfect_planner.detail.excluded.lib"),
            _tr("perfect_planner.detail.excluded.inbred"),
        ])
        self._excluded_table.verticalHeader().setVisible(False)
        self._excluded_table.setSelectionMode(QAbstractItemView.NoSelection)
        self._excluded_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self._excluded_table.setFocusPolicy(Qt.NoFocus)
        self._excluded_table.setAlternatingRowColors(True)
        self._excluded_table.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Expanding)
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
        self._excluded_table.verticalHeader().setDefaultSectionSize(22)
        self._excluded_table.setStyleSheet("""
            QTableWidget {
                background:#100e0b; alternate-background-color:#16140f;
                color:#efe8d9; border:1px solid #2c2821; font-size:10px;
            }
            QTableWidget::item { padding:2px 3px; }
            QHeaderView::section {
                background:#24201a; color:#a0968a; padding:5px 4px;
                border:none; border-bottom:1px solid #24201a;
                border-right:1px solid #24201a; font-size:10px; font-weight:bold;
            }
        """)
        root.addWidget(self._excluded_table, 1)

    def retranslate_ui(self):
        self._actions_table.setHorizontalHeaderLabels([
            _tr("perfect_planner.detail.table.target", default="Target"),
            _tr("perfect_planner.table.coverage", default="7s"),
            _tr("perfect_planner.table.risk", default="Risk%"),
        ])
        self._excluded_table.setHorizontalHeaderLabels([
            _tr("perfect_planner.detail.excluded.cat"), "STR", "DEX", "CON", "INT", "SPD", "CHA", "LCK",
            _tr("perfect_planner.detail.excluded.sum"),
            _tr("perfect_planner.detail.excluded.agg"),
            _tr("perfect_planner.detail.excluded.lib"),
            _tr("perfect_planner.detail.excluded.inbred"),
        ])

    @staticmethod
    def _build_target_grid(action: dict) -> QWidget:
        container = QWidget()
        grid = QGridLayout(container)
        grid.setContentsMargins(0, 0, 0, 0)
        grid.setHorizontalSpacing(2)
        grid.setVerticalSpacing(1)

        target_grid = action.get("target_grid") or {}
        parents = target_grid.get("parents", [])
        offspring = target_grid.get("offspring", {})
        mutation_summary = action.get("mutation_summary") or {}
        parent_summaries = []
        if isinstance(mutation_summary, dict):
            parent_summaries = list(mutation_summary.get("parents", []) or [])
        pair_summary = mutation_summary.get("pair") if isinstance(mutation_summary, dict) else None

        def _style_trait_label(lbl: QLabel, summary: Optional[dict], *, alpha: int, label: str, base_style: str):
            if not summary:
                lbl.setStyleSheet(base_style)
                return
            ratio = float(summary.get("ratio", 0.0))
            if abs(ratio) <= 1e-6:
                lbl.setStyleSheet(base_style)
                return
            color = _planner_trait_color(ratio)
            color.setAlpha(alpha)
            border = QColor(color).lighter(135)
            border.setAlpha(min(255, alpha + 50))
            lbl.setStyleSheet(
                base_style
                + f"background-color: rgba({color.red()},{color.green()},{color.blue()},{color.alpha()});"
                + f" border:1px solid rgba({border.red()},{border.green()},{border.blue()},{border.alpha()});"
                + " border-radius:3px; padding:1px 4px; color:#efe8d9;"
            )
            tooltip = _planner_trait_tooltip(summary, label=label)
            if tooltip:
                lbl.setToolTip(tooltip)

        name_col_width = 76
        for row_idx, header in enumerate(["", *STAT_NAMES, "Sum"]):
            if row_idx == 0:
                continue
            hdr = QLabel(header)
            hdr.setAlignment(Qt.AlignCenter)
            hdr.setStyleSheet("color:#4b6d89; font-size:8px; font-weight:bold;")
            grid.addWidget(hdr, 0, row_idx)

        def _parent_row(row: int, parent: dict):
            name = QLabel(parent.get("name", ""))
            name.setWordWrap(True)
            name.setMinimumWidth(name_col_width)
            _style_trait_label(
                name,
                parent_summaries[row - 1] if row - 1 < len(parent_summaries) else None,
                alpha=150,
                label=parent.get("name", "Parent"),
                base_style="color:#efe8d9; font-size:9px; font-weight:bold;",
            )
            if not name.toolTip():
                name.setToolTip(parent.get("name", ""))
            grid.addWidget(name, row, 0)
            for col, stat in enumerate(STAT_NAMES, 1):
                value = int(parent.get("stats", {}).get(stat, 0))
                c = STAT_COLORS.get(value, QColor(117, 109, 97))
                lbl = QLabel(str(value))
                lbl.setAlignment(Qt.AlignCenter)
                lbl.setStyleSheet(
                    f"background:rgb({c.red()},{c.green()},{c.blue()});"
                    "color:#efe8d9; font-size:9px; font-weight:bold;"
                    "border-radius:2px; padding:1px 4px;"
                )
                grid.addWidget(lbl, row, col)
            sum_lbl = QLabel(str(int(parent.get("sum", 0))))
            sum_lbl.setAlignment(Qt.AlignCenter)
            sum_lbl.setStyleSheet("color:#82a9c8; font-size:9px; font-weight:bold;")
            grid.addWidget(sum_lbl, row, len(STAT_NAMES) + 1)

        def _offspring_row(row: int, info: dict):
            name = QLabel(_tr("perfect_planner.detail.offspring"))
            _style_trait_label(
                name,
                pair_summary,
                alpha=120,
                label=_tr("perfect_planner.detail.offspring"),
                base_style="color:#756d61; font-size:8px; font-style:italic;",
            )
            if not name.toolTip():
                name.setToolTip(_tr("perfect_planner.detail.offspring"))
            grid.addWidget(name, row, 0)
            sum_lo, sum_hi = info.get("sum_range", (0, 0))
            for col, stat in enumerate(STAT_NAMES, 1):
                stat_info = info.get("stats", {}).get(stat, {})
                lo = int(stat_info.get("lo", 0))
                hi = int(stat_info.get("hi", 0))
                expected = float(stat_info.get("expected", hi))
                hi_color = STAT_COLORS.get(hi, QColor(117, 109, 97))
                if lo == hi:
                    text = f"{lo}"
                else:
                    text = f"{lo}-{hi}\n{expected:.1f}"
                lbl = QLabel(text)
                lbl.setAlignment(Qt.AlignCenter)
                lbl.setToolTip(_tr("perfect_planner.detail.tooltip.stat", stat=stat, lo=lo, hi=hi, expected=f"{expected:.1f}"))
                lbl.setStyleSheet(
                    f"background:rgba({hi_color.red()},{hi_color.green()},{hi_color.blue()},110);"
                    f"color:rgb({hi_color.red()},{hi_color.green()},{hi_color.blue()});"
                    "font-size:8px; font-weight:bold; border-radius:2px; padding:1px 3px;"
                )
                grid.addWidget(lbl, row, col)
            if sum_lo == sum_hi:
                sum_text = str(sum_lo)
            else:
                sum_text = f"{sum_lo}-{sum_hi}"
            sum_lbl = QLabel(sum_text)
            sum_lbl.setAlignment(Qt.AlignCenter)
            sum_lbl.setStyleSheet("color:#756d61; font-size:9px; font-weight:bold;")
            grid.addWidget(sum_lbl, row, len(STAT_NAMES) + 1)

        if len(parents) >= 1:
            _parent_row(1, parents[0])
        if len(parents) >= 2:
            _parent_row(2, parents[1])
        _offspring_row(3, offspring)
        container.setFixedHeight(84)
        return container

    def show_stage(self, data: Optional[dict], context_note: Optional[str] = None):
        if not data:
            self._summary.setText(_tr("perfect_planner.detail.summary.select_stage"))
            self._summary.setToolTip("")
            self._context.setText("")
            self._context.hide()
            self._actions_table.setRowCount(0)
            self._actions_table.show()
            self._excluded_table.hide()
            return

        if data.get("stage") == _tr("perfect_planner.stage.excluded"):
            rows = data.get("excluded_cat_rows", [])
            self._summary.setText(_tr("perfect_planner.detail.summary.excluded", count=len(rows)))
            self._summary.setToolTip(_tr("perfect_planner.detail.summary.excluded_tooltip"))
            self._context.setText(context_note or "")
            self._context.setVisible(bool(context_note))
            self._actions_table.hide()
            self._excluded_table.show()
            self._excluded_table.setRowCount(len(rows))
            for row_idx, cat_row in enumerate(rows):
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

        self._actions_table.show()
        self._excluded_table.hide()

        stage_label = data.get("stage", "")
        self._summary.setText(stage_label)
        self._summary.setToolTip("")
        self._context.setText(context_note or "")
        self._context.setVisible(bool(context_note))

        actions = data.get("actions", [])
        self._actions_table.setRowCount(len(actions))
        for row, action in enumerate(actions):
            coverage_value = action.get("coverage_value")
            if coverage_value is None:
                coverage_value = 0.0
            coverage_item = QTableWidgetItem(f"{float(coverage_value):.1f}/7")
            coverage_item.setTextAlignment(Qt.AlignCenter)
            if float(coverage_value) >= 6.0:
                coverage_item.setForeground(QBrush(QColor(147, 184, 111)))
            elif float(coverage_value) >= 4.5:
                coverage_item.setForeground(QBrush(QColor(220, 171, 72)))
            else:
                coverage_item.setForeground(QBrush(QColor(168, 130, 46)))

            risk_value = action.get("risk")
            risk_item = QTableWidgetItem("—" if risk_value is None else f"{float(risk_value):.0f}%")
            risk_item.setTextAlignment(Qt.AlignCenter)
            if risk_value is not None:
                risk = float(risk_value)
                if risk >= 50:
                    risk_item.setForeground(QBrush(QColor(217, 105, 93)))
                elif risk >= 20:
                    risk_item.setForeground(QBrush(QColor(220, 171, 72)))
                else:
                    risk_item.setForeground(QBrush(QColor(147, 184, 111)))

            if action.get("target_grid"):
                self._actions_table.setCellWidget(row, 0, self._build_target_grid(action))
            else:
                target_item = QTableWidgetItem(action.get("target", ""))
                self._actions_table.setItem(row, 0, target_item)
            self._actions_table.setItem(row, 1, coverage_item)
            self._actions_table.setItem(row, 2, risk_item)

        self._actions_table.resizeRowsToContents()
