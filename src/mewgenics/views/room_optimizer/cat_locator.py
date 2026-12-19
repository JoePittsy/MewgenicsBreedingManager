"""RoomOptimizerCatLocator: table of where each cat was assigned."""

from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QLabel, QTableWidget, QTableWidgetItem, QHeaderView, QAbstractItemView,
)
from PySide6.QtCore import Qt, QSize
from PySide6.QtGui import QColor, QBrush

from mewgenics.constants import PAIR_COLORS, _room_color, _room_tint, _room_key_from_display
from mewgenics.utils.localization import _tr
from mewgenics.utils.tags import _make_tag_icon
from mewgenics.models.cat_table_model import _SortByUserRoleItem


class RoomOptimizerCatLocator(QWidget):
    """Shows all cats with their current location vs assigned room, sorted by room priority."""

    COL_CAT = 0
    COL_AGE = 1
    COL_CURRENT = 2
    COL_MOVE_TO = 3
    COL_ACTION = 4

    def __init__(self):
        super().__init__()
        self.setStyleSheet("background:#100e0b;")
        self._navigate_to_cat_callback = None
        root = QVBoxLayout(self)
        root.setContentsMargins(10, 8, 10, 8)
        root.setSpacing(6)

        self._summary = QLabel(_tr("room_optimizer.locator.summary.empty"))
        self._summary.setStyleSheet("color:#a0968a; font-size:11px;")
        root.addWidget(self._summary)

        self._table = QTableWidget(0, 5)
        self._table.setIconSize(QSize(60, 20))
        self._table.setHorizontalHeaderLabels([
            _tr("room_optimizer.locator.table.cat"),
            _tr("room_optimizer.locator.table.age"),
            _tr("room_optimizer.locator.table.currently_in"),
            _tr("room_optimizer.locator.table.move_to"),
            _tr("room_optimizer.locator.table.action"),
        ])
        self._table.verticalHeader().setVisible(False)
        self._table.setSelectionMode(QAbstractItemView.SingleSelection)
        self._table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self._table.setFocusPolicy(Qt.NoFocus)
        self._table.setMouseTracking(True)
        self._table.cellClicked.connect(self._on_cat_clicked)
        self._table.cellEntered.connect(lambda r, c: self._table.setCursor(
            Qt.PointingHandCursor if c == self.COL_CAT else Qt.ArrowCursor
        ))
        self._table.setSortingEnabled(True)
        self._table.setAlternatingRowColors(True)
        hh = self._table.horizontalHeader()
        hh.setSectionResizeMode(self.COL_CAT, QHeaderView.Interactive)
        hh.setSectionResizeMode(self.COL_AGE, QHeaderView.Interactive)
        hh.setSectionResizeMode(self.COL_CURRENT, QHeaderView.Interactive)
        hh.setSectionResizeMode(self.COL_MOVE_TO, QHeaderView.Interactive)
        hh.setSectionResizeMode(self.COL_ACTION, QHeaderView.Interactive)
        self._table.setColumnWidth(self.COL_CAT, 220)
        self._table.setColumnWidth(self.COL_AGE, 45)
        self._table.setColumnWidth(self.COL_CURRENT, 140)
        self._table.setColumnWidth(self.COL_MOVE_TO, 140)
        self._table.setColumnWidth(self.COL_ACTION, 65)
        self._table.setStyleSheet("""
            QTableWidget {
                background:#100e0b; alternate-background-color:#16140f;
                color:#efe8d9; border:1px solid #2c2821; font-size:12px;
            }
            QTableWidget::item { padding:3px 6px; }
            QHeaderView::section {
                background:#24201a; color:#a0968a; padding:5px 4px;
                border:none; border-bottom:1px solid #24201a;
                border-right:1px solid #24201a; font-size:11px; font-weight:bold;
            }
        """)
        root.addWidget(self._table, 1)

    def set_navigate_to_cat_callback(self, callback):
        self._navigate_to_cat_callback = callback

    @staticmethod
    def _pair_color(room_order: float | int) -> QColor:
        try:
            rank = max(1, int(float(room_order or 0)) + 1)
        except (TypeError, ValueError):
            rank = 1
        return PAIR_COLORS[(rank - 1) % len(PAIR_COLORS)]

    @staticmethod
    def _pair_tint(color: QColor, strength: float = 0.28, lift: int = 18) -> QColor:
        return QColor(
            min(255, int(color.red() * strength) + lift),
            min(255, int(color.green() * strength) + lift),
            min(255, int(color.blue() * strength) + lift),
        )

    def show_assignments(self, all_assignments: list[dict]):
        """
        all_assignments: list of dicts with keys:
            name, gender_display, age, current_room, assigned_room, room_order, needs_move
        Sorted by room_order (Priority 1 first, Fallback last).
        """
        # Sort by assigned room priority, then by name within each room
        all_assignments.sort(key=lambda d: (d.get("room_order", 999), (d["name"] or "").lower()))

        self._table.setSortingEnabled(False)
        self._table.setRowCount(len(all_assignments))

        moves_needed = 0
        for row, info in enumerate(all_assignments):
            heart = " ♥" if info.get("has_lover") else ""
            name_item = QTableWidgetItem(f"{info['name']}{heart} ({info['gender_display']})")
            name_item.setData(Qt.UserRole, info.get("db_key"))
            icon = _make_tag_icon(info.get("tags", []))
            if not icon.isNull():
                name_item.setIcon(icon)
            name_item.setForeground(QColor("#82a9c8"))
            name_item.setToolTip(_tr("room_optimizer.locator.tooltip.jump_to_cat"))

            age_val = info.get("age")
            if isinstance(age_val, (int, float)):
                age_item = _SortByUserRoleItem(f"{age_val:.2f}" if isinstance(age_val, float) else str(age_val))
                age_item.setData(Qt.UserRole, float(age_val))
            else:
                age_item = _SortByUserRoleItem(str(age_val) if age_val is not None else "?")
                age_item.setData(Qt.UserRole, 0.0)
            age_item.setTextAlignment(Qt.AlignCenter)

            current_item = QTableWidgetItem(info["current_room"])

            assigned_item = _SortByUserRoleItem(info["assigned_room"])
            # Store room_order so sorting this column keeps room priority order
            assigned_item.setData(Qt.UserRole, info.get("room_order", 999))

            row_room_key = info.get("current_room_key") or _room_key_from_display(info.get("current_room"))
            row_bg = _room_tint(row_room_key, strength=0.18, lift=14)
            if row_room_key is None:
                row_bg = self._pair_tint(self._pair_color(info.get("room_order", row)), strength=0.18, lift=14)
            for it in (name_item, age_item, current_item):
                it.setBackground(QBrush(row_bg))

            move_room_key = info.get("assigned_room_key") or _room_key_from_display(info.get("assigned_room"))
            if move_room_key is not None:
                move_color = _room_color(move_room_key)
                move_bg = _room_tint(move_room_key, strength=0.24, lift=18)
                assigned_item.setBackground(QBrush(move_bg))
                assigned_item.setForeground(QBrush(move_color))
            else:
                move_color = self._pair_color(info.get("room_order", row))
                move_bg = self._pair_tint(move_color, strength=0.36, lift=22)
                assigned_item.setBackground(QBrush(move_bg))
                assigned_item.setForeground(QBrush(move_color))

            needs_move = info.get("needs_move", False)
            if needs_move:
                moves_needed += 1
                action_item = QTableWidgetItem(_tr("room_optimizer.locator.action.move"))
                action_item.setTextAlignment(Qt.AlignCenter)
                action_item.setForeground(QBrush(QColor(220, 171, 72)))
                action_item.setBackground(QBrush(row_bg))
            else:
                action_item = QTableWidgetItem(_tr("room_optimizer.locator.action.ok"))
                action_item.setTextAlignment(Qt.AlignCenter)
                action_item.setForeground(QBrush(QColor(147, 184, 111)))
                action_item.setBackground(QBrush(row_bg))

            self._table.setItem(row, self.COL_CAT, name_item)
            self._table.setItem(row, self.COL_AGE, age_item)
            self._table.setItem(row, self.COL_CURRENT, current_item)
            self._table.setItem(row, self.COL_MOVE_TO, assigned_item)
            self._table.setItem(row, self.COL_ACTION, action_item)

        self._table.setSortingEnabled(True)
        # Default sort: by Move To column (room priority order)
        self._table.sortByColumn(self.COL_MOVE_TO, Qt.AscendingOrder)

        total = len(all_assignments)
        stay = total - moves_needed
        self._summary.setText(
            _tr("room_optimizer.locator.summary.with_counts", total=total, moves=moves_needed, stay=stay)
        )

    def retranslate_ui(self):
        self._table.setHorizontalHeaderLabels([
            _tr("room_optimizer.locator.table.cat"),
            _tr("room_optimizer.locator.table.age"),
            _tr("room_optimizer.locator.table.currently_in"),
            _tr("room_optimizer.locator.table.move_to"),
            _tr("room_optimizer.locator.table.action"),
        ])
        if self._table.rowCount() == 0:
            self._summary.setText(_tr("room_optimizer.locator.summary.empty"))

    def _on_cat_clicked(self, row: int, col: int):
        if col != self.COL_CAT:
            return
        item = self._table.item(row, col)
        if item is None:
            return
        db_key = item.data(Qt.UserRole)
        if db_key is not None and self._navigate_to_cat_callback is not None:
            self._navigate_to_cat_callback(db_key)

    def clear(self):
        self._table.setRowCount(0)
        self._summary.setText(_tr("room_optimizer.locator.summary.empty"))
