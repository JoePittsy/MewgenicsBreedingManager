"""Trait catalog, trait table and trait selection for MutationDisorderPlannerView."""
import re
from collections import Counter
from typing import Optional

from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QSpinBox, QPushButton, QTableWidgetItem,
    QToolButton,
)
from PySide6.QtCore import Qt
from PySide6.QtGui import QColor

from mewgenics.utils.localization import _tr
from mewgenics.utils.abilities import (
    _mutation_display_name, _ability_tip, _trait_selector_summary,
    _trait_selector_label, _trait_display_kind, _trait_visible_detail,
    _planner_trait_name_palette, _planner_trait_weight,
)
from mewgenics.utils.cat_analysis import _cat_uid
from mewgenics.utils.planner_state import MUTATION_CLASS_MODES
from mewgenics.models.cat_table_model import _SortByUserRoleItem

from mewgenics.views.planner_traits import _planner_trait_name_colors


class _MutationPlannerTraitsMixin:
    """Trait catalog, trait browser table, and selected-trait list management."""

    def _trait_catalog_entry(self, category: str, key: str) -> Optional[dict]:
        category = str(category or "").strip()
        key = str(key or "").strip().lower()
        return next(
            (
                row for row in self._trait_catalog
                if row.get("category") == category and row.get("key") == key
            ),
            None,
        )

    def _decorate_selected_trait(self, trait: dict) -> dict:
        category = str(trait.get("category") or "").strip()
        key = str(trait.get("key") or "").strip().lower()
        row_data = self._trait_catalog_entry(category, key)
        try:
            weight = int(trait.get("weight", 5))
        except (TypeError, ValueError):
            weight = 5
        decorated = {
            "category": category,
            "key": key,
            "display": str(trait.get("display") or key).strip() or key,
            "weight": weight,
        }
        if row_data is not None:
            decorated.update({
                "display": row_data.get("display") or decorated["display"],
                "tip": str(row_data.get("tip") or trait.get("tip") or ""),
                "desc": str(row_data.get("desc") or trait.get("desc") or ""),
                "stats": str(row_data.get("stats") or trait.get("stats") or ""),
                "kind": str(row_data.get("kind") or trait.get("kind") or ""),
                "cats": int(row_data.get("cats", trait.get("cats", 0)) or 0),
            })
        else:
            decorated.update({
                "tip": str(trait.get("tip") or ""),
                "desc": str(trait.get("desc") or ""),
                "stats": str(trait.get("stats") or ""),
                "kind": str(trait.get("kind") or ""),
                "cats": int(trait.get("cats", 0) or 0),
            })
        return decorated

    def _refresh_selected_traits_metadata(self, *, active_only: bool = False):
        target_modes = [self._selected_mode] if active_only else list(MUTATION_CLASS_MODES)
        for mode in target_modes:
            profile = self._mode_profiles.get(mode)
            if not isinstance(profile, dict):
                continue
            profile["traits"] = [self._decorate_selected_trait(trait) for trait in profile.get("traits", []) if isinstance(trait, dict)]
        self._sync_selected_traits_reference()

    def _build_trait_catalog(self):
        """Collect every visible trait across the current cats with counts and details."""
        catalog: dict[tuple[str, str], dict] = {}
        category_order = {
            "mutation": 0,
            "defect": 1,
            "passive": 2,
            "disorder": 3,
            "ability": 4,
        }

        for cat in self._alive_cats:
            def _add_trait(category: str, raw_key: str, display: str, tip: str):
                key = str(raw_key or "").strip().lower()
                if not key:
                    return
                entry = catalog.setdefault((category, key), {
                    "category": category,
                    "key": key,
                    "display": display,
                    "tip": tip,
                    "cats": set(),
                    "order": category_order.get(category, 99),
                })
                if not entry.get("display"):
                    entry["display"] = display
                if tip and not entry.get("tip"):
                    entry["tip"] = tip
                entry["cats"].add(_cat_uid(cat) or str(id(cat)))

            mutation_chip_items = list(getattr(cat, "mutation_chip_items", []) or [])
            for text, tip in mutation_chip_items:
                display = _mutation_display_name(text)
                mid_match = re.search(r'\(ID\s+(-?\d+)\)', tip)
                key = f"{text}|{mid_match.group(1)}" if mid_match else text
                _add_trait("mutation", key, display, tip)
            if not mutation_chip_items:
                for text in (cat.mutations or []):
                    display = _mutation_display_name(text)
                    _add_trait("mutation", text, display, _ability_tip(text))

            defect_chip_items = list(getattr(cat, "defect_chip_items", []) or [])
            for text, tip in defect_chip_items:
                display = _mutation_display_name(text)
                mid_match = re.search(r'\(ID\s+(-?\d+)\)', tip)
                key = f"{text}|{mid_match.group(1)}" if mid_match else text
                _add_trait("defect", key, display, tip)
            if not defect_chip_items:
                for text in (cat.defects or []):
                    display = _mutation_display_name(text)
                    _add_trait("defect", text, display, _ability_tip(text))

            for p in (cat.passive_abilities or []):
                display = _mutation_display_name(p)
                _add_trait("passive", p, display, _ability_tip(p))

            for d in (cat.disorders or []):
                display = _mutation_display_name(d)
                _add_trait("disorder", d, display, _ability_tip(d))

            for a in (cat.abilities or []):
                display = _mutation_display_name(a)
                _add_trait("ability", a, display, _ability_tip(a))

        rows: list[dict] = []
        for entry in catalog.values():
            tip = str(entry.get("tip") or "")
            detail = _trait_visible_detail(tip)
            rows.append({
                "category": entry["category"],
                "key": entry["key"],
                "display": entry["display"],
                "tip": tip,
                "cats": len(entry["cats"]),
                "stats": _trait_selector_summary(tip),
                "desc": detail,
                "kind": _trait_display_kind(entry["category"]),
                "order": entry["order"],
            })

        # Disambiguate mutation/defect variants that share the same display name
        display_counts: Counter = Counter(
            (row["category"], row["display"])
            for row in rows
            if row["category"] in ("mutation", "defect")
        )
        for row in rows:
            if row["category"] in ("mutation", "defect"):
                if display_counts.get((row["category"], row["display"]), 0) > 1 and row["stats"]:
                    row["display"] = f"{row['display']} ({row['stats']})"

        self._trait_catalog = sorted(rows, key=lambda row: (row["order"], row["display"].lower()))

    def _populate_trait_table(self, search: str = "", restore_data=None):
        if not hasattr(self, "_trait_table"):
            return

        needle = search.strip().lower()
        selected_row = -1
        self._trait_table.blockSignals(True)
        self._trait_table.setSortingEnabled(False)
        self._trait_table.setRowCount(0)

        for row_data in self._trait_catalog:
            display_text = _trait_selector_label(row_data["category"], row_data["display"], row_data["tip"])
            if needle:
                hay = " ".join([
                    row_data["display"],
                    row_data["kind"],
                    str(row_data["cats"]),
                    row_data["desc"],
                    row_data["tip"],
                    display_text,
                ]).lower()
                if needle not in hay:
                    continue

            row = self._trait_table.rowCount()
            self._trait_table.insertRow(row)

            weight = _planner_trait_weight(
                self._selected_traits,
                category=row_data["category"],
                key=row_data["key"],
                display=row_data["display"],
            )
            fg, bg = _planner_trait_name_colors(weight)

            sel_item = _SortByUserRoleItem("\u2713" if weight != 0 else "")
            sel_item.setData(Qt.UserRole, abs(weight) if weight != 0 else 0)
            sel_item.setTextAlignment(Qt.AlignCenter)
            if weight != 0:
                sel_item.setForeground(fg)
            self._trait_table.setItem(row, 0, sel_item)

            display_item = QTableWidgetItem(row_data["display"])
            display_item.setData(Qt.UserRole, (row_data["category"], row_data["key"]))
            display_item.setToolTip(row_data["desc"] or row_data["display"])
            display_item.setForeground(fg)
            if bg is not None:
                display_item.setBackground(bg)
                font = display_item.font()
                font.setBold(True)
                display_item.setFont(font)
            self._trait_table.setItem(row, 1, display_item)

            kind_item = _SortByUserRoleItem(row_data["kind"])
            kind_item.setData(Qt.UserRole, row_data["order"])
            kind_item.setTextAlignment(Qt.AlignCenter)
            self._trait_table.setItem(row, 2, kind_item)

            cats_item = _SortByUserRoleItem(str(row_data["cats"]))
            cats_item.setData(Qt.UserRole, row_data["cats"])
            cats_item.setTextAlignment(Qt.AlignCenter)
            self._trait_table.setItem(row, 3, cats_item)

            desc_text = row_data["desc"] or ""
            desc_item = QTableWidgetItem(desc_text)
            if desc_text:
                desc_item.setToolTip(desc_text)
            self._trait_table.setItem(row, 4, desc_item)

            if restore_data is not None and (row_data["category"], row_data["key"]) == restore_data:
                selected_row = row

        self._trait_table.setSortingEnabled(True)
        self._trait_table.blockSignals(False)
        if selected_row >= 0:
            self._trait_table.selectRow(selected_row)

    def _refresh_trait_table_name_styles(self):
        if not hasattr(self, "_trait_table"):
            return
        for row in range(self._trait_table.rowCount()):
            item = self._trait_table.item(row, 1)
            if item is None:
                continue
            data = item.data(Qt.UserRole)
            category = key = ""
            if isinstance(data, tuple) and len(data) == 2:
                category, key = data
            weight = _planner_trait_weight(
                self._selected_traits,
                category=category,
                key=key,
                display=item.text(),
            )
            fg, bg = _planner_trait_name_colors(weight)
            item.setForeground(fg)
            if bg is not None:
                item.setBackground(bg)
            else:
                item.setBackground(QColor(0, 0, 0, 0))
            font = item.font()
            font.setBold(weight != 0)
            item.setFont(font)
            sel_item = self._trait_table.item(row, 0)
            if sel_item is not None:
                sel_item.setText("\u2713" if weight != 0 else "")
                sel_item.setData(Qt.UserRole, abs(weight) if weight != 0 else 0)
                if weight != 0:
                    sel_item.setForeground(fg)
                else:
                    sel_item.setForeground(QColor(0, 0, 0, 0))

    def _populate_trait_combo(self):
        prev = self._trait_combo.currentData()
        self._build_trait_catalog()
        self._refresh_selected_traits_metadata()
        self._trait_items_master = [
            (
                _trait_selector_label(row["category"], row["display"], row["tip"]),
                (row["category"], row["key"]),
                row["tip"],
            )
            for row in self._trait_catalog
        ]
        self._apply_trait_filter(self._trait_search.text(), prev)

    def _on_trait_search_changed(self, text: str):
        prev = self._trait_combo.currentData()
        self._apply_trait_filter(text, prev)
        self._save_session_state()

    def _apply_trait_filter(self, search: str, restore_data=None):
        self._trait_combo.blockSignals(True)
        self._trait_combo.clear()
        self._trait_combo.addItem(_tr("mutation_planner.none_trait"), None)

        needle = search.strip().lower()
        last_category = None
        for display_text, user_data, tooltip_text in self._trait_items_master:
            if needle:
                hay = " ".join([display_text, tooltip_text or "", " ".join(map(str, user_data or ())) ]).lower()
                if needle not in hay:
                    continue
            # Insert category separator when category changes
            category = user_data[0] if isinstance(user_data, tuple) else None
            if category != last_category:
                if last_category is not None:
                    self._trait_combo.insertSeparator(self._trait_combo.count())
                last_category = category
            self._trait_combo.addItem(display_text, user_data)
            if tooltip_text:
                tooltip = str(tooltip_text).strip()
                if re.fullmatch(r"[A-Z0-9_]+(?:_DESC)?", tooltip):
                    tooltip = display_text
                if not tooltip:
                    tooltip = display_text
                self._trait_combo.setItemData(self._trait_combo.count() - 1, tooltip, Qt.ToolTipRole)

        # Restore previous selection if still present
        if restore_data is not None:
            for i in range(self._trait_combo.count()):
                if self._trait_combo.itemData(i) == restore_data:
                    self._trait_combo.setCurrentIndex(i)
                    break
        self._trait_combo.blockSignals(False)

        if hasattr(self, "_trait_table"):
            self._populate_trait_table(search, restore_data)

    def _activate_trait_filter(self, trait_data: tuple[str, str] | None, *, source: str = "combo"):
        if self._restoring_session_state:
            return
        self._active_trait_data = trait_data if isinstance(trait_data, tuple) else None
        self._browse_trait_datas = [self._active_trait_data] if self._active_trait_data is not None else []

        # Keep the combo, trait table, and cat list aligned without recursive signal churn.
        if source != "combo":
            self._trait_combo.blockSignals(True)
            if self._active_trait_data is None:
                self._trait_combo.setCurrentIndex(0)
            else:
                for i in range(self._trait_combo.count()):
                    if self._trait_combo.itemData(i) == self._active_trait_data:
                        self._trait_combo.setCurrentIndex(i)
                        break
            self._trait_combo.blockSignals(False)

        if source != "trait_table" and hasattr(self, "_trait_table"):
            self._trait_table.blockSignals(True)
            if self._active_trait_data is None:
                self._trait_table.clearSelection()
            else:
                for row in range(self._trait_table.rowCount()):
                    item = self._trait_table.item(row, 1)
                    if item is not None and item.data(Qt.UserRole) == self._active_trait_data:
                        self._trait_table.selectRow(row)
                        break
            self._trait_table.blockSignals(False)

        self._cat_table.blockSignals(True)
        self._cat_table.clearSelection()
        self._cat_table.blockSignals(False)
        self._selected_pair.clear()
        self._pair_label.setText(_tr("mutation_planner.pair_hint"))
        self._pair_label.setStyleSheet("color:#756d61; font-size:11px;")
        self._update_trait_detail_panel(self._active_trait_data)
        self._clear_outcome_panel()
        self._refresh_table()

    def _update_trait_detail_panel(self, trait_data: tuple[str, str] | None):
        if not hasattr(self, "_trait_detail_meta"):
            return
        if trait_data is None:
            self._trait_detail_title.setText(_tr("mutation_planner.target_trait"))
            self._trait_detail_meta.setText(_tr("mutation_planner.no_traits_selected"))
            self._trait_detail_desc.setText(_tr("mutation_planner.no_traits_selected"))
            self._trait_info_label.setText("")
            self._trait_info_label.setStyleSheet("color:#756d61; font-size:11px;")
            return

        category, key = trait_data
        row_data = next((row for row in self._trait_catalog if row["category"] == category and row["key"] == key), None)
        if row_data is None:
            self._trait_detail_title.setText(_tr("mutation_planner.target_trait"))
            self._trait_detail_meta.setText("")
            self._trait_detail_desc.setText("")
            self._trait_info_label.setText("")
            return

        title = _trait_selector_label(row_data["category"], row_data["display"], row_data["tip"])
        self._trait_detail_title.setText(title)
        meta_bits = [row_data["kind"], _tr("mutation_planner.trait_info.carriers_found", count=row_data["cats"])]
        if row_data["stats"]:
            meta_bits.append(row_data["stats"])
        self._trait_detail_meta.setText("  ".join(meta_bits))
        desc = row_data["desc"] or _tr("mutation_planner.no_description", default="No description available")
        self._trait_detail_desc.setText(desc)
        self._trait_info_label.setText(_tr("mutation_planner.trait_info.carriers_found", count=row_data["cats"]))
        self._trait_info_label.setStyleSheet("color:#93b86f; font-size:11px;")

    def _on_target_trait_changed(self):
        data = self._trait_combo.currentData()
        if data is None:
            self._activate_trait_filter(None, source="combo")
            if len(self._selected_pair) == 2:
                self._update_outcome_panel(self._selected_pair[0], self._selected_pair[1])
            else:
                self._clear_outcome_panel()
            self._save_session_state()
            return
        self._cat_table.clearSelection()
        self._activate_trait_filter(data, source="combo")
        self._save_session_state()

    def _on_trait_table_selection_changed(self):
        if self._restoring_session_state or self._syncing_trait_selection or not hasattr(self, "_trait_table"):
            return
        trait_datas = self._selected_trait_datas_from_table()
        self._browse_trait_datas = list(trait_datas)
        self._active_trait_data = trait_datas[-1] if trait_datas else None
        self._update_trait_detail_panel(self._active_trait_data)
        self._selected_pair.clear()
        self._pair_label.setText(_tr("mutation_planner.pair_hint"))
        self._pair_label.setStyleSheet("color:#756d61; font-size:11px;")
        self._clear_outcome_panel()
        self._refresh_table()
        self._save_session_state()

    def _selected_trait_datas_from_table(self) -> list[tuple[str, str]]:
        if not hasattr(self, "_trait_table"):
            return []
        datas: list[tuple[str, str]] = []
        seen: set[tuple[str, str]] = set()
        rows = sorted(set(idx.row() for idx in self._trait_table.selectionModel().selectedRows()))
        for row in rows:
            item = self._trait_table.item(row, 1)
            if item is None:
                continue
            data = item.data(Qt.UserRole)
            if isinstance(data, tuple) and len(data) == 2 and data not in seen:
                seen.add(data)
                datas.append((str(data[0]), str(data[1])))
        return datas

    def _sync_trait_table_selection(self, trait_datas: list[tuple[str, str]]):
        if not hasattr(self, "_trait_table"):
            return
        table = self._trait_table
        sel_model = table.selectionModel()
        if sel_model is None:
            return
        wanted = {tuple(d) for d in trait_datas}
        table.blockSignals(True)
        sel_model.blockSignals(True)
        try:
            table.clearSelection()
            if not wanted:
                return
            for row in range(table.rowCount()):
                item = table.item(row, 1)
                if item is None:
                    continue
                data = item.data(Qt.UserRole)
                if isinstance(data, tuple) and tuple(data) in wanted:
                    table.selectRow(row)
        finally:
            sel_model.blockSignals(False)
            table.blockSignals(False)

    def _set_selected_traits_from_datas(
        self,
        trait_datas: list[tuple[str, str]],
        *,
        sync_table: bool,
        clear_combo: bool,
    ):
        trait_lookup = {(row["category"], row["key"]): row for row in self._trait_catalog}
        existing_weights = {
            (trait["category"], trait["key"]): int(trait.get("weight", 5))
            for trait in self._selected_traits
        }
        new_traits: list[dict] = []
        for category, key in trait_datas:
            row_data = trait_lookup.get((category, key))
            if row_data is None:
                continue
            new_traits.append({
                "category": category,
                "key": key,
                "display": row_data["display"],
                "weight": existing_weights.get((category, key), 5),
            })

        self._set_active_mode_traits(new_traits)
        self._selected_pair.clear()
        self._pair_label.setText(_tr("mutation_planner.pair_hint"))
        self._pair_label.setStyleSheet("color:#756d61; font-size:11px;")
        self._active_trait_data = trait_datas[-1] if trait_datas else None
        self._cat_table.blockSignals(True)
        self._cat_table.clearSelection()
        self._cat_table.blockSignals(False)

        if clear_combo and hasattr(self, "_trait_combo"):
            self._trait_combo.blockSignals(True)
            self._trait_combo.setCurrentIndex(0)
            self._trait_combo.blockSignals(False)

        self._rebuild_traits_list()
        self._refresh_trait_table_name_styles()
        self._clear_outcome_panel()
        self._refresh_table()
        self._save_session_state()
        self._notify_traits_changed()

    def _on_add_trait(self):
        """Add the currently selected left-table traits with weight 5, overriding if already present."""
        self._add_traits_with_weight(5)

    def _on_add_undesired_trait(self):
        """Add the currently selected left-table traits with weight -5, overriding if already present."""
        self._add_traits_with_weight(-5)

    def _add_traits_with_weight(self, weight: int):
        trait_datas = self._selected_trait_datas_from_table()
        if not trait_datas:
            return
        incoming = set(trait_datas)
        trait_lookup = {(row["category"], row["key"]): row for row in self._trait_catalog}
        # Override weight for existing traits
        for trait in self._selected_traits:
            if (trait["category"], trait["key"]) in incoming:
                trait["weight"] = weight
                incoming.discard((trait["category"], trait["key"]))
        # Add new traits
        for category, key in incoming:
            row_data = trait_lookup.get((category, key))
            if row_data is None:
                continue
            self._selected_traits.append({
                "category": category,
                "key": key,
                "display": row_data["display"],
                "weight": weight,
            })
        self._set_active_mode_traits(list(self._selected_traits))
        self._rebuild_traits_list()
        self._refresh_trait_table_name_styles()
        self._refresh_table()
        self._save_session_state()
        self._notify_traits_changed()

    def _on_clear_all_traits(self):
        self._selected_traits.clear()
        self._browse_trait_datas = []
        if hasattr(self, "_trait_table"):
            self._trait_table.blockSignals(True)
            self._trait_table.clearSelection()
            self._trait_table.blockSignals(False)
        self._cat_table.blockSignals(True)
        self._cat_table.clearSelection()
        self._cat_table.blockSignals(False)
        if hasattr(self, "_trait_combo"):
            self._trait_combo.blockSignals(True)
            self._trait_combo.setCurrentIndex(0)
            self._trait_combo.blockSignals(False)
        self._active_trait_data = None
        self._selected_pair.clear()
        self._pair_label.setText(_tr("mutation_planner.pair_hint"))
        self._pair_label.setStyleSheet("color:#756d61; font-size:11px;")
        self._rebuild_traits_list()
        self._refresh_trait_table_name_styles()
        self._clear_outcome_panel()
        self._refresh_table()
        self._save_session_state()
        self._notify_traits_changed()

    def _on_deselect_traits(self):
        if hasattr(self, "_trait_table"):
            self._trait_table.blockSignals(True)
            self._trait_table.clearSelection()
            self._trait_table.blockSignals(False)
        if hasattr(self, "_trait_combo"):
            self._trait_combo.blockSignals(True)
            self._trait_combo.setCurrentIndex(0)
            self._trait_combo.blockSignals(False)
        self._browse_trait_datas = []
        self._active_trait_data = None
        self._selected_pair.clear()
        self._pair_label.setText(_tr("mutation_planner.pair_hint"))
        self._pair_label.setStyleSheet("color:#756d61; font-size:11px;")
        self._update_trait_detail_panel(None)
        self._clear_outcome_panel()
        self._refresh_trait_table_name_styles()
        self._refresh_table()
        self._save_session_state()

    def _on_remove_selected_trait(self):
        """Remove traits currently highlighted in the left trait table from the selected list."""
        trait_datas = self._selected_trait_datas_from_table()
        if not trait_datas:
            return
        remove_set = set(trait_datas)
        remaining = [
            (t["category"], t["key"])
            for t in self._selected_traits
            if (t["category"], t["key"]) not in remove_set
        ]
        self._selected_traits.clear()
        if remaining:
            self._set_selected_traits_from_datas(remaining, sync_table=False, clear_combo=True)
        else:
            self._set_active_mode_traits([])
            self._rebuild_traits_list()
            self._refresh_trait_table_name_styles()
            self._refresh_table()
            self._save_session_state()
            self._notify_traits_changed()
            self._notify_traits_changed()

    def _on_remove_trait(self, index: int):
        if 0 <= index < len(self._selected_traits):
            self._selected_traits.pop(index)
            self._set_selected_traits_from_datas(
                [(trait["category"], trait["key"]) for trait in self._selected_traits],
                sync_table=False,
                clear_combo=True,
            )

    def _on_trait_weight_changed(self, index: int, value: int):
        if 0 <= index < len(self._selected_traits):
            self._selected_traits[index]["weight"] = value
            self._rebuild_traits_list()
            self._refresh_trait_table_name_styles()
            self._save_session_state()
            self._notify_traits_changed()

    def _rebuild_traits_list(self):
        """Rebuild the selected traits list UI."""
        layout = self._traits_list_layout
        # Clear all widgets except the stretch at the end
        while layout.count() > 1:
            child = layout.takeAt(0)
            if child.widget():
                child.widget().deleteLater()

        self._traits_empty_label.setVisible(len(self._selected_traits) == 0)

        for i, trait in enumerate(self._selected_traits):
            row = QWidget()
            row.setStyleSheet("QWidget { background:#1c1914; border-radius:3px; }")
            row_layout = QVBoxLayout(row)
            row_layout.setContentsMargins(6, 4, 4, 4)
            row_layout.setSpacing(3)

            top = QWidget()
            top.setStyleSheet("background:transparent;")
            top_layout = QHBoxLayout(top)
            top_layout.setContentsMargins(0, 0, 0, 0)
            top_layout.setSpacing(6)

            lbl = QToolButton()
            lbl.setText(str(trait.get("display") or trait.get("key") or "?"))
            lbl.setToolButtonStyle(Qt.ToolButtonTextOnly)
            lbl.setAutoRaise(True)
            lbl.setCursor(Qt.PointingHandCursor)
            fg_hex, bg_hex, border_hex = _planner_trait_name_palette(trait.get("weight", 0))
            if bg_hex:
                lbl.setStyleSheet(
                    "QToolButton {"
                    f" color:{fg_hex}; background:{bg_hex}; border:1px solid {border_hex};"
                    " border-radius:3px; padding:2px 4px; font-size:10px; text-align:left; }"
                )
            else:
                lbl.setStyleSheet("QToolButton { color:#cfc6b4; font-size:10px; border:none; background:transparent; text-align:left; }")
            lbl.clicked.connect(lambda _checked=False, t=trait: self._activate_trait_filter((t["category"], t["key"]), source="selected_trait"))
            top_layout.addWidget(lbl, 1)

            wt_label = QLabel(_tr("mutation_planner.weight_short"))
            wt_label.setStyleSheet("color:#a0968a; font-size:10px;")
            top_layout.addWidget(wt_label)

            spin = QSpinBox()
            spin.setRange(-10, 10)
            spin.setValue(trait["weight"])
            spin.setFixedWidth(45)

            def _spin_style(v):
                if v < 0:
                    return ("QSpinBox { background:#100e0b; color:#d9695d; border:1px solid #2c2821;"
                            " border-radius:3px; padding:1px; font-size:10px; }")
                return ("QSpinBox { background:#100e0b; color:#cfc6b4; border:1px solid #2c2821;"
                        " border-radius:3px; padding:1px; font-size:10px; }")

            spin.setStyleSheet(_spin_style(trait["weight"]))
            idx = i  # capture for lambda
            spin.valueChanged.connect(lambda v, ii=idx, s=spin: (
                self._on_trait_weight_changed(ii, v),
                s.setStyleSheet(
                    "QSpinBox { background:#100e0b; color:#d9695d; border:1px solid #2c2821;"
                    " border-radius:3px; padding:1px; font-size:10px; }" if v < 0
                    else "QSpinBox { background:#100e0b; color:#cfc6b4; border:1px solid #2c2821;"
                    " border-radius:3px; padding:1px; font-size:10px; }"
                )
            ))
            top_layout.addWidget(spin)

            remove_btn = QPushButton(_tr("mutation_planner.remove_trait"))
            remove_btn.setFixedSize(20, 20)
            remove_btn.setStyleSheet(
                "QPushButton { background:#24201a; color:#d9695d; border:none; "
                "border-radius:3px; font-size:10px; font-weight:bold; }"
                "QPushButton:hover { background:#2c2821; }"
            )
            remove_btn.clicked.connect(lambda _, ii=idx: self._on_remove_trait(ii))
            top_layout.addWidget(remove_btn)
            row_layout.addWidget(top)

            meta_parts: list[str] = []
            kind = str(trait.get("kind") or "").strip()
            if kind:
                meta_parts.append(kind)
            carriers = int(trait.get("cats", 0) or 0)
            if carriers > 0:
                meta_parts.append(f"{carriers} carriers")
            stats = str(trait.get("stats") or "").strip()
            if stats:
                meta_parts.append(stats)
            if meta_parts:
                meta_label = QLabel("  |  ".join(meta_parts))
                meta_label.setWordWrap(True)
                meta_label.setStyleSheet("color:#82a9c8; font-size:10px;")
                row_layout.addWidget(meta_label)

            desc = str(trait.get("desc") or "").strip()
            if desc:
                desc_label = QLabel(desc)
                desc_label.setWordWrap(True)
                desc_label.setStyleSheet("color:#82a9c8; font-size:10px;")
                row_layout.addWidget(desc_label)

            layout.insertWidget(layout.count() - 1, row)  # insert before stretch
