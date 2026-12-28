"""MainWindow mixin: Fight Club room view: layout switch, class column, Suggest Party."""
from save_parser import Cat
from mewgenics.constants import (
    COL_NAME, COL_TAGS, COL_AGE, COL_GEN, COL_ROOM, COL_STAT, COL_ADV, COL_BL, COL_MB, COL_PIN,
    COL_SUM, COL_AGG, COL_LIB, COL_INBRD, COL_SEXUALITY, COL_REL, COL_ABIL, COL_MUTS,
    COL_GEN_DEPTH, COL_SRC, COL_CLASS,
)
from mewgenics.utils.localization import _tr
from mewgenics.utils.cat_analysis import _is_exceptional_breeder, _cat_base_sum
from mewgenics.utils.class_suggest import available_classes, suggest_party
from mewgenics.dialogs import PartySuggestionDialog


class FightClubMixin:
    """Fight Club room view: layout switch, class column, Suggest Party."""

    def _show_fight_club_view(self):
        if hasattr(self, "_btn_fight_club"):
            self._filter("__fight_club__", self._btn_fight_club)

    def _apply_fight_club_layout(self, enabled: bool, force: bool = False):
        enabled = bool(enabled)
        if enabled == self._fight_club_layout_active and not force:
            return
        if not hasattr(self, "_table") or self._table.model() is None or not hasattr(self, "_source_model"):
            self._fight_club_layout_active = enabled
            return

        self._fight_club_layout_active = enabled
        col_count = self._table.model().columnCount()
        if enabled:
            if not self._fight_club_hidden_state or not force:
                self._fight_club_hidden_state = {
                    col: self._table.isColumnHidden(col)
                    for col in range(col_count)
                }
                self._fight_club_prev_total_stats = self._source_model.show_total_stats()
            self._source_model.set_show_total_stats(True)
            if hasattr(self, "_total_stats_action"):
                self._total_stats_action.blockSignals(True)
                try:
                    self._total_stats_action.setChecked(True)
                    self._total_stats_action.setEnabled(False)
                finally:
                    self._total_stats_action.blockSignals(False)

            for col in (COL_GEN, COL_BL, COL_MB, COL_LIB, COL_INBRD, COL_SEXUALITY,
                        COL_GEN_DEPTH, COL_SRC, COL_REL):
                if col < col_count:
                    self._table.setColumnHidden(col, True)
            for col in (COL_TAGS, COL_NAME, COL_ROOM, COL_STAT, COL_SUM, COL_AGG, COL_ADV,
                        COL_AGE, COL_PIN, COL_ABIL, COL_MUTS, COL_CLASS):
                if col < col_count:
                    self._table.setColumnHidden(col, False)
            if hasattr(self, "_fight_club_abilities_filter"):
                self._fight_club_abilities_filter.setVisible(True)
            if hasattr(self, "_fight_club_mutations_filter"):
                self._fight_club_mutations_filter.setVisible(True)
            if hasattr(self, "_suggest_party_btn"):
                self._suggest_party_btn.setVisible(True)
            self._pin_roster_special_columns()
        else:
            self._source_model.set_show_total_stats(self._fight_club_prev_total_stats)
            if hasattr(self, "_total_stats_action"):
                self._total_stats_action.blockSignals(True)
                try:
                    self._total_stats_action.setEnabled(True)
                    self._total_stats_action.setChecked(self._fight_club_prev_total_stats)
                finally:
                    self._total_stats_action.blockSignals(False)
            hidden_state = self._fight_club_hidden_state or {}
            for col in range(col_count):
                self._table.setColumnHidden(col, hidden_state.get(col, False))
            if COL_CLASS < col_count:
                self._table.setColumnHidden(COL_CLASS, True)
            self._fight_club_hidden_state = {}
            if hasattr(self, "_fight_club_abilities_filter"):
                self._fight_club_abilities_filter.setVisible(False)
            if hasattr(self, "_fight_club_mutations_filter"):
                self._fight_club_mutations_filter.setVisible(False)
            if hasattr(self, "_suggest_party_btn"):
                self._suggest_party_btn.setVisible(False)
            self._restore_roster_table_defaults()

    def _visible_table_cats(self) -> list[Cat]:
        cats: list[Cat] = []
        for row in range(self._proxy_model.rowCount()):
            src_idx = self._proxy_model.mapToSource(self._proxy_model.index(row, 0))
            cat = self._source_model.cat_at(src_idx.row())
            if cat is not None:
                cats.append(cat)
        return cats

    def _suggest_fight_club_party(self):
        """Suggest a 4-cat party from the cats shown in Fight Club (filters apply)."""
        shown = self._visible_table_cats()
        candidates: list[Cat] = []
        kept_home: list[str] = []
        for cat in shown:
            if cat.must_breed:
                kept_home.append(f"{cat.name} (Must Breed)")
            elif _is_exceptional_breeder(cat):
                kept_home.append(f"{cat.name} (exceptional breeder)")
            else:
                candidates.append(cat)
        notes: list[str] = []
        if kept_home:
            notes.append(_tr("party.note.kept_home", default="Kept home: {names}.",
                             names=", ".join(kept_home)))
        filters_active = any(
            w.text().strip() for w in (
                self._search, self._fight_club_abilities_filter, self._fight_club_mutations_filter,
            )
        ) or self._pin_toggle.isChecked()
        if filters_active:
            notes.append(_tr("party.note.filters",
                             default="Only cats currently shown in Fight Club were considered."))
        # suggest_party gives ties to earlier cats. Order by base stat total so a
        # tie sends the cat with less to offer the breeding pool, and the result
        # doesn't depend on how the table happens to be sorted.
        candidates.sort(key=lambda c: (_cat_base_sum(c), (c.name or "").lower(), c.db_key))
        slots = suggest_party(candidates, available_classes(self._cats))
        dlg = PartySuggestionDialog(slots, notes, len(candidates), parent=self)
        dlg.exec()
        if dlg.select_requested:
            self._select_cats_by_db_keys([slot.cat.db_key for slot in slots])
