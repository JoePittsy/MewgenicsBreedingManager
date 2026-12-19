"""Pair planning and cat table population for MutationDisorderPlannerView."""

from PySide6.QtWidgets import (
    QLabel, QTableWidget, QTableWidgetItem, QAbstractItemView, QHeaderView,
)
from PySide6.QtCore import Qt
from PySide6.QtGui import QColor

from save_parser import Cat, can_breed, risk_percent, _stimulation_inheritance_weight

from mewgenics.utils.localization import _tr, ROOM_DISPLAY
from mewgenics.utils.abilities import (
    _mutation_display_name, _cat_has_trait, _planner_trait_name_html,
)
from mewgenics.utils.tags import _cat_tags, _make_tag_icon
from mewgenics.models.cat_table_model import _SortByUserRoleItem


class _MutationPlannerPlanningMixin:
    """Single- and multi-trait pair planning plus the cat table."""

    def _on_find_best_pairs(self):
        """Find the best breeding pairs to cover all selected traits."""
        if not self._selected_traits:
            return
        self._cat_table.clearSelection()
        self._selected_pair.clear()
        self._active_trait_data = None
        self._pair_label.setText(_tr("mutation_planner.pair_hint"))
        self._pair_label.setStyleSheet("color:#756d61; font-size:11px;")
        self._trait_combo.blockSignals(True)
        self._trait_combo.setCurrentIndex(0)
        self._trait_combo.blockSignals(False)
        if hasattr(self, "_trait_table"):
            self._trait_table.clearSelection()
        self._update_trait_detail_panel(None)
        self._trait_info_label.setText("")
        self._refresh_table()
        self._update_multi_trait_plan()
        self._session_state["has_multi_trait_results"] = bool(self._selected_traits)
        self._save_session_state()

    def _update_multi_trait_plan(self):
        """Show breeding plan for multiple selected traits with weights."""
        stim = self._stim_spin.value()
        traits = self._selected_traits

        # Get all alive cats, excluding blacklisted
        alive = [c for c in self._alive_cats if not c.is_blacklisted]

        # Score each cat: how many of the selected traits does it carry?
        def _cat_score(cat):
            return sum(t["weight"] for t in traits if _cat_has_trait(cat, t["category"], t["key"]))

        # Generate all candidate pairs via can_breed (respects sexuality overrides)
        candidate_pairs = []
        for i, a in enumerate(alive):
            for b in alive[i + 1:]:
                ok, _ = can_breed(a, b)
                if ok:
                    candidate_pairs.append((a, b))

        max_possible = sum(t["weight"] for t in traits if t["weight"] > 0)
        # With both-parents bonus: max is weight * 1.5 per positive trait
        max_score_with_bonus = max_possible * 1.5

        scored_pairs: list[tuple] = []
        for a, b in candidate_pairs:
            score = 0.0
            covered = []      # positive-weight traits covered by at least one parent
            uncovered = []    # positive-weight traits not covered
            penalized = []    # negative-weight traits carried by at least one parent
            for t in traits:
                a_has = _cat_has_trait(a, t["category"], t["key"])
                b_has = _cat_has_trait(b, t["category"], t["key"])
                w = t["weight"]
                if w < 0:
                    if a_has or b_has:
                        score += w  # penalty
                        if a_has and b_has:
                            score += w * 0.5  # extra penalty if both carry it
                        penalized.append(t)
                else:
                    if a_has or b_has:
                        score += w
                        if a_has and b_has:
                            score += w * 0.5  # bonus for both carriers
                        covered.append(t)
                    else:
                        uncovered.append(t)
            if covered:  # only show pairs that cover at least one positive trait
                pair_risk = risk_percent(a, b)
                scored_pairs.append((score, a, b, covered, uncovered, penalized, pair_risk))

        scored_pairs.sort(key=lambda x: (-x[0], x[6]))  # best score, lowest birth-defect risk

        # Build outcome panel
        layout = self._outcome_layout
        while layout.count():
            child = layout.takeAt(0)
            if child.widget():
                child.widget().deleteLater()

        layout.addWidget(self._sec_label(
            _tr("mutation_planner.multi_trait.title", count=len(traits), max=max_possible)
        ))

        if not scored_pairs:
            layout.addWidget(self._info_label(_tr("mutation_planner.multi_trait.no_pairs")))
            layout.addStretch()
            return

        # Check if any pair covers all positive traits
        pos_traits = [t for t in traits if t["weight"] > 0]
        best_score = scored_pairs[0][0]
        full_coverage = [p for p in scored_pairs if not p[4]]  # no uncovered positive traits

        if full_coverage:
            layout.addWidget(self._info_label(
                f"{len(full_coverage)} pair(s) can cover ALL positive traits."
            ))
        else:
            best_covered = len(scored_pairs[0][3])
            layout.addWidget(
                self._info_label(
                    _tr("mutation_planner.multi_trait.best_coverage", total=len(pos_traits), covered=best_covered)
                )
            )

        # Show top pairs (limit to 20)
        layout.addWidget(self._sec_label(_tr("mutation_planner.multi_trait.best_pairs")))
        show_pairs = scored_pairs[:20]

        pair_table = QTableWidget(len(show_pairs), 6)
        pair_table.setHorizontalHeaderLabels([
            _tr("mutation_planner.multi_trait.table.parent_a"),
            _tr("mutation_planner.multi_trait.table.parent_b"),
            _tr("mutation_planner.multi_trait.table.score"),
            _tr("mutation_planner.multi_trait.table.coverage"),
            _tr("mutation_planner.multi_trait.table.uncovered"),
            _tr("mutation_planner.multi_trait.table.inbreeding"),
        ])
        pair_table.verticalHeader().setVisible(False)
        pair_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        pair_table.setSelectionMode(QAbstractItemView.SingleSelection)
        pair_table.setMaximumHeight(min(30 + len(show_pairs) * 26, 500))
        pair_table.setStyleSheet(
            "QTableWidget { background:#16140f; color:#efe8d9; border:1px solid #2c2821; font-size:11px; }"
        )
        phh = pair_table.horizontalHeader()
        phh.setSectionResizeMode(0, QHeaderView.Stretch)
        phh.setSectionResizeMode(1, QHeaderView.Stretch)
        phh.setSectionResizeMode(2, QHeaderView.Interactive)
        phh.setSectionResizeMode(3, QHeaderView.Stretch)
        phh.setSectionResizeMode(4, QHeaderView.Stretch)
        phh.setSectionResizeMode(5, QHeaderView.Interactive)
        pair_table.setColumnWidth(2, 55)
        pair_table.setColumnWidth(5, 70)
        pair_table.cellClicked.connect(self._on_pair_table_clicked)
        pair_table.setMouseTracking(True)
        pair_table.cellEntered.connect(lambda r, c: pair_table.setCursor(
            Qt.PointingHandCursor if c in (0, 1) else Qt.ArrowCursor
        ))

        for row, (score, a, b, covered, uncovered, penalized, pair_risk) in enumerate(show_pairs):
            a_item = QTableWidgetItem(f"{a.name} ({a.gender_display})")
            a_item.setData(Qt.UserRole, a.db_key)
            a_icon = _make_tag_icon(_cat_tags(a), dot_size=14, spacing=4)
            if not a_icon.isNull():
                a_item.setIcon(a_icon)
            a_item.setForeground(QColor("#82a9c8"))
            a_item.setToolTip(_tr("mutation_planner.tooltip.jump_to_cat"))
            pair_table.setItem(row, 0, a_item)

            b_item = QTableWidgetItem(f"{b.name} ({b.gender_display})")
            b_item.setData(Qt.UserRole, b.db_key)
            b_icon = _make_tag_icon(_cat_tags(b), dot_size=14, spacing=4)
            if not b_icon.isNull():
                b_item.setIcon(b_icon)
            b_item.setForeground(QColor("#82a9c8"))
            b_item.setToolTip(_tr("mutation_planner.tooltip.jump_to_cat"))
            pair_table.setItem(row, 1, b_item)

            score_item = QTableWidgetItem(f"{score:.0f}/{max_possible}")
            score_item.setTextAlignment(Qt.AlignCenter)
            if score >= max_possible:
                score_item.setForeground(QColor("#93b86f"))
            elif score < 0:
                score_item.setForeground(QColor("#d9695d"))
            pair_table.setItem(row, 2, score_item)

            cov_html = ", ".join(
                _planner_trait_name_html(t["display"].split("] ")[-1], t.get("weight", 0))
                for t in covered
            )
            cov_label = QLabel(cov_html or "—")
            cov_label.setTextFormat(Qt.RichText)
            cov_label.setWordWrap(True)
            cov_label.setStyleSheet("background:transparent; color:#efe8d9; padding:2px 4px;")
            pair_table.setCellWidget(row, 3, cov_label)

            # Build uncovered + penalized cell
            parts = []
            if uncovered:
                parts.append(", ".join(
                    _planner_trait_name_html(t["display"].split("] ")[-1], t.get("weight", 0))
                    for t in uncovered
                ))
            if penalized:
                parts.append(
                    "\u26a0 "
                    + ", ".join(
                        _planner_trait_name_html(t["display"].split("] ")[-1], t.get("weight", 0))
                        for t in penalized
                    )
                )
            if parts:
                unc_label = QLabel(" | ".join(parts))
                unc_label.setTextFormat(Qt.RichText)
                unc_label.setWordWrap(True)
                unc_label.setStyleSheet(
                    "background:transparent;"
                    + (" color:#d9784b;" if penalized else " color:#d9695d;")
                    + " padding:2px 4px;"
                )
                pair_table.setCellWidget(row, 4, unc_label)
            else:
                full_item = QTableWidgetItem(_tr("mutation_planner.multi_trait.all_covered"))
                full_item.setForeground(QColor("#93b86f"))
                pair_table.setItem(row, 4, full_item)

            risk_pct = int(round(pair_risk))
            inbred_item = QTableWidgetItem(f"{risk_pct}%")
            inbred_item.setTextAlignment(Qt.AlignCenter)
            if risk_pct >= 100:
                inbred_item.setForeground(QColor("#d9695d"))
            elif risk_pct >= 50:
                inbred_item.setForeground(QColor("#dcab48"))
            elif risk_pct >= 20:
                inbred_item.setForeground(QColor("#b9d0e2"))
            pair_table.setItem(row, 5, inbred_item)

        layout.addWidget(pair_table)

        # Per-trait carrier summary
        layout.addWidget(self._sec_label(_tr("mutation_planner.multi_trait.carrier_summary")))
        for t in traits:
            carriers = [c for c in alive if _cat_has_trait(c, t["category"], t["key"])]
            trait_short = t["display"].split("] ")[-1]
            w = t["weight"]
            if w < 0:
                prefix = "\u26a0 "
                color = "#d9784b" if carriers else "#a0968a"
            else:
                prefix = ""
                color = "#93b86f" if carriers else "#d9695d"
            lbl = self._info_label(
                f"  {prefix}{trait_short} (wt {w}): {len(carriers)} carrier(s)"
                + (f" -- {', '.join(c.name for c in carriers[:8])}" if carriers else " -- NONE")
            )
            lbl.setStyleSheet(f"color:{color}; font-size:11px;")
            layout.addWidget(lbl)

        layout.addStretch()

    def _on_pair_table_clicked(self, row: int, col: int):
        """Navigate to a cat in the Alive Cats view when its name is clicked."""
        if col not in (0, 1):
            return
        table = self.sender()
        item = table.item(row, col)
        if item is None:
            return
        db_key = item.data(Qt.UserRole)
        if db_key is not None and self._navigate_to_cat_callback is not None:
            self._navigate_to_cat_callback(db_key)

    def _update_trait_plan(self, trait_data: tuple):
        """Show breeding plan for the selected target trait (single-trait mode)."""
        category, trait_key = trait_data
        stim = self._stim_spin.value()

        # Find all alive cats that have this trait, excluding blacklisted
        carriers: list[Cat] = []
        for cat in self._cats:
            if cat.status == "Gone" or cat.is_blacklisted:
                continue
            if _cat_has_trait(cat, category, trait_key):
                carriers.append(cat)

        # Display name for the trait
        trait_display = self._trait_combo.currentText()
        self._trait_info_label.setText(_tr("mutation_planner.trait_info.carriers_found", count=len(carriers)))
        self._trait_info_label.setStyleSheet(
            f"color:{'#93b86f' if carriers else '#d9695d'}; font-size:11px;"
        )

        # Clear and rebuild outcome panel
        layout = self._outcome_layout
        while layout.count():
            child = layout.takeAt(0)
            if child.widget():
                child.widget().deleteLater()

        if not carriers:
            layout.addWidget(self._info_label(_tr("mutation_planner.single_trait.no_carriers")))
            layout.addStretch()
            return

        carrier_table = QTableWidget(len(carriers), 4)
        carrier_table.setHorizontalHeaderLabels([
            _tr("mutation_planner.table.name"),
            _tr("mutation_planner.table.gender"),
            _tr("mutation_planner.table.age"),
            _tr("mutation_planner.table.room"),
        ])
        carrier_table.verticalHeader().setVisible(False)
        carrier_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        carrier_table.setSelectionMode(QAbstractItemView.NoSelection)
        carrier_table.setMaximumHeight(min(30 + len(carriers) * 26, 250))
        carrier_table.setStyleSheet(
            "QTableWidget { background:#16140f; color:#efe8d9; border:1px solid #2c2821; font-size:11px; }"
        )
        chh = carrier_table.horizontalHeader()
        chh.setSectionResizeMode(0, QHeaderView.Stretch)
        chh.setSectionResizeMode(1, QHeaderView.Interactive)
        chh.setSectionResizeMode(2, QHeaderView.Interactive)
        chh.setSectionResizeMode(3, QHeaderView.Stretch)
        carrier_table.setColumnWidth(1, 50)
        carrier_table.setColumnWidth(2, 40)
        for row, cat in enumerate(carriers):
            carrier_table.setItem(row, 0, QTableWidgetItem(cat.name))
            g_item = QTableWidgetItem(cat.gender_display if hasattr(cat, 'gender_display') else cat.gender)
            g_item.setTextAlignment(Qt.AlignCenter)
            carrier_table.setItem(row, 1, g_item)
            a_item = QTableWidgetItem(str(cat.age) if cat.age is not None else "-")
            a_item.setTextAlignment(Qt.AlignCenter)
            carrier_table.setItem(row, 2, a_item)
            room_name = ROOM_DISPLAY.get(cat.room, cat.room) if cat.room else "-"
            carrier_table.setItem(row, 3, QTableWidgetItem(room_name))
        layout.addWidget(carrier_table)

        # ── Inheritance mechanics ──
        layout.addWidget(self._sec_label(_tr("mutation_planner.single_trait.inheritance")))
        if category == "mutation":
            favor_weight = _stimulation_inheritance_weight(stim)
            layout.addWidget(self._info_label(
                _tr("mutation_planner.single_trait.mutation_help", favor=f"{favor_weight*100:.1f}", stim=stim)
            ))
        elif category == "passive":
            passive_chance = 0.05 + 0.01 * stim
            layout.addWidget(self._info_label(
                _tr("mutation_planner.single_trait.passive_help", chance=f"{min(passive_chance, 1.0)*100:.1f}", stim=stim)
            ))
        elif category == "ability":
            spell_chance = 0.2 + 0.025 * stim
            layout.addWidget(self._info_label(
                _tr("mutation_planner.single_trait.ability_help", chance=f"{min(spell_chance, 1.0)*100:.1f}", stim=stim)
            ))

        # ── Recommended pairs ──
        layout.addWidget(self._sec_label(_tr("mutation_planner.single_trait.recommended_pairs")))

        males = [c for c in carriers if c.gender and c.gender.upper() in ("M", "MALE")]
        females = [c for c in carriers if c.gender and c.gender.upper() in ("F", "FEMALE")]
        non_carriers = [c for c in self._cats if c.status != "Gone" and not c.is_blacklisted and c not in carriers]
        nc_males = [c for c in non_carriers if c.gender and c.gender.upper() in ("M", "MALE")]
        nc_females = [c for c in non_carriers if c.gender and c.gender.upper() in ("F", "FEMALE")]

        pairs: list[tuple[Cat, Cat, str]] = []  # (cat_a, cat_b, note)

        # Best: carrier x carrier (opposite gender)
        for m in males:
            for f in females:
                if m is f:
                    continue
                pair_risk = risk_percent(m, f)
                note = _tr("mutation_planner.single_trait.note.both_carriers")
                if pair_risk >= 20:
                    note += f" (birth defect risk {int(round(pair_risk))}%)"
                pairs.append((m, f, note))

        # Good: carrier x non-carrier (opposite gender)
        if len(pairs) < 10:
            for carrier in carriers:
                pool = nc_females if carrier.gender and carrier.gender.upper() in ("M", "MALE") else nc_males
                for partner in pool[:5]:  # limit to avoid huge lists
                    pairs.append((carrier, partner, _tr("mutation_planner.single_trait.note.one_carrier")))
                    if len(pairs) >= 15:
                        break
                if len(pairs) >= 15:
                    break

        if not pairs:
            if len(carriers) == 1:
                layout.addWidget(self._info_label(_tr("mutation_planner.single_trait.only_one_carrier", name=carriers[0].name)))
            else:
                layout.addWidget(self._info_label(_tr("mutation_planner.single_trait.no_pairs")))
        else:
            pair_table = QTableWidget(len(pairs), 4)
            pair_table.setHorizontalHeaderLabels([
                _tr("mutation_planner.multi_trait.table.parent_a"),
                _tr("mutation_planner.multi_trait.table.parent_b"),
                _tr("mutation_planner.single_trait.table.note"),
                _tr("mutation_planner.multi_trait.table.inbreeding"),
            ])
            pair_table.verticalHeader().setVisible(False)
            pair_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
            pair_table.setSelectionMode(QAbstractItemView.NoSelection)
            pair_table.setMaximumHeight(min(30 + len(pairs) * 26, 400))
            pair_table.setStyleSheet(
                "QTableWidget { background:#16140f; color:#efe8d9; border:1px solid #2c2821; font-size:11px; }"
            )
            phh = pair_table.horizontalHeader()
            phh.setSectionResizeMode(0, QHeaderView.Stretch)
            phh.setSectionResizeMode(1, QHeaderView.Stretch)
            phh.setSectionResizeMode(2, QHeaderView.Stretch)
            phh.setSectionResizeMode(3, QHeaderView.Interactive)
            pair_table.setColumnWidth(3, 80)
            for row, (ca, cb, note) in enumerate(pairs):
                pair_table.setItem(row, 0, QTableWidgetItem(ca.name))
                pair_table.setItem(row, 1, QTableWidgetItem(cb.name))
                pair_table.setItem(row, 2, QTableWidgetItem(note))
                pair_risk = risk_percent(ca, cb)
                risk_pct = int(round(pair_risk))
                inbred_item = QTableWidgetItem(f"{risk_pct}%")
                inbred_item.setTextAlignment(Qt.AlignCenter)
                if risk_pct >= 100:
                    inbred_item.setForeground(QColor("#d9695d"))
                elif risk_pct >= 50:
                    inbred_item.setForeground(QColor("#dcab48"))
                elif risk_pct >= 20:
                    inbred_item.setForeground(QColor("#b9d0e2"))
                pair_table.setItem(row, 3, inbred_item)
            layout.addWidget(pair_table)

        layout.addStretch()

    def _filtered_cats(self) -> list[Cat]:
        room_filter = self._room_combo.currentData() or ""
        trait_filters = list(self._browse_trait_datas)
        result = []
        for cat in self._alive_cats:
            if room_filter and cat.room != room_filter:
                continue
            if trait_filters and not any(_cat_has_trait(cat, category, trait_key) for category, trait_key in trait_filters):
                continue
            result.append(cat)
        return result

    def _refresh_table(self):
        self._cat_table.setSortingEnabled(False)
        cats = self._filtered_cats()
        self._cat_table.setRowCount(len(cats))
        for row, cat in enumerate(cats):
            name_item = QTableWidgetItem(cat.name)
            name_item.setData(Qt.UserRole, id(cat))
            icon = _make_tag_icon(_cat_tags(cat), dot_size=10, spacing=3)
            if not icon.isNull():
                name_item.setIcon(icon)
            self._cat_table.setItem(row, 0, name_item)

            gender_item = QTableWidgetItem(cat.gender_display if hasattr(cat, 'gender_display') else cat.gender)
            gender_item.setTextAlignment(Qt.AlignCenter)
            self._cat_table.setItem(row, 1, gender_item)

            age_item = _SortByUserRoleItem(str(cat.age) if cat.age is not None else "\u2014")
            age_item.setData(Qt.UserRole, cat.age if cat.age is not None else -1)
            age_item.setTextAlignment(Qt.AlignCenter)
            self._cat_table.setItem(row, 2, age_item)

            stat_sum = sum(cat.base_stats.values()) if cat.base_stats else 0
            sum_item = _SortByUserRoleItem(str(stat_sum))
            sum_item.setData(Qt.UserRole, stat_sum)
            sum_item.setTextAlignment(Qt.AlignCenter)
            self._cat_table.setItem(row, 3, sum_item)

            muts = ", ".join(_mutation_display_name(m) for m in cat.mutations) if cat.mutations else "\u2014"
            self._cat_table.setItem(row, 4, QTableWidgetItem(muts))

            passives = ", ".join(_mutation_display_name(p) for p in cat.passive_abilities) if cat.passive_abilities else "\u2014"
            self._cat_table.setItem(row, 5, QTableWidgetItem(passives))

            abils = ", ".join(_mutation_display_name(a) for a in cat.abilities) if cat.abilities else "\u2014"
            self._cat_table.setItem(row, 6, QTableWidgetItem(abils))
        self._cat_table.setSortingEnabled(True)
