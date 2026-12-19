"""Score-table population (rows, chips, heatmap) from a finished scoring run.

Mixin for :class:`breed_priority.BreedPriorityView`; relies on state
initialised in ``BreedPriorityView.__init__``.
"""

from error_logging import log_suppressed

from PySide6.QtWidgets import QTableWidgetItem
from PySide6.QtCore import Qt
from PySide6.QtGui import QColor

from save_parser import risk_percent, can_breed

from .color_utils import ColorUtils
from .chip_colors import ChipColors
from .scoring import (
    SCORE_COLUMNS, SCORE_HEADER_7_COUNT, TRAIT_LOW_THRESHOLD, TRAIT_HIGH_THRESHOLD,
    GENETIC_SAFE_RISK_FLOOR, ScoreResult,
)
from .theme import (
    CLR_DESIRABLE, CLR_GENDER_MALE, CLR_GENDER_FEMALE, CLR_GENDER_UNKNOWN,
    _CHIP_GENDER_MALE, _CHIP_GENDER_FEMALE, _CHIP_GENDER_UNKNOWN, CLR_VALUE_POS,
    CLR_VALUE_NEG, CLR_VALUE_NEUTRAL, _SEX_EMOJI_GAY, _SEX_EMOJI_BI,
    _CHIP_TOP_PRIORITY, _CHIP_DESIRABLE, _CHIP_UNDESIRABLE, _CHIP_DIM,
    _CHIP_NEUTRAL_STABLE, _CHIP_NEUTRAL_FAINT, _CHIP_LOVE, _CHIP_HATE,
    _CHIP_LOVE_OUTLINE, _CHIP_HATE_OUTLINE, _CHIP_AGE_WARN, CLR_TEXT_COUNT,
    CLR_TEXT_GRAYEDOUT, CLR_TEXT_MUTED, CLR_BG_SCORE_AREA,
    CLR_NEUTRAL, CLR_UNDESIRABLE, _CHIP_SEAL,
)
from mewgenics import theme as _t
from .columns import (
    COL_NAME, COL_LOC, COL_INJ, _STAT_COL_NAMES, _COL_STAT_START, _COL_SCORE_START,
    COL_SCORE, COL_CW_SECTION_START, _SEP_COLS, _CHIP_ROLE, _SCORE_SECONDARY_ROLE,
    _HEATMAP_ROLE, _ROOM_STYLE, INJURY_STAT_NAMES, _EMOJI_SCOPE, _EMOJI_ROOM,
)
from .complex_weights import compute_cw_matches, build_cat_trait_set
from .tooltips import build_cat_tooltip
from .column_values import raw_col_value
from .stats_overview import get_cat_stats
from .recompute_helpers import compute_heatmap_norms
from .delegates import _NumericSortItem, _CW_CHIP_STAR, _CW_CHIP_BG, _CW_CHIP_FG


def _cat_injuries(cat, stat_names: list) -> list:
    """Return list of (injury_name, stat_key, delta) for stats with a negative total-vs-base delta."""
    injuries = []
    total = getattr(cat, 'total_stats', None)
    base  = getattr(cat, 'base_stats', None)
    if total is None or base is None:
        return injuries
    for sn in stat_names:
        b = base.get(sn, 0)
        t = total.get(sn, b)
        delta = t - b
        if delta < 0:
            name = INJURY_STAT_NAMES.get(sn, sn)
            injuries.append((name, sn, delta))
    return injuries


class TableRenderMixin:
    """BreedPriorityView: score-table population."""

    # ── Score computation ─────────────────────────────────────────────────────

    def _scope_pair_risk(self, a, b) -> float:
        _k = (id(a), id(b)) if id(a) < id(b) else (id(b), id(a))
        _cached = self._scope_pair_risks.get(_k)
        if _cached is not None:
            return float(_cached)
        return float(risk_percent(a, b))

    def _build_cat_tooltip(self, cat, result: ScoreResult, scope_cats: list,
                           *, cw_items: list | None = None,
                           cw_delta_total: float = 0.0) -> str:
        _top_gene_risks = []
        _risk_floor = 2.0
        for _other in scope_cats:
            if _other is cat:
                continue
            if not can_breed(cat, _other)[0]:
                continue
            _risk = self._scope_pair_risk(cat, _other)
            if _risk <= _risk_floor:
                continue
            _top_gene_risks.append((_other.name, _risk))
        _top_gene_risks.sort(key=lambda x: x[1], reverse=True)
        return build_cat_tooltip(
            cat, result, scope_cats,
            weights=self._weights,
            ma_ratings=self._ma_ratings,
            display_name_fn=self._display_name,
            room_display=self._room_display,
            hated_by_map=self._hated_by_map,
            loved_by_map=self._loved_by_map,
            cat_injuries_fn=lambda c: _cat_injuries(c, self._stat_names),
            top_gene_risks=_top_gene_risks[:3],
            cw_items=cw_items or [],
            cw_delta_total=cw_delta_total,
        )

    def _raw_col_value(self, cat, col_idx: int,
                       scope_gene_risk: float,
                       all_scope_gene_risks: list) -> tuple:
        """Return (text, sort_val, color) for a column in value mode."""
        return raw_col_value(
            cat, col_idx, scope_gene_risk, all_scope_gene_risks,
            weights=self._weights,
            room_display=self._room_display,
        )

    def _on_scoring_finished(self, payload):
        """Render table rows from a completed scoring run (main-thread slot)."""
        worker = self.sender()
        # Only accept the freshest completed run.
        if not isinstance(payload, dict):
            return
        if payload.get("run_revision") != self._scoring_revision:
            # Stale worker — clean up and ignore.
            if worker is not None:
                worker.deleteLater()
            return
        if worker is self._scoring_worker:
            self._scoring_worker = None
        if worker is not None:
            worker.deleteLater()
        if payload.get("status") != "ok":
            return

        ctx = getattr(worker, "_render_ctx", {}) if worker is not None else {}
        _restore_name = ctx.get("restore_name")
        _no_scope = ctx.get("no_scope", False)

        alive = payload["alive"]
        scope_cats = payload["scope_cats"]
        scope_set = payload["scope_set"]
        _seven_sets = payload["seven_sets"]
        _scope_7_sets = payload["scope_7_sets"]  # noqa: F841 (kept for future use)
        _hated_by_map = payload["hated_by_map"]
        _loved_by_map = payload["loved_by_map"]
        self._hated_by_map = _hated_by_map
        self._loved_by_map = _loved_by_map

        (results, _cat_sub_counts, _all_scores_sorted,
         _all_scope_gene_risks, _all_scope_children, _max_7_count,
         _scope_stat_sums, _pair_risk_cache) = payload["scores"]
        self._scope_pair_risks = _pair_risk_cache
        _max_scope_gene_risk = max(_all_scope_gene_risks, default=0.0)

        def _children_in_scope(cat):
            return sum(1 for ch in cat.children if id(ch) in scope_set)

        # Capture current visible row order for stable re-sort
        _cat_id_map = {id(c): c for c in alive}
        _prev_order: dict[int, int] = {}
        for _r in range(self._score_table.rowCount()):
            _ni = self._score_table.item(_r, COL_NAME)
            if _ni is not None:
                _cid = _ni.data(Qt.UserRole + 1)
                if _cid in _cat_id_map:
                    _prev_order[_cid] = _r
        if _prev_order:
            alive.sort(key=lambda c: _prev_order.get(id(c), 999999))

        # Heatmap normalisation
        _is_heat = self._heatmap_on
        _heat_row = _is_heat and self._heat_algo == "row"
        _col_max_abs, _row_max_abs, _score_max_abs = compute_heatmap_norms(
            results, alive, _is_heat, self._heat_algo,
        )

        self._score_table.setSortingEnabled(False)
        self._score_table.setRowCount(len(alive))

        # Stat column coloring mode: rank-based per column when either stat
        # modifier toggle is active; legacy fixed-value scheme otherwise.
        # Ranks are over unique values so outliers only anchor the bright end
        # without compressing the colors of all other values.
        _stat_dynamic_mode = self._use_current_stats or self._add_mutation_stats
        if _stat_dynamic_mode:
            _stat_col_ranks: dict[str, dict[int, float]] = {}
            for _sn in _STAT_COL_NAMES:
                _col_vals = [
                    get_cat_stats(c, self._use_current_stats, self._add_mutation_stats).get(_sn, 0)
                    for c in alive
                ]
                _stat_col_ranks[_sn] = ChipColors.stat_col_ranks(_col_vals) if _col_vals else {}

        _detailed_scores_out: dict[int, float] = {}
        for row, cat in enumerate(alive):
            result = results[id(cat)]
            scope_gene_risk = result.scope_gene_risk
            ch_in_scope = _children_in_scope(cat)
            _sub_count = _cat_sub_counts.get(id(cat), 0)
            _has_sevens = bool(_seven_sets.get(id(cat), frozenset()))

            # ── Name ──
            name_item = QTableWidgetItem(cat.name)
            name_item.setData(Qt.UserRole + 1, id(cat))  # used to restore row order on recompute
            name_item.setTextAlignment(Qt.AlignLeft | Qt.AlignVCenter)
            name_item.setFlags(Qt.ItemIsEnabled | Qt.ItemIsSelectable)
            self._score_table.setItem(row, COL_NAME, name_item)

            # ── Location ──
            loc_text = self._room_display.get(cat.room, cat.room or "")
            _loc_color = _ROOM_STYLE.get(loc_text)
            loc_item = QTableWidgetItem(loc_text)
            loc_item.setForeground(QColor(_loc_color or CLR_VALUE_NEUTRAL))
            loc_item.setTextAlignment(Qt.AlignLeft | Qt.AlignVCenter)
            loc_item.setFlags(Qt.ItemIsEnabled | Qt.ItemIsSelectable)
            if id(cat) in scope_set:
                _lf = loc_item.font()
                _lf.setBold(True)
                loc_item.setFont(_lf)
            self._score_table.setItem(row, COL_LOC, loc_item)

            # ── Injuries ──
            _injuries = _cat_injuries(cat, self._stat_names)
            if _injuries:
                _inj_parts = []
                for _iname, _isn, _idelta in _injuries:
                    _inj_parts.append(f"{_isn} {_idelta:+d}")
                inj_item = QTableWidgetItem(", ".join(_inj_parts))
                inj_item.setForeground(QColor(CLR_UNDESIRABLE))
                inj_item.setData(Qt.UserRole, float(len(_injuries)))
            else:
                inj_item = QTableWidgetItem("-")
                inj_item.setForeground(QColor(CLR_TEXT_MUTED))
                inj_item.setData(Qt.UserRole, 0.0)
            inj_item.setTextAlignment(Qt.AlignLeft | Qt.AlignVCenter)
            inj_item.setFlags(Qt.ItemIsEnabled | Qt.ItemIsSelectable)
            self._score_table.setItem(row, COL_INJ, inj_item)

            # ── Stat columns ──
            _cat_stats = get_cat_stats(cat, self._use_current_stats, self._add_mutation_stats)
            for si, stat in enumerate(_STAT_COL_NAMES):
                val = _cat_stats.get(stat, 0)
                stat_item = _NumericSortItem(str(val))
                stat_item.setData(Qt.UserRole, float(val))
                stat_item.setTextAlignment(Qt.AlignCenter)
                stat_item.setFlags(Qt.ItemIsEnabled | Qt.ItemIsSelectable)
                if val >= 7:
                    # The seal: a 7 (or more) is gold on its faint gold ground.
                    _sb, _val_fg = _CHIP_SEAL
                elif _stat_dynamic_mode:
                    # Rank-based coloring: each value's color reflects its rank
                    # among unique values in this column, not its absolute distance
                    # from the column min/max.
                    _rank = _stat_col_ranks[stat].get(val, 0.0)
                    _sb, _val_fg = ChipColors.stat_ranked(_rank)
                else:
                    # The app's stat ramp: coloured text on the normal ground.
                    _val_fg = _t.stat_text_color(val).name()
                    _sb = _CHIP_NEUTRAL_FAINT[0]
                stat_item.setForeground(QColor(_val_fg))
                stat_item.setData(_CHIP_ROLE, [(str(val), _sb, _val_fg)])
                stat_item.setText("")
                self._score_table.setItem(row, _COL_STAT_START + si, stat_item)

            # ── Separator columns ──
            for _sep_ci in _SEP_COLS:
                _sep_item = QTableWidgetItem("")
                _sep_item.setFlags(Qt.ItemIsEnabled)  # not selectable, not editable
                _sep_item.setData(Qt.UserRole, 0.0)
                self._score_table.setItem(row, _sep_ci, _sep_item)

            # ── Score/value columns ──
            # sort_val is ALWAYS the score regardless of display mode so that
            # switching modes never changes the sort order.
            _cw = self._weights
            for ci, (hdr, keys) in enumerate(SCORE_COLUMNS):
                col_idx = _COL_SCORE_START + ci
                # Compute score (sort value) for this column - always used.
                score_val = sum(result.subtotals.get(k, 0.0) for k in keys)

                # Helper: score → display color
                def _score_color(v, pos=CLR_VALUE_POS, neg=CLR_VALUE_NEG):
                    return pos if v > 0 else neg if v < 0 else CLR_TEXT_COUNT

                # ── Love / Hate: combined scope + room chips ──
                if hdr in ("\U0001f497", "\U0001f4a5"):   # love, rivals
                    _is_love = hdr == "\U0001f497"
                    _rel_list = getattr(cat, 'lovers' if _is_love else 'haters', [])
                    _reverse_map = _loved_by_map if _is_love else _hated_by_map
                    _rb = _reverse_map.get(id(cat), [])
                    _own_set = {id(h) for h in _rel_list}
                    _cat_room = getattr(cat, 'room', None)

                    # Scope: in-scope matches (forward + reverse)
                    _scope_fwd = [c for c in _rel_list if id(c) in scope_set]
                    _scope_rev = [c for c in _rb
                                  if id(c) not in _own_set and id(c) in scope_set]
                    _all_scope = _scope_fwd + _scope_rev

                    # Room: same-room matches (forward + reverse)
                    _room_fwd = [c for c in _rel_list
                                 if _cat_room and getattr(c, 'room', None) == _cat_room]
                    _room_rev = [c for c in _rb
                                 if id(c) not in _own_set
                                 and _cat_room and getattr(c, 'room', None) == _cat_room]
                    _all_room = _room_fwd + _room_rev

                    _all_rels = _all_scope + _all_room
                    _do_vals = self._display_mode in ("values", "both")
                    _rel_item = _NumericSortItem("")
                    _rel_item.setData(Qt.UserRole, score_val)
                    _rel_item.setTextAlignment(self._score_col_alignment(col_idx))
                    _rel_item.setFlags(Qt.ItemIsEnabled | Qt.ItemIsSelectable)
                    if _do_vals:
                        _cbg, _cfg = _CHIP_LOVE if _is_love else _CHIP_HATE
                        _coutline = _CHIP_LOVE_OUTLINE if _is_love else _CHIP_HATE_OUTLINE
                        _rel_chips = (
                            [(_EMOJI_SCOPE, _cbg, _cfg, _coutline) for _ in _all_scope]
                            + [(_EMOJI_ROOM,  _cbg, _cfg, _coutline) for _ in _all_room]
                        )
                        if _rel_chips:
                            _rel_item.setData(_CHIP_ROLE, _rel_chips)
                        else:
                            _rel_item.setForeground(QColor(CLR_TEXT_COUNT))
                    else:
                        _color = _score_color(score_val)
                        _rel_item.setText(f"{score_val:+.1f}" if score_val != 0 else "")
                        _rel_item.setForeground(QColor(_color))
                    if self._display_mode == "both" and _all_rels and score_val != 0:
                        _rel_item.setData(_SCORE_SECONDARY_ROLE, f"{score_val:+.1f}")
                    # (hate/love details are shown in the main cat tooltip)
                    if _is_heat and score_val != 0:
                        _norm = _row_max_abs.get(id(cat), 1.0) if _heat_row else _col_max_abs.get(ci, 1.0)
                        _rel_item.setData(_HEATMAP_ROLE, score_val / _norm)
                    self._score_table.setItem(row, col_idx, _rel_item)
                    continue

                # ── Sexual column in value mode: show flag chip ──
                if hdr == "Sex" and self._display_mode in ("values", "both"):
                    _sex = getattr(cat, 'sexuality', 'straight') or 'straight'
                    _sx_item = _NumericSortItem("")
                    _sx_item.setData(Qt.UserRole, score_val)
                    _sx_item.setTextAlignment(self._score_col_alignment(col_idx))
                    _sx_item.setFlags(Qt.ItemIsEnabled | Qt.ItemIsSelectable)
                    if _sex != 'straight':
                        _gay_w = _cw.get("gay_pref", 0.0)
                        _bi_w  = _cw.get("bi_pref",  0.0)
                        _gay_clr, _bi_clr = ChipColors.paired_weights(_gay_w, _bi_w)
                        _sx_ind_clr = _gay_clr if _sex == 'gay' else _bi_clr
                        _sx_bg, _sx_fg = ChipColors.sex_indicator(_sx_ind_clr)
                        _sx_emoji = _SEX_EMOJI_GAY if _sex == 'gay' else _SEX_EMOJI_BI
                        # No preference expressed: a neutral chip.
                        if _sx_bg == CLR_TEXT_GRAYEDOUT:
                            _sx_bg, _sx_fg = _CHIP_NEUTRAL_STABLE
                        _sx_item.setData(_CHIP_ROLE, [(_sx_emoji, _sx_bg, _sx_fg)])
                    if self._display_mode == "both" and score_val != 0:
                        _sx_item.setData(_SCORE_SECONDARY_ROLE, f"{score_val:+.1f}")
                    if _is_heat and score_val != 0:
                        _norm = _row_max_abs.get(id(cat), 1.0) if _heat_row else _col_max_abs.get(ci, 1.0)
                        _sx_item.setData(_HEATMAP_ROLE, score_val / _norm)
                    self._score_table.setItem(row, col_idx, _sx_item)
                    continue

                _chips = []   # populated for Trait column in value mode
                _score_for_sub = score_val   # preserved for "both" secondary text
                if self._display_mode in ("values", "both"):
                    # ── Value / Both display mode ──
                    if hdr == "Sum":
                        s = sum(_cat_stats.values())
                        score_val = float(s)   # sort by raw sum, not score
                        _unique_scope_sums = sorted(set(_scope_stat_sums) | {s})
                        _n_sum_unique = len(_unique_scope_sums)
                        if _n_sum_unique <= 1:
                            _sum_t = 1.0
                        else:
                            _sum_t = _unique_scope_sums.index(s) / (_n_sum_unique - 1)
                        color = ColorUtils.lerp(_t.stat_text_color(1).name(), _t.stat_text_color(6).name(), _sum_t)
                        text = str(s)
                        # Rank-driven text colour on the plain ground when it
                        # scores; a neutral chip when it does not.
                        _chip_bg = (
                            _CHIP_NEUTRAL_FAINT[0]
                            if _score_for_sub != 0 else _CHIP_NEUTRAL_STABLE[0]
                        )
                        _chip_fg = color if _score_for_sub != 0 else _CHIP_NEUTRAL_STABLE[1]
                        _chips = [(text, _chip_bg, _chip_fg)]
                    elif hdr == "7rare":
                        # Chips: one per stat at 7, colored by rarity vs threshold
                        _cat_in_scope = id(cat) in scope_set
                        _thr = _cw.get("stat_7_threshold", 7.0)
                        for _sn in _STAT_COL_NAMES:
                            if _cat_stats.get(_sn) == 7:
                                _n_sc = sum(1 for _sc in scope_cats if get_cat_stats(_sc, self._use_current_stats, self._add_mutation_stats).get(_sn) == 7)
                                _n = _n_sc if _cat_in_scope else _n_sc + 1
                                _bg, _fg = ChipColors.rarity(_n, _thr)
                                _chips.append((_sn, _bg, _fg))
                        text = ""   # rendered by delegate
                        color = _score_color(score_val)
                    elif hdr == SCORE_HEADER_7_COUNT:
                        _stat_cnt_thr = int(round(_cw.get("stat_count_threshold", 7.0)))
                        count_7 = sum(1 for v in _cat_stats.values() if v >= _stat_cnt_thr)
                        w_7 = _cw.get(keys[0], 0.0)
                        color = ChipColors.sevens(count_7, _max_7_count, w_7 >= 0)
                        text = f"{count_7}x{_stat_cnt_thr}+"
                        _chip_bg = (
                            _CHIP_NEUTRAL_FAINT[0]
                            if _score_for_sub != 0 else _CHIP_NEUTRAL_STABLE[0]
                        )
                        _chip_fg = color if _score_for_sub != 0 else _CHIP_NEUTRAL_STABLE[1]
                        _chips = [(text, _chip_bg, _chip_fg)]
                    elif hdr == "Trait":
                        # Value mode: individual colored chips per rated trait
                        # Hide entirely when the trait weight is 0 (no scoring context)
                        _chips = []
                        if any(
                            _cw.get(_k, 0.0) != 0.0
                            for _k in ("trait_top_priority", "trait_desirable", "trait_undesirable")
                        ):
                            for _desc, _pts in result.breakdown:
                                if _desc.startswith(("Sole owner", "Top Priority (÷", "Desirable (÷", "Undesirable:")):
                                    _tname = _desc.split(": ", 1)[1]
                                    if _desc.startswith(("Sole owner (top priority)", "Top Priority (÷")):
                                        _bg, _fg = _CHIP_TOP_PRIORITY
                                    elif _pts > 0:
                                        _bg, _fg = _CHIP_DESIRABLE
                                    else:
                                        _bg, _fg = _CHIP_UNDESIRABLE
                                    _chips.append((_tname, _bg, _fg))
                        text = ""   # rendered by delegate
                        color = _score_color(score_val)
                    elif hdr == "Aggro":
                        _high_ag_w = _cw.get("high_aggression", 0.0)
                        _low_ag_w  = _cw.get("low_aggression",  0.0)
                        _high_ag_clr, _low_ag_clr = ChipColors.paired_weights(_high_ag_w, _low_ag_w)
                        a = cat.aggression
                        if a is None:
                            text, color = "?", CLR_TEXT_MUTED
                        elif a >= TRAIT_HIGH_THRESHOLD:
                            text, color = "High", _high_ag_clr
                        elif a < TRAIT_LOW_THRESHOLD:
                            text, color = "Low", _low_ag_clr
                        else:
                            text, color = "—", CLR_TEXT_GRAYEDOUT
                    elif hdr == "Gene":
                        if scope_gene_risk is None:
                            _chips = [("—", CLR_BG_SCORE_AREA, CLR_TEXT_GRAYEDOUT)]
                            text, color = "—", CLR_TEXT_GRAYEDOUT
                            score_val = 0.0
                        elif scope_gene_risk <= _cw.get("gene_risk_threshold", GENETIC_SAFE_RISK_FLOOR):
                            _safe_score = float(result.subtotals.get("zero_risk_bonus", 0.0))
                            _score_for_sub = _safe_score
                            score_val = _safe_score
                            _cbg, _cfg = ChipColors.from_score(_safe_score) if _safe_score != 0 else _CHIP_DESIRABLE
                            _chips = [("Safe", _cbg, _cfg)]
                            text, color = "", _cfg
                        else:
                            _risk_txt = f"R{int(round(scope_gene_risk))}"
                            _gene_clr = ChipColors.sevens(scope_gene_risk, _max_scope_gene_risk, False)
                            _cbg = ColorUtils.derive_chip_bg(_gene_clr, CLR_BG_SCORE_AREA)
                            _cfg = _gene_clr
                            _chips = [(_risk_txt, _cbg, _cfg)]
                            text, color = "", _cfg
                    elif hdr == "Gender":
                        gd = getattr(cat, 'gender_display', '?')
                        if gd in ('M', 'Male'):
                            _chips = [("M", *_CHIP_GENDER_MALE)]
                            text, color = "", CLR_GENDER_MALE
                        elif gd in ('F', 'Female'):
                            _chips = [("F", *_CHIP_GENDER_FEMALE)]
                            text, color = "", CLR_GENDER_FEMALE
                        else:
                            _cbg, _cfg = ChipColors.from_score(score_val) if score_val != 0 else _CHIP_GENDER_UNKNOWN
                            _chips = [("?", _cbg, _cfg)]
                            text, color = "", CLR_GENDER_UNKNOWN
                    elif hdr == "Lib":
                        lb = cat.libido
                        if lb is not None and lb >= TRAIT_HIGH_THRESHOLD:
                            _cbg, _cfg = ChipColors.from_score(score_val) if score_val != 0 else _CHIP_DIM
                            _chips = [("High", _cbg, _cfg)]
                            text, color = "", _cfg
                        elif lb is not None and lb < TRAIT_LOW_THRESHOLD:
                            _cbg, _cfg = ChipColors.from_score(score_val) if score_val != 0 else _CHIP_DIM
                            _chips = [("Low", _cbg, _cfg)]
                            text, color = "", _cfg
                        else:
                            text, color = "", CLR_TEXT_GRAYEDOUT
                    elif hdr == "Age":
                        age = getattr(cat, 'age', None)
                        if age is None:
                            text, color = "-", CLR_TEXT_MUTED
                        else:
                            _age_thr = int(round(_cw.get("age_threshold", 10.0)))
                            _over = age - _age_thr
                            if _over > 0:
                                _cbg, _cfg = _CHIP_AGE_WARN
                                _chips = [(str(age), _cbg, _cfg)]
                                text, color = "", _cfg
                            else:
                                _chips = [(str(age), *_CHIP_NEUTRAL_STABLE)]
                                text, color = "", CLR_VALUE_NEUTRAL
                        score_val = float(age) if age is not None else 0.0
                    elif hdr == "7sub":
                        if _sub_count > 0:
                            text, color = f"{_sub_count} above", CLR_NEUTRAL
                        elif _has_sevens:
                            # Distinguish unique 7-sets from cats with no 7s.
                            text, color = "0", CLR_DESIRABLE
                        else:
                            text, color = "", CLR_TEXT_MUTED
                    else:
                        text = f"{score_val:+.1f}" if score_val != 0 else ""
                        color = CLR_VALUE_NEUTRAL
                    sub_item = _NumericSortItem(text)
                    sub_item.setData(Qt.UserRole, score_val)
                    if _chips:
                        sub_item.setData(_CHIP_ROLE, _chips)
                    sub_item.setTextAlignment(self._score_col_alignment(col_idx))
                    sub_item.setForeground(QColor(color))
                    if self._display_mode == "both" and _score_for_sub != 0:
                        sub_item.setData(_SCORE_SECONDARY_ROLE, f"{_score_for_sub:+.1f}")
                    if _is_heat and _score_for_sub != 0:
                        _norm = _row_max_abs.get(id(cat), 1.0) if _heat_row else _col_max_abs.get(ci, 1.0)
                        sub_item.setData(_HEATMAP_ROLE, _score_for_sub / _norm)
                else:
                    # ── Score display mode: always show numeric score ──
                    if hdr == SCORE_HEADER_7_COUNT:
                        _stat_cnt_thr = int(round(_cw.get("stat_count_threshold", 7.0)))
                        count_7 = sum(1 for v in _cat_stats.values() if v >= _stat_cnt_thr)
                        w_7 = _cw.get(keys[0], 0.0)
                        color = ChipColors.sevens(count_7, _max_7_count, w_7 >= 0)
                    elif hdr == "Aggro":
                        _hi, _lo = ChipColors.paired_weights(
                            _cw.get("high_aggression", 0.0), _cw.get("low_aggression", 0.0))
                        a = cat.aggression
                        if a is None:       color = CLR_TEXT_MUTED
                        elif a >= TRAIT_HIGH_THRESHOLD: color = _hi
                        elif a < TRAIT_LOW_THRESHOLD:   color = _lo
                        else:               color = CLR_VALUE_NEUTRAL
                    elif hdr == "Lib":
                        _hi, _lo = ChipColors.paired_weights(
                            _cw.get("high_libido", 0.0), _cw.get("low_libido", 0.0))
                        lb = cat.libido
                        if lb is None:      color = CLR_TEXT_MUTED
                        elif lb >= TRAIT_HIGH_THRESHOLD: color = _hi
                        elif lb < TRAIT_LOW_THRESHOLD:   color = _lo
                        else:               color = CLR_VALUE_NEUTRAL
                    elif hdr == "Sex":
                        _gay_clr, _bi_clr = ChipColors.paired_weights(
                            _cw.get("gay_pref", 0.0), _cw.get("bi_pref", 0.0))
                        _sex = getattr(cat, 'sexuality', 'straight') or 'straight'
                        if _sex == 'gay':   color = _gay_clr
                        elif _sex == 'bi':  color = _bi_clr
                        else:               color = CLR_TEXT_COUNT
                    else:
                        color = _score_color(score_val)
                    text = f"{score_val:+.1f}" if score_val != 0 else ""
                    sub_item = _NumericSortItem(text)
                    sub_item.setData(Qt.UserRole, score_val)
                    sub_item.setTextAlignment(self._score_col_alignment(col_idx))
                    sub_item.setForeground(QColor(color))
                    if _is_heat and score_val != 0:
                        _norm = _row_max_abs.get(id(cat), 1.0) if _heat_row else _col_max_abs.get(ci, 1.0)
                        sub_item.setData(_HEATMAP_ROLE, score_val / _norm)
                sub_item.setFlags(Qt.ItemIsEnabled | Qt.ItemIsSelectable)
                self._score_table.setItem(row, col_idx, sub_item)

            # ── Complex Weight evaluation (must precede total score) ──────────
            _enabled_cws = [cw for cw in self._complex_weights if cw.enabled]
            _cw_matches: list = []
            _cw_delta_total = 0.0
            if _enabled_cws:
                _cat_traits = build_cat_trait_set(cat)
                _cw_matches = compute_cw_matches(
                    _enabled_cws, cat,
                    cat_stats=_cat_stats,
                    cat_traits=_cat_traits,
                    scope_gene_risk=scope_gene_risk,
                    total_score=result.total,  # pre-CW score avoids circularity
                )
                _cw_delta_total = sum(d for matched, d in _cw_matches if matched)
            _adjusted_total = result.total + _cw_delta_total
            _detailed_scores_out[id(cat)] = float(_adjusted_total)

            # ── Total score ──
            score_item = _NumericSortItem(f"{_adjusted_total:+.1f}")
            score_item.setData(Qt.UserRole, _adjusted_total)
            score_item.setTextAlignment(Qt.AlignCenter)
            _sc_total = len(_all_scores_sorted)
            if _sc_total > 0:
                _sc_rank = sum(1 for v in _all_scores_sorted if v <= _adjusted_total)
                _sc_pct = _sc_rank / _sc_total * 100
                if _sc_pct >= 75:
                    _sc_color = CLR_DESIRABLE
                elif _sc_pct >= 50:
                    _sc_color = _t.T1
                elif _sc_pct >= 25:
                    _sc_color = CLR_NEUTRAL
                else:
                    _sc_color = CLR_UNDESIRABLE
            else:
                _sc_color = CLR_VALUE_NEUTRAL
            score_item.setForeground(QColor(_sc_color))
            score_item.setFlags(Qt.ItemIsEnabled | Qt.ItemIsSelectable)
            if self._heatmap_on and _adjusted_total != 0:
                score_item.setData(_HEATMAP_ROLE, _adjusted_total / _score_max_abs)
            self._score_table.setItem(row, COL_SCORE, score_item)

            # ── Complex Weight columns ────────────────────────────────────────
            for _cwi, (matched, delta) in enumerate(_cw_matches):
                cw_col = COL_CW_SECTION_START + _cwi
                cw_item = _NumericSortItem("")
                cw_item.setFlags(Qt.ItemIsEnabled | Qt.ItemIsSelectable)
                cw_item.setData(Qt.UserRole, delta if matched else 0.0)
                cw_item.setTextAlignment(Qt.AlignCenter)
                if matched:
                    if self._display_mode == "score":
                        _sign = "+" if delta >= 0 else ""
                        cw_item.setText(f"{_sign}{delta:.1f}")
                        _c = CLR_VALUE_POS if delta > 0 else CLR_VALUE_NEG if delta < 0 else CLR_VALUE_NEUTRAL
                        cw_item.setForeground(QColor(_c))
                    elif self._display_mode == "values":
                        cw_item.setData(_CHIP_ROLE, [(_CW_CHIP_STAR, _CW_CHIP_BG, _CW_CHIP_FG)])
                    else:  # "both"
                        cw_item.setData(_CHIP_ROLE, [(_CW_CHIP_STAR, _CW_CHIP_BG, _CW_CHIP_FG)])
                        if delta != 0:
                            _sign = "+" if delta >= 0 else ""
                            cw_item.setData(_SCORE_SECONDARY_ROLE, f"{_sign}{delta:.1f}")
                self._score_table.setItem(row, cw_col, cw_item)

            # ── No-scope override: replace all score columns with N/A ──
            if _no_scope:
                for _ci in range(len(SCORE_COLUMNS)):
                    _it = _NumericSortItem("N/A")
                    _it.setData(Qt.UserRole, -999.0)
                    _it.setTextAlignment(Qt.AlignCenter)
                    _it.setForeground(QColor(CLR_TEXT_COUNT))
                    _it.setFlags(Qt.ItemIsEnabled | Qt.ItemIsSelectable)
                    self._score_table.setItem(row, _COL_SCORE_START + _ci, _it)
                _sc_it = _NumericSortItem("N/A")
                _sc_it.setData(Qt.UserRole, -999.0)
                _sc_it.setTextAlignment(Qt.AlignCenter)
                _sc_it.setForeground(QColor(CLR_TEXT_COUNT))
                _sc_it.setFlags(Qt.ItemIsEnabled | Qt.ItemIsSelectable)
                self._score_table.setItem(row, COL_SCORE, _sc_it)

            # ── Tooltip ──
            _cw_tooltip_items = [
                (_enabled_cws[i].name, delta)
                for i, (matched, delta) in enumerate(_cw_matches)
                if matched
            ]
            tooltip = self._build_cat_tooltip(cat, result, scope_cats,
                                              cw_items=_cw_tooltip_items,
                                              cw_delta_total=_cw_delta_total)
            for col in range(self._score_table.columnCount()):
                item = self._score_table.item(row, col)
                if item:
                    item.setToolTip(tooltip)
            self._score_table.setRowHeight(row, 36 if self._display_mode == "both" else 22)

        try:
            from mewgenics.utils.thresholds import _set_detailed_scores
            _set_detailed_scores(_detailed_scores_out)
        except Exception:
            log_suppressed()
        try:
            self.detailed_scores_updated.emit()
        except Exception:
            log_suppressed()
        self._finalize_recompute(alive, results, _children_in_scope, _restore_name)
