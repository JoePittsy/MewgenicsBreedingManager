"""MainWindow mixin: Accessibility presets, roster display modes, zoom/font size and retranslation."""
import os
from PySide6.QtWidgets import QApplication
from PySide6.QtCore import Qt, QSize
from PySide6.QtGui import QFont
from mewgenics.constants import COL_NAME, COL_ABIL, COL_MUTS, _ZOOM_MIN, _ZOOM_MAX, _ZOOM_STEP
from mewgenics.utils.config import (
    _set_zoom_percent, _set_font_size_offset_config, _set_accessibility_preset,
    _set_total_stats_display, _set_stat_icon_mode, _set_roster_visual_mode,
)
from mewgenics.utils.localization import (
    _SUPPORTED_LANGUAGES, COLUMNS, _set_saved_language, _set_current_language,
    _current_language, _tr, _language_label, _font_size_offset_label,
    _refresh_localized_constants,
)
from mewgenics.theme import app_stylesheet
from mewgenics.utils.styling import (
    _ACCESSIBILITY_MIN_FONT_PX, _ACCESSIBILITY_MIN_FONT_PT, _apply_font_offset_to_tree,
    _high_contrast_stylesheet,
)
from mewgenics.models.cat_table_model import clear_cat_sprite_cache, clear_mutation_part_cache


class AppearanceMixin:
    """Accessibility presets, roster display modes, zoom/font size and retranslation."""

    def _font_scale_and_offset_px(self) -> tuple[float, int]:
        """UI zoom as a multiplier, and the font-size offset (pt) in pixels (1pt ~ 1.33px)."""
        scale = getattr(self, "_zoom_percent", 100) / 100.0
        offset_px = round(getattr(self, "_font_size_offset", 0) * 1.333)
        return scale, offset_px

    def _compose_app_stylesheet(self, preset: str) -> str:
        """The themed app stylesheet at the current zoom/font size, plus the preset overlay."""
        scale, offset_px = self._font_scale_and_offset_px()
        if preset == "High Contrast":
            return _high_contrast_stylesheet(scale, offset_px)
        if not getattr(self, "_default_app_stylesheet", ""):
            # No theme was applied at startup (e.g. tests): keep Qt's defaults.
            return ""
        return app_stylesheet(scale, offset_px)

    def _apply_accessibility_style(self, preset: str):
        app = QApplication.instance()
        sheet = self._compose_app_stylesheet(preset)
        if app.styleSheet() != sheet:
            app.setStyleSheet(sheet)

    def _refresh_accessibility_action_checks(self):
        for name, action in getattr(self, "_accessibility_actions", {}).items():
            action.blockSignals(True)
            try:
                action.setChecked(name == self._accessibility_preset)
            finally:
                action.blockSignals(False)

    def _apply_accessibility_preset(self, preset_name: str, persist: bool = True):
        presets = {
            "Default": {"zoom": 100, "font": 0},
            "Comfort": {"zoom": 110, "font": 2},
            "High Contrast": {"zoom": 100, "font": 1},
            "Large Table": {"zoom": 100, "font": 3},
        }
        preset_name = preset_name if preset_name in presets else "Default"
        self._accessibility_preset = preset_name
        self._apply_accessibility_style(preset_name)
        preset = presets[preset_name]
        if persist:
            _set_accessibility_preset(preset_name)
            self._set_zoom(preset["zoom"])
            self._set_font_size_offset(preset["font"])
        self._refresh_accessibility_action_checks()

    def _toggle_total_stats_display(self, checked: bool):
        enabled = bool(checked)
        _set_total_stats_display(enabled)
        if hasattr(self, "_source_model"):
            self._source_model.set_show_total_stats(enabled)
        self._update_header(self._current_room_key())
        self.statusBar().showMessage(
            _tr("status.total_stats_display", default="Roster total-stat display {state}", state=_tr("common.on", default="on") if enabled else _tr("common.off", default="off"))
        )

    def _toggle_stat_icon_mode(self, checked: bool):
        enabled = bool(checked)
        _set_stat_icon_mode(enabled)
        if hasattr(self, "_source_model"):
            self._source_model.set_show_stat_icons(enabled)
        if self._detail and self._detail.current_cats:
            self._detail.refresh()
        self.statusBar().showMessage(
            _tr("status.stat_icons_display", default="Roster stat icons {state}", state=_tr("common.on", default="on") if enabled else _tr("common.off", default="off"))
        )

    # Row height (px) used when roster visual mode is on. Chosen to be
    # roughly 2.25x the default compact row height so sprites and ability
    # icons are large enough to read at a glance.
    _VISUAL_ROW_HEIGHT = 70
    _VISUAL_SPRITE_SIZE = 62
    _VISUAL_ABIL_COL_WIDTH = 360
    _VISUAL_MUTS_COL_WIDTH = 300
    _VISUAL_NAME_COL_WIDTH = 240

    def _toggle_roster_visual_mode(self, checked: bool):
        enabled = bool(checked)
        _set_roster_visual_mode(enabled)
        self._apply_roster_visual_mode(enabled)
        self.statusBar().showMessage(
            _tr(
                "status.roster_visual_mode",
                default="Roster visual mode {state}",
                state=_tr("common.on", default="on") if enabled else _tr("common.off", default="off"),
            )
        )

    def _apply_roster_visual_mode(self, enabled: bool):
        """Push visual-mode state into the model, row height, and columns."""
        if not hasattr(self, "_source_model"):
            return
        self._source_model.set_visual_mode(enabled, sprite_size=self._VISUAL_SPRITE_SIZE)
        if hasattr(self, "_table"):
            vh = self._table.verticalHeader()
            if enabled:
                vh.setDefaultSectionSize(self._scaled(self._VISUAL_ROW_HEIGHT))
                self._table.setIconSize(QSize(self._VISUAL_SPRITE_SIZE, self._VISUAL_SPRITE_SIZE))
                # Widen name / abilities / mutations so icons have room.
                self._table.setColumnWidth(COL_NAME, max(self._table.columnWidth(COL_NAME), self._VISUAL_NAME_COL_WIDTH))
                self._table.setColumnWidth(COL_ABIL, max(self._table.columnWidth(COL_ABIL), self._VISUAL_ABIL_COL_WIDTH))
                self._table.setColumnWidth(COL_MUTS, max(self._table.columnWidth(COL_MUTS), self._VISUAL_MUTS_COL_WIDTH))
            else:
                vh.setDefaultSectionSize(self._scaled(24))
                self._table.setIconSize(QSize(16, 16))
                # Restore column widths to their base defaults.
                if hasattr(self, "_base_col_widths"):
                    for col in (COL_NAME, COL_ABIL, COL_MUTS):
                        if col in self._base_col_widths:
                            self._table.setColumnWidth(col, self._base_col_widths[col])
            self._source_model.invalidate_cache()
            self._table.viewport().update()
        clear_cat_sprite_cache()
        clear_mutation_part_cache()

    def _retranslate_ui(self):
        current_room_key = next((key for key, btn in self._room_btns.items() if btn is self._active_btn), None)
        if getattr(self, "_detail", None) is not None:
            self._detail.clear_cache()
        _refresh_localized_constants()
        self._build_menu()
        if getattr(self, "_fight_club_layout_active", False):
            if current_room_key == "__fight_club__":
                self._apply_fight_club_layout(True, force=True)
            else:
                self._apply_fight_club_layout(False, force=True)
        self._filters_section_label.setText(_tr("sidebar.section.filters"))
        if hasattr(self, "_sorting_section_label"):
            self._sorting_section_label.setText(_tr("sidebar.section.cat_sorting", default="CAT SCORING"))
        self._breeding_section_label.setText(_tr("sidebar.section.breeding"))
        self._info_section_label.setText(_tr("sidebar.section.info"))
        self._rooms_section_label.setText(_tr("sidebar.section.rooms"))
        self._other_section_label.setText(_tr("sidebar.section.other"))
        self._reload_btn.setText(_tr("sidebar.button.reload"))
        self._save_lbl.setText(os.path.basename(self._current_save) if self._current_save else _tr("sidebar.no_save_loaded"))
        self._search.setPlaceholderText(_tr("header.search_placeholder"))
        self._fight_club_abilities_filter.setPlaceholderText(_tr("header.filter.abilities", default="Abilities"))
        self._fight_club_mutations_filter.setPlaceholderText(_tr("header.filter.mutations", default="Mutations"))
        self._loading_label.setText(_tr("loading.save_file"))
        self._cache_progress.setFormat(_tr("loading.cache.computing"))
        self._refresh_filter_button_counts()
        self._rebuild_room_buttons(self._cats)
        if current_room_key in self._room_btns:
            self._active_btn = self._room_btns[current_room_key]
            self._active_btn.setChecked(True)
        self._update_header(current_room_key)
        self._update_count()
        self._refresh_bulk_view_buttons()
        if hasattr(self, "_source_model") and self._source_model is not None:
            self._source_model.invalidate_cache()
            self._source_model.headerDataChanged.emit(Qt.Horizontal, 0, len(COLUMNS) - 1)
            self._table.viewport().update()
        if self._safe_breeding_view is not None:
            self._safe_breeding_view.retranslate_ui()
        if self._breeding_partners_view is not None:
            self._breeding_partners_view.retranslate_ui()
        if self._room_optimizer_view is not None:
            self._room_optimizer_view.retranslate_ui()
        if self._perfect_planner_view is not None:
            self._perfect_planner_view.retranslate_ui()
        if hasattr(self, "_mutation_planner_view") and self._mutation_planner_view is not None:
            self._mutation_planner_view.retranslate_ui()
        if self._calibration_view is not None:
            self._calibration_view.retranslate_ui()
        if self._furniture_view is not None:
            self._furniture_view.retranslate_ui()
        if hasattr(self, "_thresholds_action"):
            self._thresholds_action.setText(_tr("menu.settings.thresholds", default="Donation / Exceptional Thresholds…"))
        if hasattr(self, "_optimizer_search_settings_action"):
            self._optimizer_search_settings_action.setText(
                _tr("menu.settings.optimizer_search_settings", default="Optimizer Search Settings…")
            )
        if hasattr(self, "_reset_ui_settings_action"):
            self._reset_ui_settings_action.setText(_tr("menu.settings.reset_ui_defaults"))
        if hasattr(self, "_room_optimizer_auto_recalc_action"):
            self._room_optimizer_auto_recalc_action.setText(_tr("menu.settings.room_optimizer_auto_recalc", default="Auto Recalculate Room Optimizer"))
        if hasattr(self, "_manual_scoring_auto_calc_action"):
            self._manual_scoring_auto_calc_action.setText(_tr("menu.settings.manual_scoring_auto_calc", default="Auto Recalculate Manual Scoring"))

    def _change_language(self, language: str):
        if language not in _SUPPORTED_LANGUAGES or language == _current_language():
            return
        _set_saved_language(language)
        _set_current_language(language)
        self._retranslate_ui()
        current_title = _language_label(language)
        self.setWindowTitle(_tr("app.title_with_save", name=os.path.basename(self._current_save)) if self._current_save else _tr("app.title"))
        self.statusBar().showMessage(_tr("status.language_changed", language=current_title))

    # ── UI zoom ───────────────────────────────────────────────────────────

    def _scaled(self, value: int) -> int:
        return max(1, round(value * (self._zoom_percent / 100.0)))

    def _update_zoom_info_action(self):
        if hasattr(self, "_zoom_info_action"):
            self._zoom_info_action.setText(_tr("menu.settings.zoom_info", percent=self._zoom_percent))

    def _set_zoom(self, percent: int):
        clamped = max(_ZOOM_MIN, min(_ZOOM_MAX, int(percent)))
        if clamped == self._zoom_percent:
            return
        self._zoom_percent = clamped
        _set_zoom_percent(clamped)
        self._apply_zoom()
        self._update_zoom_info_action()
        self.statusBar().showMessage(_tr("status.zoom_changed", default="UI zoom set to {percent}%", percent=self._zoom_percent))

    def _change_zoom(self, direction: int):
        self._set_zoom(self._zoom_percent + (direction * _ZOOM_STEP))

    def _reset_zoom(self):
        self._set_zoom(100)

    def _change_font_size(self, direction: int):
        self._set_font_size_offset(self._font_size_offset + direction)

    def _set_font_size_offset(self, offset: int):
        clamped = max(-6, min(12, offset))
        if clamped == self._font_size_offset:
            return
        self._font_size_offset = clamped
        _set_font_size_offset_config(clamped)
        self._apply_zoom()
        self._update_font_size_info_action()
        label = _font_size_offset_label(clamped)
        self.statusBar().showMessage(_tr("status.font_size_offset", default="Font size offset: {label}", label=label))

    def _update_font_size_info_action(self):
        if hasattr(self, "_font_size_info_action"):
            off = self._font_size_offset
            label = _font_size_offset_label(off)
            self._font_size_info_action.setText(_tr("menu.settings.font_size_info", label=label))

    def _apply_zoom(self):
        app = QApplication.instance()
        font = QFont(self._base_font)
        base_pt = self._base_font.pointSizeF()
        if base_pt > 0:
            zoomed_pt = base_pt * (self._zoom_percent / 100.0) + self._font_size_offset
            font.setPointSizeF(max(_ACCESSIBILITY_MIN_FONT_PT, zoomed_pt))
        elif self._base_font.pixelSize() > 0:
            font.setPixelSize(max(_ACCESSIBILITY_MIN_FONT_PX, self._scaled(self._base_font.pixelSize()) + self._font_size_offset))
        app.setFont(font)

        if hasattr(self, "_sidebar"):
            self._sidebar.setFixedWidth(self._scaled(self._base_sidebar_width))
        if hasattr(self, "_header"):
            self._header.setFixedHeight(self._scaled(self._base_header_height))
        if hasattr(self, "_search"):
            self._search.setFixedWidth(self._scaled(self._base_search_width))
        if hasattr(self, "_table"):
            for col, width in self._base_col_widths.items():
                self._table.setColumnWidth(col, self._scaled(width))
            # Row height depends on visual vs compact mode. Re-apply the
            # mode so widths/height stay correct after a zoom change.
            if getattr(self, "_source_model", None) is not None and self._source_model.visual_mode():
                self._apply_roster_visual_mode(True)
            else:
                self._table.verticalHeader().setDefaultSectionSize(self._scaled(24))

        # The app stylesheet sets font sizes per role, which overrides
        # app.setFont(); rebuild it at the new zoom and font offset.
        self._apply_accessibility_style(getattr(self, "_accessibility_preset", "Default"))
        # Scale any remaining per-widget `font-size:Npx` values the same way.
        scale, offset_px = self._font_scale_and_offset_px()
        _apply_font_offset_to_tree(self, offset_px, scale)
        if getattr(self, "_detail", None) is not None:
            # Cached panels are detached from the window and missed the font pass.
            self._detail.clear_cache()
