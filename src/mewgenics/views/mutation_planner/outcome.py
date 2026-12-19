"""Selected-pair outcome panel for MutationDisorderPlannerView."""

from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QFrame, QTableWidget, QTableWidgetItem,
    QAbstractItemView, QHeaderView,
)
from PySide6.QtCore import Qt

from save_parser import (
    Cat, STAT_NAMES, kinship_coi, _stimulation_inheritance_weight,
    _inheritance_candidates, _malady_breakdown,
)

from mewgenics.utils.localization import _tr
from mewgenics.utils.abilities import _mutation_display_name


class _MutationPlannerOutcomeMixin:
    """Cat selection handling and the two-cat breeding outcome panel."""

    def _on_stim_changed(self):
        if len(self._selected_pair) == 2:
            self._update_outcome_panel(self._selected_pair[0], self._selected_pair[1])
        elif self._active_trait_data is not None:
            self._update_trait_detail_panel(self._active_trait_data)
        self._save_session_state()

    def _on_selection_changed(self):
        rows = sorted(set(idx.row() for idx in self._cat_table.selectionModel().selectedRows()))
        cats_by_id = {id(c): c for c in self._cats}
        selected: list[Cat] = []
        for r in rows:
            item = self._cat_table.item(r, 0)
            if item is None:
                continue
            cat_id = item.data(Qt.UserRole)
            cat = cats_by_id.get(cat_id)
            if cat is not None:
                selected.append(cat)

        if len(selected) == 2:
            self._selected_pair = selected
            self._pair_label.setText(f"Pair: {selected[0].name} \u00d7 {selected[1].name}")
            self._pair_label.setStyleSheet("color:#93b86f; font-size:11px; font-weight:bold;")
            self._update_outcome_panel(selected[0], selected[1])
            self._session_state["last_mode"] = "pair"
            self._save_session_state()
        elif len(selected) == 1:
            self._selected_pair = selected
            self._pair_label.setText(_tr("mutation_planner.selected_one", name=selected[0].name))
            self._pair_label.setStyleSheet("color:#dcab48; font-size:11px;")
            self._clear_outcome_panel()
            self._save_session_state()
        else:
            self._selected_pair.clear()
            self._pair_label.setText(_tr("mutation_planner.pair_hint"))
            self._pair_label.setStyleSheet("color:#756d61; font-size:11px;")
            self._clear_outcome_panel()
            self._save_session_state()

    def _clear_outcome_panel(self):
        layout = self._outcome_layout
        while layout.count():
            child = layout.takeAt(0)
            if child.widget():
                child.widget().deleteLater()
        self._outcome_placeholder = QLabel(_tr("mutation_planner.outcome.placeholder_pair"))
        self._outcome_placeholder.setStyleSheet("color:#4b4539; font-size:12px;")
        self._outcome_placeholder.setWordWrap(True)
        layout.addWidget(self._outcome_placeholder)
        layout.addStretch()

    def _sec_label(self, text: str) -> QLabel:
        lbl = QLabel(text)
        lbl.setStyleSheet("color:#82a9c8; font-size:13px; font-weight:bold; padding:4px 0 2px 0;")
        return lbl

    def _info_label(self, text: str) -> QLabel:
        lbl = QLabel(text)
        lbl.setStyleSheet("color:#cfc6b4; font-size:11px;")
        lbl.setWordWrap(True)
        return lbl

    def _update_outcome_panel(self, cat_a: Cat, cat_b: Cat):
        layout = self._outcome_layout
        while layout.count():
            child = layout.takeAt(0)
            if child.widget():
                child.widget().deleteLater()

        stim = self._stim_spin.value()
        favor_weight = _stimulation_inheritance_weight(stim)

        # ── Header ──
        layout.addWidget(self._sec_label(
            f"{cat_a.name} \u00d7 {cat_b.name}"
        ))

        # ── Top summary strip: stats table + pair context ──
        stat_table = QTableWidget(7, 4)
        stat_table.setHorizontalHeaderLabels([
            _tr("mutation_planner.pair.table.stat"),
            cat_a.name,
            cat_b.name,
            _tr("mutation_planner.pair.table.offspring_likely"),
        ])
        stat_table.verticalHeader().setVisible(False)
        stat_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        stat_table.setSelectionMode(QAbstractItemView.NoSelection)
        stat_table.setMaximumHeight(30 + 7 * 26)
        stat_table.setStyleSheet(
            "QTableWidget { background:#16140f; color:#efe8d9; border:1px solid #2c2821; font-size:11px; }"
        )
        shh = stat_table.horizontalHeader()
        shh.setSectionResizeMode(0, QHeaderView.Interactive)
        shh.setSectionResizeMode(1, QHeaderView.Interactive)
        shh.setSectionResizeMode(2, QHeaderView.Interactive)
        shh.setSectionResizeMode(3, QHeaderView.Stretch)
        stat_table.setColumnWidth(0, 40)
        stat_table.setColumnWidth(1, 60)
        stat_table.setColumnWidth(2, 60)

        for row, stat_name in enumerate(STAT_NAMES):
            a_val = cat_a.base_stats.get(stat_name, 0)
            b_val = cat_b.base_stats.get(stat_name, 0)
            if a_val == b_val:
                likely = f"{a_val} (same)"
            elif a_val > b_val:
                likely = f"{a_val} ({favor_weight*100:.0f}%) or {b_val} ({(1-favor_weight)*100:.0f}%)"
            else:
                likely = f"{b_val} ({favor_weight*100:.0f}%) or {a_val} ({(1-favor_weight)*100:.0f}%)"

            stat_table.setItem(row, 0, QTableWidgetItem(stat_name))
            a_item = QTableWidgetItem(str(a_val))
            a_item.setTextAlignment(Qt.AlignCenter)
            stat_table.setItem(row, 1, a_item)
            b_item = QTableWidgetItem(str(b_val))
            b_item.setTextAlignment(Qt.AlignCenter)
            stat_table.setItem(row, 2, b_item)
            stat_table.setItem(row, 3, QTableWidgetItem(likely))

        stat_table.setToolTip(
            _tr("mutation_planner.pair.stat_summary", favor=f"{favor_weight*100:.1f}", stim=stim)
        )

        pair_context = QFrame()
        pair_context.setStyleSheet("QFrame { background:#100e0b; border:1px solid #2c2821; border-radius:4px; }")
        pair_context_layout = QVBoxLayout(pair_context)
        pair_context_layout.setContentsMargins(10, 8, 10, 8)
        pair_context_layout.setSpacing(4)

        pair_context_layout.addWidget(self._sec_label(_tr("mutation_planner.pair.partners", default="Partners")))
        pair_context_layout.addWidget(self._info_label(
            f"Partner A: {cat_a.name} ({cat_a.gender_display})\n"
            f"Partner B: {cat_b.name} ({cat_b.gender_display})"
        ))
        pair_context_layout.addWidget(self._sec_label(
            _tr("mutation_planner.pair.offspring_side", default="Likely offspring")
        ))
        pair_context_layout.addWidget(self._info_label(
            _tr("mutation_planner.pair.stat_summary", favor=f"{favor_weight*100:.1f}", stim=stim)
        ))

        top_strip = QWidget()
        top_strip_layout = QHBoxLayout(top_strip)
        top_strip_layout.setContentsMargins(0, 0, 0, 0)
        top_strip_layout.setSpacing(10)
        top_strip_layout.addWidget(stat_table, 2)
        top_strip_layout.addWidget(pair_context, 1)
        layout.addWidget(top_strip)

        # ── Disorder Inheritance ──
        layout.addWidget(self._sec_label(_tr("mutation_planner.pair.disorder_inheritance")))
        layout.addWidget(self._info_label(
            _tr("mutation_planner.pair.disorder_summary")
        ))

        a_disorders = cat_a.disorders or []
        b_disorders = cat_b.disorders or []

        disorder_rows: list[str] = []
        seen = set()
        for disorder in a_disorders:
            name = _mutation_display_name(disorder)
            key = disorder.lower()
            if key not in seen:
                seen.add(key)
                # Check if other parent also has it
                b_has = any(other.lower() == key for other in b_disorders)
                if b_has:
                    pct = 1.0 - (0.85 * 0.85)  # both parents: ~27.75%
                    disorder_rows.append(f"  {name}: {pct*100:.1f}% (both parents)")
                else:
                    disorder_rows.append(f"  {name}: 15% (from {cat_a.name})")
        for disorder in b_disorders:
            key = disorder.lower()
            if key not in seen:
                seen.add(key)
                name = _mutation_display_name(disorder)
                disorder_rows.append(f"  {name}: 15% (from {cat_b.name})")

        if disorder_rows:
            layout.addWidget(self._info_label("\n".join(disorder_rows)))
        else:
            layout.addWidget(self._info_label(_tr("mutation_planner.pair.no_disorders")))

        # Birth defect risk breakdown
        coi = kinship_coi(cat_a, cat_b)
        disorder_ch, part_defect_ch, combined_ch = _malady_breakdown(coi)
        inbred_note = ""
        if cat_a.inbredness is None and cat_b.inbredness is None:
            inbred_note = _tr("mutation_planner.pair.inbred_note_unknown")
        layout.addWidget(self._info_label(
            _tr(
                "mutation_planner.pair.risk_breakdown",
                disorder=f"{disorder_ch*100:.1f}",
                part=f"{part_defect_ch*100:.1f}",
                combined=f"{combined_ch*100:.1f}",
                note=inbred_note,
            )
        ))

        note_lbl = QLabel(_tr("mutation_planner.pair.note"))
        note_lbl.setStyleSheet("color:#756d61; font-size:10px; font-style:italic;")
        note_lbl.setWordWrap(True)
        layout.addWidget(note_lbl)
        # ── Visual Mutation Inheritance ──
        layout.addWidget(self._sec_label(_tr("mutation_planner.pair.visual_mutation_inheritance")))
        layout.addWidget(self._info_label(
            _tr("mutation_planner.pair.visual_summary", stim=stim, favor=f"{favor_weight*100:.1f}")
        ))

        # Group mutations by group_key
        a_by_group: dict[str, list[dict]] = {}
        for entry in (cat_a.visual_mutation_entries or []):
            gk = entry.get("group_key", "")
            a_by_group.setdefault(gk, []).append(entry)
        b_by_group: dict[str, list[dict]] = {}
        for entry in (cat_b.visual_mutation_entries or []):
            gk = entry.get("group_key", "")
            b_by_group.setdefault(gk, []).append(entry)

        all_groups = sorted(set(list(a_by_group.keys()) + list(b_by_group.keys())))
        if all_groups:
            mut_table = QTableWidget(len(all_groups), 4)
            mut_table.setHorizontalHeaderLabels([
                _tr("mutation_planner.pair.table.body_part"),
                cat_a.name,
                cat_b.name,
                _tr("mutation_planner.pair.table.odds"),
            ])
            mut_table.verticalHeader().setVisible(False)
            mut_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
            mut_table.setSelectionMode(QAbstractItemView.NoSelection)
            mut_table.setMaximumHeight(min(30 + len(all_groups) * 26, 300))
            mut_table.setStyleSheet(
                "QTableWidget { background:#16140f; color:#efe8d9; border:1px solid #2c2821; font-size:11px; }"
            )
            mhh = mut_table.horizontalHeader()
            mhh.setSectionResizeMode(0, QHeaderView.Interactive)
            mhh.setSectionResizeMode(1, QHeaderView.Stretch)
            mhh.setSectionResizeMode(2, QHeaderView.Stretch)
            mhh.setSectionResizeMode(3, QHeaderView.Interactive)
            mut_table.setColumnWidth(0, 100)
            mut_table.setColumnWidth(3, 120)

            for row, gk in enumerate(all_groups):
                a_entries = a_by_group.get(gk, [])
                b_entries = b_by_group.get(gk, [])
                part_label = a_entries[0].get("part_label", gk) if a_entries else (
                    b_entries[0].get("part_label", gk) if b_entries else gk
                )
                a_names = ", ".join(e.get("name", "?") for e in a_entries) or _tr("mutation_planner.pair.base")
                b_names = ", ".join(e.get("name", "?") for e in b_entries) or _tr("mutation_planner.pair.base")

                a_has_mutation = bool(a_entries)
                b_has_mutation = bool(b_entries)

                if a_has_mutation and b_has_mutation:
                    if a_names == b_names:
                        odds_text = _tr("mutation_planner.pair.odds.same_mutation")
                    else:
                        odds_text = _tr("mutation_planner.pair.odds.split", a=cat_a.name, b=cat_b.name)
                elif a_has_mutation:
                    odds_text = _tr("mutation_planner.pair.odds.mutated", name=cat_a.name, chance=f"{favor_weight*100:.0f}")
                elif b_has_mutation:
                    odds_text = _tr("mutation_planner.pair.odds.mutated", name=cat_b.name, chance=f"{favor_weight*100:.0f}")
                else:
                    odds_text = _tr("mutation_planner.pair.odds.none")

                mut_table.setItem(row, 0, QTableWidgetItem(part_label))
                mut_table.setItem(row, 1, QTableWidgetItem(a_names))
                mut_table.setItem(row, 2, QTableWidgetItem(b_names))
                mut_table.setItem(row, 3, QTableWidgetItem(odds_text))

            layout.addWidget(mut_table)
        else:
            layout.addWidget(self._info_label(_tr("mutation_planner.pair.no_visual_mutations")))

        # ── Passive Inheritance ──
        layout.addWidget(self._sec_label(_tr("mutation_planner.pair.passive_ability_inheritance")))
        passive_chance = 0.05 + 0.01 * stim
        spell_chance = 0.2 + 0.025 * stim
        layout.addWidget(self._info_label(
            _tr(
                "mutation_planner.pair.passive_spell_summary",
                passive=f"{min(passive_chance, 1.0)*100:.1f}",
                spell=f"{min(spell_chance, 1.0)*100:.1f}",
            )
        ))

        a_passives = list(getattr(cat_a, "passive_abilities", []) or [])
        b_passives = list(getattr(cat_b, "passive_abilities", []) or [])
        if a_passives or b_passives:
            chips, share_a, share_b = _inheritance_candidates(
                a_passives, b_passives, stim, _mutation_display_name,
            )
            passive_lines = []
            for label, tip in chips:
                passive_lines.append(f"  {label}")
            if passive_lines:
                layout.addWidget(self._info_label(
                    _tr("mutation_planner.pair.passive_weighted_prefix") +
                    "\n" +
                    "\n".join(passive_lines)
                ))

        if cat_a.abilities or cat_b.abilities:
            spell_chips, _, _ = _inheritance_candidates(
                cat_a.abilities or [], cat_b.abilities or [],
                stim, _mutation_display_name,
            )
            spell_lines = []
            for label, tip in spell_chips:
                spell_lines.append(f"  {label}")
            if spell_lines:
                layout.addWidget(self._info_label(
                    _tr("mutation_planner.pair.spell_weighted_prefix") +
                    "\n" +
                    "\n".join(spell_lines)
                ))

        # ── Lineage Info ──
        layout.addWidget(self._sec_label(_tr("mutation_planner.pair.lineage")))
        lineage_lines = []
        for label, cat in [(cat_a.name, cat_a), (cat_b.name, cat_b)]:
            pa_name = cat.parent_a.name if cat.parent_a else _tr("common.unknown", default="Unknown")
            pb_name = cat.parent_b.name if cat.parent_b else _tr("common.unknown", default="Unknown")
            inbred_str = f"{cat.inbredness:.2f}" if cat.inbredness is not None else "?"
            lineage_lines.append(f"{label}: parents = {pa_name} \u00d7 {pb_name}, inbreeding = {inbred_str}")

            # Show grandparent disorders if available
            for gp_label, gp in [("  GP", cat.parent_a), ("  GP", cat.parent_b)]:
                if gp is not None and gp.passive_abilities:
                    gp_passives = ", ".join(_mutation_display_name(p) for p in gp.passive_abilities)
                    lineage_lines.append(f"    {gp.name} passives: {gp_passives}")

        layout.addWidget(self._info_label("\n".join(lineage_lines)))

        layout.addStretch()
