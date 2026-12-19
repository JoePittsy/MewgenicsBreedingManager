"""Perfect 7 planner offspring tracker panel."""
from __future__ import annotations

from typing import Optional

from PySide6.QtWidgets import (
    QAbstractItemView, QFrame, QGridLayout, QHBoxLayout, QHeaderView, QLabel,
    QTableWidget, QTableWidgetItem, QVBoxLayout, QWidget,
)
from PySide6.QtCore import Qt, QSize
from PySide6.QtGui import QBrush, QColor

from save_parser import Cat, STAT_NAMES

from mewgenics.constants import STAT_COLORS
from mewgenics.utils.localization import _tr
from mewgenics.utils.tags import (
    _make_tag_icon, _cat_tags,
)
from mewgenics.utils.planner_state import (
    _load_perfect_planner_selected_offspring, _save_perfect_planner_selected_offspring,
)
from mewgenics.utils.calibration import (
    _trait_label_from_value, _trait_level_color,
)
from mewgenics.utils.cat_analysis import _cat_uid
from mewgenics.utils.styling import _enforce_min_font_in_widget_tree


class PerfectPlannerOffspringTracker(QWidget):
    """Track the actual and projected offspring for Perfect 7 planner pairs."""

    def __init__(self, parent=None):
        super().__init__(parent)
        self.setStyleSheet(
            "QWidget { background:#100e0b; }"
            "QLabel { color:#cfc6b4; }"
            "QTableWidget { background:#16140f; color:#efe8d9; border:1px solid #2c2821; }"
            "QHeaderView::section { background:#1c1914; color:#82a9c8; border:none; padding:4px; font-weight:bold; }"
        )
        self._rows: list[dict] = []
        self._render_rows: list[dict] = []
        self._selected_offspring_by_pair: dict[tuple[int, int], int] = {}
        self._save_path: Optional[str] = None
        self._selected_child_uid_by_pair_key: dict[str, str] = _load_perfect_planner_selected_offspring(self._save_path)
        self._navigate_to_cat_callback = None
        self._select_offspring_callback = None

        root = QVBoxLayout(self)
        root.setContentsMargins(12, 12, 12, 12)
        root.setSpacing(10)

        header = QHBoxLayout()
        self._title = QLabel(_tr("perfect_planner.offspring_tracker.title", default="Offspring Tracker"))
        self._title.setStyleSheet("color:#efe8d9; font-size:18px; font-weight:bold;")
        self._summary = QLabel(_tr(
            "perfect_planner.offspring_tracker.summary_empty",
            default="Build a plan to track offspring outcomes.",
        ))
        self._summary.setStyleSheet("color:#756d61; font-size:11px;")
        header.addWidget(self._title)
        header.addStretch()
        header.addWidget(self._summary)
        root.addLayout(header)

        self._desc = QLabel(_tr(
            "perfect_planner.offspring_tracker.description",
            default="Track each planned pair, any kittens already in the save, and the projected stat / inbreeding outcome.",
        ))
        self._desc.setWordWrap(True)
        self._desc.setStyleSheet("color:#82a9c8; font-size:11px;")
        root.addWidget(self._desc)

        self._table = QTableWidget(0, 16)
        self._table.setIconSize(QSize(60, 20))
        self._table.setHorizontalHeaderLabels([
            _tr("perfect_planner.offspring_tracker.table.parent_a", default="Parent A"),
            _tr("perfect_planner.offspring_tracker.table.parent_b", default="Parent B"),
            _tr("perfect_planner.offspring_tracker.table.offspring", default="Offspring"),
            "Sel",
            "Age",
            "STR",
            "DEX",
            "CON",
            "INT",
            "SPD",
            "CHA",
            "LCK",
            "Agg",
            "Lib",
            "Inbred",
            "Notes",
        ])
        self._table.verticalHeader().setVisible(False)
        self._table.setSelectionBehavior(QAbstractItemView.SelectItems)
        self._table.setSelectionMode(QAbstractItemView.SingleSelection)
        self._table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self._table.setAlternatingRowColors(True)
        self._table.setWordWrap(True)
        self._table.setSortingEnabled(False)
        hh = self._table.horizontalHeader()
        hh.setDefaultAlignment(Qt.AlignCenter)
        hh.setStretchLastSection(False)
        hh.setSectionResizeMode(0, QHeaderView.Interactive)
        hh.setSectionResizeMode(1, QHeaderView.Interactive)
        hh.setSectionResizeMode(2, QHeaderView.Interactive)
        hh.setSectionResizeMode(3, QHeaderView.Fixed)
        hh.setSectionResizeMode(4, QHeaderView.Fixed)
        for col in range(5, 12):
            hh.setSectionResizeMode(col, QHeaderView.Fixed)
        for col in range(12, 15):
            hh.setSectionResizeMode(col, QHeaderView.Fixed)
        hh.setSectionResizeMode(15, QHeaderView.Stretch)
        self._table.setColumnWidth(0, 145)
        self._table.setColumnWidth(1, 145)
        self._table.setColumnWidth(2, 145)
        self._table.setColumnWidth(3, 24)
        self._table.setColumnWidth(4, 44)
        for col in range(5, 12):
            self._table.setColumnWidth(col, 44)
        self._table.setColumnWidth(12, 52)
        self._table.setColumnWidth(13, 52)
        self._table.setColumnWidth(14, 60)
        self._table.setColumnWidth(15, 100)
        self._table.setStyleSheet("""
            QTableWidget {
                background:#16140f;
                color:#efe8d9;
                border:1px solid #2c2821;
                font-size:9px;
            }
            QTableWidget::item { padding:1px 2px; }
            QHeaderView::section {
                background:#1c1914;
                color:#82a9c8;
                border:none;
                border-bottom:1px solid #2c2821;
                padding:2px 2px;
                font-weight:bold;
                font-size:8px;
            }
        """)
        self._table.cellClicked.connect(self._on_cell_clicked)
        root.addWidget(self._table, 1)

        self.retranslate_ui()
        _enforce_min_font_in_widget_tree(self)
        self._table.setSortingEnabled(False)
        self._table.horizontalHeader().setSortIndicatorShown(False)

    def set_navigate_to_cat_callback(self, callback):
        self._navigate_to_cat_callback = callback

    def retranslate_ui(self):
        self._title.setText(_tr("perfect_planner.offspring_tracker.title", default="Offspring Tracker"))
        self._desc.setText(_tr(
            "perfect_planner.offspring_tracker.description",
            default="Track each planned pair, any kittens already in the save, and the projected stat / inbreeding outcome.",
        ))
        self._table.setHorizontalHeaderLabels([
            _tr("perfect_planner.offspring_tracker.table.parent_a", default="Parent A"),
            _tr("perfect_planner.offspring_tracker.table.parent_b", default="Parent B"),
            _tr("perfect_planner.offspring_tracker.table.offspring", default="Offspring"),
            "Sel",
            "Age",
            "STR",
            "DEX",
            "CON",
            "INT",
            "SPD",
            "CHA",
            "LCK",
            "Agg",
            "Lib",
            "Inbred",
            "Notes",
        ])
        if self._rows:
            self.set_rows(self._rows)
        else:
            self._summary.setText(_tr(
                "perfect_planner.offspring_tracker.summary_empty",
                default="Build a plan to track offspring outcomes.",
            ))

    @staticmethod
    def _parent_caption(cat: Cat) -> str:
        room = cat.room_display or cat.status or "?"
        heart = " \u2665" if getattr(cat, "lovers", None) else ""
        return f"{cat.name}{heart}\n{cat.gender_display} \u00b7 {room}"

    @staticmethod
    def _parent_tooltip(cat: Cat) -> str:
        room = cat.room_display or cat.status or "?"
        return (
            f"Room: {room}\n"
            f"Generation: {getattr(cat, 'generation', 0)}\n"
            f"Base sum: {sum(cat.base_stats.values())}"
        )

    @staticmethod
    def _offspring_caption(children: list[Cat]) -> str:
        if not children:
            return "No tracked offspring yet"

        lines = [f"Tracked offspring ({len(children)})"]
        for child in children[:3]:
            lines.append(f"{child.name} ({child.gender_display})")
        if len(children) > 3:
            lines.append(f"+{len(children) - 3} more")
        return "\n".join(lines)

    @staticmethod
    def _offspring_tooltip(children: list[Cat]) -> str:
        if not children:
            return "No tracked offspring are recorded for this pair yet."
        return "\n".join(
            f"{child.name} ({child.gender_display}) - {child.room_display or child.status or '?'}"
            for child in children
        )

    @staticmethod
    def _pair_key_for_cats(cat_a: Cat, cat_b: Cat) -> tuple[int, int]:
        a_key, b_key = cat_a.db_key, cat_b.db_key
        return (a_key, b_key) if a_key < b_key else (b_key, a_key)

    @staticmethod
    def _pair_uid_key(cat_a: Cat, cat_b: Cat) -> str:
        a_uid = _cat_uid(cat_a)
        b_uid = _cat_uid(cat_b)
        if not a_uid or not b_uid:
            return ""
        left, right = sorted((a_uid, b_uid))
        return f"{left}|{right}"

    def _set_selected_child(self, cat_a: Cat, cat_b: Cat, child: Optional[Cat]) -> bool:
        pair_key = self._pair_key_for_cats(cat_a, cat_b)
        pair_uid_key = self._pair_uid_key(cat_a, cat_b)
        current = self._selected_offspring_by_pair.get(pair_key)
        child_uid = _cat_uid(child) if child is not None else ""

        if child is None:
            self._selected_offspring_by_pair.pop(pair_key, None)
            if pair_uid_key:
                self._selected_child_uid_by_pair_key.pop(pair_uid_key, None)
            _save_perfect_planner_selected_offspring(self._selected_child_uid_by_pair_key, self._save_path)
            return False

        if current == child.db_key:
            self._selected_offspring_by_pair.pop(pair_key, None)
            if pair_uid_key:
                self._selected_child_uid_by_pair_key.pop(pair_uid_key, None)
            _save_perfect_planner_selected_offspring(self._selected_child_uid_by_pair_key, self._save_path)
            return False

        self._selected_offspring_by_pair[pair_key] = child.db_key
        if pair_uid_key and child_uid:
            self._selected_child_uid_by_pair_key[pair_uid_key] = child_uid
            _save_perfect_planner_selected_offspring(self._selected_child_uid_by_pair_key, self._save_path)
        return True

    @staticmethod
    def _compact_stat_lines(values: dict[str, int] | dict[str, float], *, expected: bool = False) -> list[str]:
        def _fmt(stat: str) -> str:
            prefix = stat[:3].title()
            val = values.get(stat, 0)
            return f"{prefix} {val:.1f}" if expected else f"{prefix} {int(val)}"

        return [
            " | ".join(_fmt(stat) for stat in STAT_NAMES[:4]),
            " | ".join(_fmt(stat) for stat in STAT_NAMES[4:]),
        ]

    @staticmethod
    def _born_stats_caption(cat: Cat) -> str:
        return "\n".join(["Actual"] + PerfectPlannerOffspringTracker._compact_stat_lines(cat.base_stats))

    @staticmethod
    def _expected_stats_caption(projection: dict) -> str:
        stat_ranges = projection.get("stat_ranges", {})

        def _fmt(stat: str) -> str:
            lo, hi = stat_ranges.get(stat, (0, 0))
            prefix = stat[:3].title()
            return f"{prefix} {lo}" if lo == hi else f"{prefix} {lo}-{hi}"

        return "\n".join([
            "Expected",
            " | ".join(_fmt(stat) for stat in STAT_NAMES[:4]),
            " | ".join(_fmt(stat) for stat in STAT_NAMES[4:]),
        ])

    @staticmethod
    def _born_attributes_caption(cat: Cat) -> str:
        inbred = _trait_label_from_value("inbredness", getattr(cat, "inbredness", 0.0)) or "unknown"
        aggression = _trait_label_from_value("aggression", getattr(cat, "aggression", 0.0)) or "unknown"
        libido = _trait_label_from_value("libido", getattr(cat, "libido", 0.0)) or "unknown"
        return f"Inbred {inbred} | Agg {aggression} | Lib {libido}"

    @staticmethod
    def _expected_attributes_caption(cat_a: Cat, cat_b: Cat, coi: float, risk: float, shared_total: int, shared_recent: int) -> str:
        inbred = _trait_label_from_value("inbredness", coi) or "unknown"
        aggression = _trait_label_from_value("aggression", (getattr(cat_a, "aggression", 0.0) + getattr(cat_b, "aggression", 0.0)) / 2.0) or "unknown"
        libido = _trait_label_from_value("libido", (getattr(cat_a, "libido", 0.0) + getattr(cat_b, "libido", 0.0)) / 2.0) or "unknown"
        return f"Inbred {inbred} | Agg {aggression} | Lib {libido}"

    @staticmethod
    def _metric_item(label: str, detail: str, bg: QColor, tooltip: str) -> QTableWidgetItem:
        item = QTableWidgetItem(label)
        item.setTextAlignment(Qt.AlignCenter)
        item.setBackground(QBrush(bg))
        item.setForeground(QBrush(QColor(239, 232, 217)))
        item.setToolTip(tooltip)
        return item

    def _build_attributes_widget(
        self,
        aggression_value: float,
        libido_value: float,
        inbred_value: float,
    ) -> QWidget:
        wrapper = QFrame()
        wrapper.setStyleSheet("QFrame { background: transparent; border: none; }")
        layout = QVBoxLayout(wrapper)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(2)

        grid = QGridLayout()
        grid.setContentsMargins(0, 0, 0, 0)
        grid.setHorizontalSpacing(4)
        grid.setVerticalSpacing(2)

        values = [
            ("aggression", aggression_value),
            ("libido", libido_value),
            ("inbredness", inbred_value),
        ]
        for col, (field, value) in enumerate(values):
            header = QLabel(field.title())
            header.setAlignment(Qt.AlignCenter)
            header.setStyleSheet("color:#82a9c8; font-size:8px; font-weight:bold;")
            grid.addWidget(header, 0, col)

            label = _trait_label_from_value(field, value) or "unknown"
            item = QLabel(label)
            item.setAlignment(Qt.AlignCenter)
            item.setStyleSheet(
                f"background:{_trait_level_color(label).name()}; color:#efe8d9; "
                "font-size:9px; font-weight:bold; border-radius:3px; padding:1px 4px;"
            )
            item.setToolTip(f"{field.title()}: {value:.3f} ({label})")
            grid.addWidget(item, 1, col)

        layout.addLayout(grid)
        wrapper.setToolTip(
            f"Aggression: {aggression_value:.3f} ({_trait_label_from_value('aggression', aggression_value) or 'unknown'})\n"
            f"Libido: {libido_value:.3f} ({_trait_label_from_value('libido', libido_value) or 'unknown'})\n"
            f"Inbredness: {inbred_value:.3f} ({_trait_label_from_value('inbredness', inbred_value) or 'unknown'})"
        )
        return wrapper

    @staticmethod
    def _stats_caption(projection: dict) -> str:
        stat_ranges = projection.get("stat_ranges", {})
        first_line: list[str] = []
        second_line: list[str] = []
        for stat in STAT_NAMES[:4]:
            lo, hi = stat_ranges.get(stat, (0, 0))
            first_line.append(f"{stat} {lo}" if lo == hi else f"{stat} {lo}-{hi}")
        for stat in STAT_NAMES[4:]:
            lo, hi = stat_ranges.get(stat, (0, 0))
            second_line.append(f"{stat} {lo}" if lo == hi else f"{stat} {lo}-{hi}")

        sum_lo, sum_hi = projection.get("sum_range", (0, 0))
        avg_expected = float(projection.get("avg_expected", 0.0))
        seven_plus = float(projection.get("seven_plus_total", 0.0))
        return "\n".join([
            "Stats",
            " | ".join(first_line),
            " | ".join(second_line),
            f"Sum {sum_lo}-{sum_hi} | Avg {avg_expected:.1f} | 7+ {seven_plus:.1f}/7",
        ])

    @staticmethod
    def _stats_tooltip(projection: dict) -> str:
        stat_ranges = projection.get("stat_ranges", {})
        expected_stats = projection.get("expected_stats", {})
        lines = ["Projected stat ranges:"]
        for stat in STAT_NAMES:
            lo, hi = stat_ranges.get(stat, (0, 0))
            expected = float(expected_stats.get(stat, hi))
            lines.append(f"  {stat}: {lo}-{hi} (expected {expected:.1f})")
        locked = ", ".join(projection.get("locked_stats", ())) or "none"
        reachable = ", ".join(projection.get("reachable_stats", ())) or "none"
        missing = ", ".join(projection.get("missing_stats", ())) or "none"
        sum_lo, sum_hi = projection.get("sum_range", (0, 0))
        lines.extend([
            f"Sum range: {sum_lo}-{sum_hi}",
            f"Locked stats: {locked}",
            f"Reachable stats: {reachable}",
            f"Missing stats: {missing}",
        ])
        return "\n".join(lines)

    @staticmethod
    def _notes_caption(projection: dict, coi: float, risk: float, shared_total: int, shared_recent: int) -> str:
        locked = ", ".join(projection.get("locked_stats", ())) or "none"
        reachable = ", ".join(projection.get("reachable_stats", ())) or "none"
        missing = ", ".join(projection.get("missing_stats", ())) or "none"
        label = _trait_label_from_value("inbredness", coi) or "unknown"
        return (
            f"Lck {locked} | Rch {reachable} | Miss {missing} | "
            f"Inbred {label} | R {risk:.1f}% | Sh {shared_total}/{shared_recent}"
        )

    @staticmethod
    def _inbredness_caption(coi: float, risk: float, shared_total: int, shared_recent: int) -> str:
        label = _trait_label_from_value("inbredness", coi) or "unknown"
        return "\n".join([
            "Inbredness",
            f"{label} | COI {coi * 100:.1f}% | Risk {risk:.1f}%",
            f"Shared {shared_total} total / {shared_recent} recent",
        ])

    @staticmethod
    def _inbredness_tooltip(coi: float, risk: float, shared_total: int, shared_recent: int) -> str:
        label = _trait_label_from_value("inbredness", coi) or "unknown"
        return (
            f"Inbredness label: {label}\n"
            f"Coefficient of inbreeding: {coi:.3f}\n"
            f"Birth defect risk: {risk:.1f}%\n"
            f"Shared ancestors: {shared_total} total, {shared_recent} recent"
        )

    @staticmethod
    def _stat_tint(color: QColor, strength: float = 0.26, lift: int = 16) -> QColor:
        return QColor(
            min(255, int(color.red() * strength) + lift),
            min(255, int(color.green() * strength) + lift),
            min(255, int(color.blue() * strength) + lift),
        )

    def _build_stats_widget(
        self,
        *,
        projection: dict,
        actual_stats: dict[str, int] | None = None,
        trait_values: dict[str, float] | None = None,
        detail_text: str = "",
    ) -> QWidget:
        table = QTableWidget(2, len(STAT_NAMES) + 3)
        table.setObjectName("offspringMetricsTable")
        table.setHorizontalHeaderLabels([s.upper() for s in STAT_NAMES] + ["AGG", "LIB", "INBRED"])
        table.setVerticalHeaderLabels(["Value", "Details"])
        table.verticalHeader().setVisible(False)
        table.setSelectionMode(QAbstractItemView.NoSelection)
        table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        table.setFocusPolicy(Qt.NoFocus)
        table.setAlternatingRowColors(False)
        table.setShowGrid(True)
        table.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        table.setVerticalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        table.setStyleSheet("""
            QTableWidget {
                background:#16140f;
                color:#efe8d9;
                border:1px solid #2c2821;
                font-size:9px;
            }
            QTableWidget::item { padding:1px 2px; }
            QHeaderView::section {
                background:#1c1914;
                color:#82a9c8;
                border:none;
                border-bottom:1px solid #2c2821;
                padding:1px 2px;
                font-weight:bold;
                font-size:8px;
            }
        """)
        hh = table.horizontalHeader()
        hh.setDefaultAlignment(Qt.AlignCenter)
        for col in range(len(STAT_NAMES) + 3):
            hh.setSectionResizeMode(col, QHeaderView.Stretch)
        table.verticalHeader().setDefaultSectionSize(18)
        table.horizontalHeader().setFixedHeight(16)

        stat_ranges = projection.get("stat_ranges", {})
        expected_stats = projection.get("expected_stats", {})
        stat_map = actual_stats or {}
        trait_map = trait_values or {}

        def _metric_item(text: str, bg: QColor, tooltip: str) -> QTableWidgetItem:
            item = QTableWidgetItem(text)
            item.setTextAlignment(Qt.AlignCenter)
            item.setBackground(QBrush(bg))
            item.setForeground(QBrush(QColor(239, 232, 217)))
            item.setToolTip(tooltip)
            return item

        for col, stat in enumerate(STAT_NAMES):
            if actual_stats is not None:
                value = int(stat_map.get(stat, 0))
                detail = "actual"
                base = STAT_COLORS.get(value, QColor(117, 109, 97))
                bg = self._stat_tint(base, strength=0.28, lift=18)
                tip = f"{stat}: {value}"
                text = str(value)
            else:
                lo, hi = stat_ranges.get(stat, (0, 0))
                detail = "projected"
                base = STAT_COLORS.get(max(lo, hi), QColor(117, 109, 97))
                bg = self._stat_tint(base, strength=0.22, lift=18)
                expected = float(expected_stats.get(stat, hi))
                text = f"{lo}" if lo == hi else f"{lo}-{hi}"
                tip = f"{stat}: {lo}-{hi} (expected {expected:.1f})"
            table.setItem(0, col, _metric_item(text, bg, tip))
            table.setItem(1, col, _metric_item(detail, QColor(28, 25, 20), tip))

        for offset, field in enumerate(("aggression", "libido", "inbredness"), start=len(STAT_NAMES)):
            value = float(trait_map.get(field, 0.0))
            text = _trait_label_from_value(field, value) or "unknown"
            detail = "actual" if actual_stats is not None else "projected"
            tip = f"{field.title()}: {value:.3f} ({text})"
            bg = _trait_level_color(text)
            table.setItem(0, offset, _metric_item(text, bg, tip))
            table.setItem(1, offset, _metric_item(detail, QColor(28, 25, 20), tip))

        if detail_text:
            table.setToolTip(detail_text)
        table.setFixedHeight(table.horizontalHeader().height() + sum(table.rowHeight(i) for i in range(table.rowCount())) + 6)
        wrapper = QFrame()
        wrapper.setStyleSheet("QFrame { background: transparent; border: none; }")
        layout = QVBoxLayout(wrapper)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(0)
        layout.addWidget(table)
        return wrapper

    def set_rows(self, rows: list[dict]):
        restore_row = self._table.currentRow()
        restore_column = self._table.currentColumn()
        self._rows = list(rows)
        self._selected_offspring_by_pair = {}
        tracked_offspring = sum(len(row.get("known_offspring", [])) for row in self._rows)
        using_count = sum(1 for row in self._rows if row.get("source") == "using")
        suggested_count = len(self._rows) - using_count
        self._table.clearSpans()
        self._table.setSortingEnabled(False)
        self._table.horizontalHeader().setSortIndicatorShown(False)
        try:

            if not self._rows:
                self._render_rows = []
                self._table.setRowCount(0)
                self._summary.setText(_tr(
                    "perfect_planner.offspring_tracker.summary_empty",
                    default="Build a plan to track offspring outcomes.",
                ))
                return

            self._summary.setText(_tr(
                "perfect_planner.offspring_tracker.summary",
                default="{pairs} pairs tracked | {offspring} known offspring already in the save",
                pairs=len(self._rows),
                offspring=tracked_offspring,
            ) + f" | {using_count} using, {suggested_count} suggested")

            render_rows: list[dict] = []
            for pair_row in self._rows:
                known_offspring = list(pair_row.get("known_offspring", []))
                if known_offspring:
                    for child_idx, child in enumerate(known_offspring, 1):
                        render_rows.append({
                            "pair": pair_row,
                            "child": child,
                            "child_index": child_idx,
                            "is_expected": False,
                        })
                else:
                    render_rows.append({
                        "pair": pair_row,
                        "child": None,
                        "child_index": 1,
                        "is_expected": True,
                    })

            self._render_rows = render_rows
            self._table.setRowCount(len(render_rows))
            row_idx = 0
            for pair_row in self._rows:
                cat_a = pair_row["cat_a"]
                cat_b = pair_row["cat_b"]
                projection = pair_row["projection"]
                known_offspring = list(pair_row.get("known_offspring", []))
                risk = float(pair_row.get("risk", 0.0))
                coi = float(pair_row.get("coi", 0.0))
                shared_total, shared_recent = pair_row.get("shared", (0, 0))
                pair_key = self._pair_key_for_cats(cat_a, cat_b)
                pair_uid_key = self._pair_uid_key(cat_a, cat_b)
                selected_child_uid = self._selected_child_uid_by_pair_key.get(pair_uid_key, "")
                selected_child_db = None
                if pair_uid_key:
                    for child in known_offspring:
                        if _cat_uid(child) and _cat_uid(child) == selected_child_uid:
                            selected_child_db = child.db_key
                            self._selected_offspring_by_pair[pair_key] = child.db_key
                            break
                    if selected_child_db is None:
                        self._selected_offspring_by_pair.pop(pair_key, None)

                span = len(known_offspring) if known_offspring else 1
                parent_a_item = QTableWidgetItem(self._parent_caption(cat_a))
                parent_a_item.setData(Qt.UserRole, cat_a.db_key)
                parent_a_item.setToolTip(self._parent_tooltip(cat_a))
                parent_a_item.setForeground(QBrush(QColor(130, 169, 200)))
                icon_a = _make_tag_icon(_cat_tags(cat_a), dot_size=14, spacing=4)
                if not icon_a.isNull():
                    parent_a_item.setIcon(icon_a)

                parent_b_item = QTableWidgetItem(self._parent_caption(cat_b))
                parent_b_item.setData(Qt.UserRole, cat_b.db_key)
                parent_b_item.setToolTip(self._parent_tooltip(cat_b))
                parent_b_item.setForeground(QBrush(QColor(130, 169, 200)))
                icon_b = _make_tag_icon(_cat_tags(cat_b), dot_size=14, spacing=4)
                if not icon_b.isNull():
                    parent_b_item.setIcon(icon_b)

                if span > 1:
                    self._table.setSpan(row_idx, 0, span, 1)
                    self._table.setSpan(row_idx, 1, span, 1)

                self._table.setItem(row_idx, 0, parent_a_item)
                self._table.setItem(row_idx, 1, parent_b_item)

                for child_offset in range(span):
                    current_row = row_idx + child_offset
                    child = known_offspring[child_offset] if known_offspring else None
                    render_row = self._render_rows[current_row]

                    if child is not None:
                        heart = " \u2665" if getattr(child, "lovers", None) else ""
                        selected = selected_child_db == child.db_key
                        offspring_text = f"{child.name}{heart}"
                        age_text = str(child.age) if getattr(child, "age", None) is not None else "\u2014"
                        offspring_color = QColor(147, 184, 111) if selected else QColor(130, 169, 200)
                    else:
                        offspring_text = "Not yet"
                        age_text = "\u2014"
                        offspring_color = QColor(160, 150, 138)

                    offspring_item = QTableWidgetItem(offspring_text)
                    offspring_item.setToolTip(
                        self._offspring_tooltip(known_offspring) if child is None else f"{child.name} ({child.gender_display})"
                    )
                    offspring_item.setTextAlignment(Qt.AlignLeft | Qt.AlignVCenter)
                    offspring_item.setForeground(QBrush(offspring_color))
                    offspring_item.setData(Qt.UserRole, child.db_key if child is not None else None)
                    if child is not None:
                        f = offspring_item.font()
                        f.setUnderline(True)
                        offspring_item.setFont(f)
                        offspring_item.setForeground(QBrush(offspring_color))
                        lover_note = ""
                        if getattr(child, "lovers", None):
                            lover_note = "\nIn love with: " + ", ".join(other.name for other in child.lovers)
                        selected_note = "\nSelected for next breeding." if selected_child_db == child.db_key else ""
                        offspring_item.setToolTip(f"{child.name} ({child.gender_display}){lover_note}{selected_note}\nClick to open in the main cat view.")

                    self._table.setItem(current_row, 2, offspring_item)
                    sel_item = QTableWidgetItem("\u2611" if child is not None and selected_child_db == child.db_key else "\u2610")
                    sel_item.setTextAlignment(Qt.AlignCenter)
                    sel_item.setForeground(QBrush(QColor(147, 184, 111) if child is not None and selected_child_db == child.db_key else QColor(130, 169, 200)))
                    sel_item.setToolTip("Selected offspring for next breeding" if child is not None and selected_child_db == child.db_key else "Click to select this offspring")
                    self._table.setItem(current_row, 3, sel_item)
                    age_item = QTableWidgetItem(age_text)
                    age_item.setTextAlignment(Qt.AlignCenter)
                    age_item.setForeground(QBrush(QColor(147, 184, 111) if child is not None else QColor(130, 169, 200)))
                    age_item.setToolTip("Actual age" if child is not None else "Projected")
                    self._table.setItem(current_row, 4, age_item)
                    if child is not None:
                        stat_values = child.base_stats
                        trait_values = {
                            "aggression": float(getattr(child, "aggression", 0.0) or 0.0),
                            "libido": float(getattr(child, "libido", 0.0) or 0.0),
                            "inbredness": float(getattr(child, "inbredness", 0.0) or 0.0),
                        }
                    else:
                        stat_values = None
                        trait_values = {
                            "aggression": (getattr(cat_a, "aggression", 0.0) + getattr(cat_b, "aggression", 0.0)) / 2.0,
                            "libido": (getattr(cat_a, "libido", 0.0) + getattr(cat_b, "libido", 0.0)) / 2.0,
                            "inbredness": coi,
                        }

                    for stat_idx, stat in enumerate(STAT_NAMES, start=5):
                        if stat_values is not None:
                            val = int(stat_values.get(stat, 0))
                            label = str(val)
                            base = STAT_COLORS.get(val, QColor(117, 109, 97))
                            bg = self._stat_tint(base, strength=0.28, lift=18)
                            tip = f"Actual {stat}: {val}"
                        else:
                            lo, hi = projection["stat_ranges"].get(stat, (0, 0))
                            label = f"{lo}" if lo == hi else f"{lo}-{hi}"
                            base = STAT_COLORS.get(max(lo, hi), QColor(117, 109, 97))
                            bg = self._stat_tint(base, strength=0.22, lift=18)
                            tip = f"Projected {stat}: {lo}-{hi} (expected {float(projection.get('expected_stats', {}).get(stat, 0.0)):.1f})"
                        self._table.setItem(current_row, stat_idx, self._metric_item(label, "", bg, tip))

                    for trait_idx, field in enumerate(("aggression", "libido", "inbredness"), start=12):
                        value = float(trait_values[field])
                        label = _trait_label_from_value(field, value) or "unknown"
                        bg = _trait_level_color(label)
                        tip = f"{field.title()}: {value:.3f} ({label})"
                        self._table.setItem(current_row, trait_idx, self._metric_item(label, "", bg, tip))

                    note_text = "Projected" if child is None else ""
                    note_item = QTableWidgetItem(note_text)
                    note_item.setTextAlignment(Qt.AlignLeft | Qt.AlignVCenter)
                    note_item.setForeground(QBrush(QColor(220, 171, 72) if child is None else QColor(130, 169, 200)))
                    note_item.setToolTip("Projected offspring" if child is None else "")
                    self._table.setItem(current_row, 15, note_item)

                    self._table.setRowHeight(current_row, max(self._table.rowHeight(current_row), 38))

                row_idx += span
        finally:
            if 0 <= restore_row < self._table.rowCount() and 0 <= restore_column < self._table.columnCount():
                self._table.setCurrentCell(restore_row, restore_column)

    def set_save_path(self, save_path: Optional[str], *, refresh_existing: bool = True):
        self._save_path = save_path
        self._selected_child_uid_by_pair_key = _load_perfect_planner_selected_offspring(self._save_path)
        if refresh_existing and self._rows:
            self.set_rows(self._rows)

    def reset_to_defaults(self):
        self._selected_offspring_by_pair = {}
        self._selected_child_uid_by_pair_key = {}
        _save_perfect_planner_selected_offspring(self._selected_child_uid_by_pair_key, self._save_path)
        if self._rows:
            self.set_rows(self._rows)
        else:
            self._table.clearSelection()

    def clear(self):
        self._rows = []
        self._render_rows = []
        self._table.clearSpans()
        self._table.setRowCount(0)
        self._summary.setText(_tr(
            "perfect_planner.offspring_tracker.summary_empty",
            default="Build a plan to track offspring outcomes.",
        ))

    def _on_cell_clicked(self, row: int, column: int):
        if column == 2 and 0 <= row < len(self._render_rows):
            render_row = self._render_rows[row]
            child = render_row.get("child")
            if child is not None:
                pair_row = render_row.get("pair", {})
                cat_a = pair_row.get("cat_a")
                cat_b = pair_row.get("cat_b")
                if hasattr(cat_a, "db_key") and hasattr(cat_b, "db_key"):
                    self._set_selected_child(cat_a, cat_b, child)
                    self.set_rows(self._rows)
                if self._navigate_to_cat_callback is not None:
                    self._navigate_to_cat_callback(int(child.db_key))
                if self._select_offspring_callback is not None:
                    self._select_offspring_callback(render_row)
                return
            if self._select_offspring_callback is not None:
                self._select_offspring_callback(render_row)
            return
        if column == 3 and 0 <= row < len(self._render_rows):
            render_row = self._render_rows[row]
            child = render_row.get("child")
            if child is None:
                return
            pair_row = render_row.get("pair", {})
            cat_a = pair_row.get("cat_a")
            cat_b = pair_row.get("cat_b")
            if hasattr(cat_a, "db_key") and hasattr(cat_b, "db_key"):
                self._set_selected_child(cat_a, cat_b, child)
                self.set_rows(self._rows)
            if self._select_offspring_callback is not None:
                self._select_offspring_callback(render_row)
            return
        if column not in (0, 1):
            return
        if self._navigate_to_cat_callback is None:
            return
        item = self._table.item(row, column)
        if item is None:
            return
        db_key = item.data(Qt.UserRole)
        if db_key is not None:
            self._navigate_to_cat_callback(int(db_key))
