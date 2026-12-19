"""Selected-cat detail panes for BreedPriorityView: trait tables, children list
and top-breeding-risk list, plus trait rating edits.

Mixin for :class:`breed_priority.BreedPriorityView`; relies on state
initialised in ``BreedPriorityView.__init__``.
"""

import html as _html

from PySide6.QtWidgets import QTableWidget, QTableWidgetItem, QListWidgetItem, QComboBox
from PySide6.QtCore import Qt
from PySide6.QtGui import QColor, QBrush

from save_parser import can_breed

from .stat_text_formatter import StatTextFormatter
from .scoring import TRAIT_RATING_VALUES, ability_base, is_basic_trait
from .theme import RATING_ITEM_COLORS, CLR_TEXT_SECONDARY, CLR_SURFACE_NEUTRAL
from .styles import text_color_style
from .tooltips import build_child_tooltip
from .delegates import _RatingCombo


class DetailPanelsMixin:
    """BreedPriorityView: selected-cat trait, children and risk panes."""

    def _on_trait_col_resized(self, logical_idx: int, _old: int, new_size: int):
        if new_size > 0:
            self._trait_col_widths[logical_idx] = new_size
            self._col_save_timer.start()

    # ── Cat selection ─────────────────────────────────────────────────────────

    def _on_cat_selected(self):
        row = self._score_table.currentRow()
        if row < 0:
            self._selected_cat = None
        else:
            name_item = self._score_table.item(row, 0)
            cat_name = name_item.text() if name_item else None
            alive = [c for c in self._cats if c.status == "In House"]
            self._selected_cat = next((c for c in alive if c.name == cat_name), None)
        # Update hate-row overlay: highlight rivals in both directions
        hate_ids = set()
        if self._selected_cat:
            # Cats that the selected cat hates
            hate_ids |= {id(c) for c in getattr(self._selected_cat, 'haters', [])}
            # Cats that hate the selected cat (reverse)
            hate_ids |= {id(c) for c in self._hated_by_map.get(id(self._selected_cat), [])}
        self._hate_overlay.set_hate_ids(hate_ids)
        self._refresh_trait_table_order()
        self._refresh_children_panel()
        self._refresh_risk_panel()

    def _refresh_trait_table_order(self):
        cat = self._selected_cat
        if cat is None:
            self._populate_trait_table(self._active_abilities_table, self._all_active_abilities)
            self._populate_trait_table(self._passive_abilities_table, self._all_passive_abilities)
            self._populate_trait_table(self._disorders_table, self._all_disorders)
            self._populate_trait_table(self._good_mutations_table, self._all_good_mutations)
            self._populate_trait_table(self._defects_table, self._all_defects)
            return

        cat_active = {ability_base(a) for a in cat.abilities if not is_basic_trait(a)}
        cat_passive = {ability_base(a) for a in cat.passive_abilities if not is_basic_trait(a)}
        cat_disorders = {ability_base(a) for a in getattr(cat, 'disorders', []) if not is_basic_trait(a)}
        cat_good_mut = set(cat.mutations)
        cat_defects = set(getattr(cat, 'defects', []))

        def _ordered(full_list: list, cat_set: set) -> list:
            return [t for t in full_list if t in cat_set] + [t for t in full_list if t not in cat_set]

        self._populate_trait_table(
            self._active_abilities_table, _ordered(self._all_active_abilities, cat_active),
            highlight=cat_active,
        )
        self._populate_trait_table(
            self._passive_abilities_table, _ordered(self._all_passive_abilities, cat_passive),
            highlight=cat_passive,
        )
        self._populate_trait_table(
            self._disorders_table, _ordered(self._all_disorders, cat_disorders),
            highlight=cat_disorders,
        )
        self._populate_trait_table(
            self._good_mutations_table, _ordered(self._all_good_mutations, cat_good_mut),
            highlight=cat_good_mut,
        )
        self._populate_trait_table(
            self._defects_table, _ordered(self._all_defects, cat_defects),
            highlight=cat_defects,
        )

    def _refresh_children_panel(self):
        """Populate the children list for the currently selected cat."""
        self._children_list.clear()
        cat = self._selected_cat
        if not cat:
            self._children_hdr_lbl.setText("Children")
            self._children_count_lbl.setText("")
            return
        _possessive = cat.name + ("'" if cat.name.endswith("s") else "'s")
        self._children_hdr_lbl.setText(f"{_possessive} children")
        all_children = sorted(getattr(cat, 'children', []), key=lambda c: c.name)
        filt = getattr(self, '_children_filter', 'all')
        if filt == "scope":
            scope_ids = {id(c) for c in self._get_scope_cats()}
            children = [c for c in all_children if id(c) in scope_ids]
        elif filt == "room":
            children = [c for c in all_children if c.room == cat.room]
        else:
            children = all_children
        total = len(all_children)
        shown = len(children)
        if total == 0:
            self._children_count_lbl.setText("")
        elif filt == "all":
            self._children_count_lbl.setText(f"({total})")
        else:
            self._children_count_lbl.setText(f"({shown}/{total})")
        for child in children:
            room = self._room_display.get(child.room, child.room or "?")
            item = QListWidgetItem(f"{child.name}  ({room})")
            item.setToolTip(self._build_child_tooltip(child))
            self._children_list.addItem(item)

    def _build_child_tooltip(self, cat) -> str:
        """Build a rich HTML tooltip with full cat info for the children panel."""
        return build_child_tooltip(cat, self._display_name)

    def _refresh_risk_panel(self):
        self._risk_list.clear()
        cat = self._selected_cat
        if not cat:
            self._risk_hdr_lbl.setText("Top breeding risks")
            self._risk_count_lbl.setText("")
            return

        _possessive = cat.name + ("'" if cat.name.endswith("s") else "'s")
        self._risk_hdr_lbl.setText(f"{_possessive} top breeding risks")

        scope_cats = self._get_scope_cats()
        risks = []
        for other in scope_cats:
            if other is cat:
                continue
            if not can_breed(cat, other)[0]:
                continue
            risks.append((other, self._scope_pair_risk(cat, other)))

        risks.sort(key=lambda x: x[1], reverse=True)
        top_risks = risks[:20]
        self._risk_count_lbl.setText(f"({len(top_risks)}/{len(risks)})" if risks else "")

        for other, risk_pct in top_risks:
            room = self._room_display.get(other.room, other.room or "?")
            item = QListWidgetItem(f"{other.name}  {risk_pct:.1f}%  ({room})")
            item.setToolTip(f"{cat.name} x {other.name}: {risk_pct:.1f}% risk")
            self._risk_list.addItem(item)

    def _populate_trait_table(self, table: QTableWidget, traits: list,
                              highlight: set | None = None):
        visible = [t for t in traits if not is_basic_trait(t)]
        self._populating = True
        table.setSortingEnabled(False)
        table.setRowCount(len(visible))
        # Traits the selected cat carries in a highlight set get a raised ground;
        # unrated and neutral rows keep the plain table ground.
        _HL_BG    = QColor(CLR_SURFACE_NEUTRAL)
        _UNSET_BG = QBrush()
        _RATED_BG = QBrush()

        for row, trait in enumerate(visible):
            raw_display = self._display_name(trait)
            # Normalise stat parts embedded in mutation display names
            # (e.g. "Body Mutation -1 INT, +2 STR" → "Body Mutation +2 STR, -1 INT")
            display = StatTextFormatter.emojify(raw_display)
            # Build inline summary from mutation tip or ability tip
            mut_tip = self._mutation_tips.get(trait, "")
            # Birth defects share a display name (e.g. "Ear Birth Defect") but different
            # mutation IDs have different gameplay effects.  The cached tip may come from
            # a different cat's defect variant, so when a cat is selected prefer that
            # cat's own defect_chip_items tip for the matching defect name.
            if mut_tip and trait in self._defect_names and self._selected_cat is not None:
                for _defect_text, _defect_tip in getattr(self._selected_cat, 'defect_chip_items', []):
                    if _defect_text == trait and _defect_tip:
                        mut_tip = _defect_tip
                        break
            abl_tip = self._ability_tip(trait) if not mut_tip else ""
            if mut_tip:
                summary = StatTextFormatter.mutation_summary(mut_tip)
            elif abl_tip:
                summary = StatTextFormatter.ability_summary(abl_tip)
            else:
                summary = ""
            # Avoid duplicating stats already present in the display name
            display_text = f"{display}  {summary}" if summary and summary not in display else display
            name_item = QTableWidgetItem(display_text)
            name_item.setData(Qt.UserRole, trait)
            name_item.setData(Qt.UserRole + 10, display)    # trait name only (emojified)
            name_item.setData(Qt.UserRole + 11, summary)    # stat summary only
            name_item.setFlags(Qt.ItemIsEnabled)
            current = self._ma_ratings.get(trait)
            if highlight and trait in highlight:
                name_item.setBackground(_HL_BG)
            elif current is None:
                name_item.setBackground(_UNSET_BG)
            tip = mut_tip or abl_tip
            if tip:
                esc_display = _html.escape(display)
                esc_tip = _html.escape(tip).replace("\n", "<br>")
                name_item.setToolTip(f"<b>{esc_display}</b><br><br>{esc_tip}")
            table.setItem(row, 0, name_item)

            combo = _RatingCombo()
            for ci, clr in enumerate(RATING_ITEM_COLORS):
                combo.model().item(ci).setForeground(QColor(clr))
            # Tooltip is on the name item (col 0) and shown via _FastTooltipFilter
            init_idx = {v: i for i, v in enumerate(TRAIT_RATING_VALUES)}.get(current, TRAIT_RATING_VALUES.index(None))
            combo.setCurrentIndex(init_idx)

            def _apply_combo_color(idx: int, cb: QComboBox, ni: QTableWidgetItem,
                                   is_highlighted: bool):
                clr = RATING_ITEM_COLORS[idx] if 0 <= idx < len(RATING_ITEM_COLORS) else CLR_TEXT_SECONDARY
                # Runtime value: the combo's text follows the chosen rating.
                cb.setStyleSheet(text_color_style("QComboBox", clr))
                if is_highlighted:
                    pass
                elif idx == 2:
                    ni.setBackground(_UNSET_BG)
                else:
                    ni.setBackground(_RATED_BG)

            is_hl = bool(highlight and trait in highlight)
            _apply_combo_color(init_idx, combo, name_item, is_hl)
            combo.currentIndexChanged.connect(
                lambda idx, t=trait, cb=combo, ni=name_item, hl=is_hl: [
                    self._on_rating_changed(t, idx),
                    _apply_combo_color(idx, cb, ni, hl),
                ]
            )
            table.setCellWidget(row, 1, combo)
            table.setRowHeight(row, 24)
        self._populating = False

    def _on_rating_changed(self, trait: str, combo_idx: int):
        if self._populating:
            return
        val = TRAIT_RATING_VALUES[combo_idx]
        if val is None:
            self._ma_ratings.pop(trait, None)
        else:
            self._ma_ratings[trait] = val
        self._save_ratings()
        self.recompute()
