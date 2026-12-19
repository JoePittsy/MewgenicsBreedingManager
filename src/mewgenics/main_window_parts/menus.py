"""MainWindow mixin: Menu bar, settings/locations dialogs, startup dialogs, default-save and export actions."""
import os
from PySide6.QtWidgets import QVBoxLayout, QPushButton, QLabel, QFileDialog, QDialog, QMessageBox
from PySide6.QtCore import Qt, QTimer
from PySide6.QtGui import QAction, QActionGroup, QKeySequence
from save_parser import STAT_NAMES
from mewgenics.constants import _NAME_STYLE, _META_STYLE
from mewgenics.utils.paths import APPDATA_SAVE_DIR, APP_VERSION
from mewgenics.utils.config import (
    _save_root_dir, _saved_default_save, _set_default_save, _set_save_dir, find_save_files,
    _saved_room_optimizer_auto_recalc, _set_room_optimizer_auto_recalc,
    _saved_manual_scoring_auto_calc, _set_manual_scoring_auto_calc, _saved_last_seen_version,
    _set_last_seen_version, _saved_show_getting_started_prompt,
    _set_show_getting_started_prompt, _saved_total_stats_display, _saved_stat_icon_mode,
    _saved_roster_visual_mode, _gpak_search_start_dir,
)
from mewgenics.utils.localization import (
    _SUPPORTED_LANGUAGES, _current_language, _tr, _language_label,
)
from mewgenics.utils.tags import _cat_tags
from mewgenics.utils.thresholds import _load_threshold_preferences, _save_threshold_preferences
from mewgenics.utils.optimizer_settings import (
    _load_optimizer_search_settings, _save_optimizer_search_settings,
)
from mewgenics.utils.calibration import _trait_label_from_value
from mewgenics.utils.game_data import _set_gpak_path, get_gpak_path
from mewgenics.dialogs import (
    ThresholdPreferencesDialog, SharedOptimizerSearchSettingsDialog, AboutDialog,
    GettingStartedPromptDialog, OnboardingDialog, WhatsNewDialog,
)


class MenusMixin:
    """Menu bar, settings/locations dialogs, startup dialogs, default-save and export actions."""

    # ── Menu ──────────────────────────────────────────────────────────────

    def _build_menu(self):
        self.menuBar().clear()
        fm = self.menuBar().addMenu(_tr("menu.file"))

        oa = QAction(_tr("menu.file.open_save"), self)
        oa.setShortcut("Ctrl+O")
        oa.triggered.connect(self._open_file)
        fm.addAction(oa)

        # Recent Saves submenu
        self._recent_saves_menu = fm.addMenu(_tr("menu.file.recent_saves"))
        self._recent_save_actions: list[QAction] = []
        self._refresh_recent_save_actions()

        fm.addSeparator()

        # Default Save submenu
        self._default_save_menu = fm.addMenu(_tr("menu.file.default_save"))
        self._set_default_save_action = QAction(_tr("menu.file.default_save.set_current"), self)
        self._set_default_save_action.triggered.connect(self._set_current_as_default)
        self._set_default_save_action.setEnabled(False)
        self._default_save_menu.addAction(self._set_default_save_action)

        self._clear_default_save_action = QAction(_tr("menu.file.default_save.clear"), self)
        self._clear_default_save_action.triggered.connect(self._clear_default_save)
        self._clear_default_save_action.setEnabled(False)
        self._default_save_menu.addAction(self._clear_default_save_action)

        fm.addSeparator()

        ra = QAction(_tr("menu.file.reload"), self)
        ra.setShortcut("F5")
        ra.triggered.connect(self._reload)
        fm.addAction(ra)

        recalc = QAction(_tr("menu.file.recalculate_breeding_data"), self)
        recalc.setShortcut("Ctrl+F5")
        recalc.setToolTip(_tr("menu.file.recalculate_breeding_data.tooltip"))
        recalc.triggered.connect(lambda: self._start_breeding_cache(self._cats, force_full=True) if self._cats else None)
        fm.addAction(recalc)

        clear_cache = QAction(_tr("menu.file.clear_breeding_cache"), self)
        clear_cache.setToolTip(_tr("menu.file.clear_breeding_cache.tooltip"))
        clear_cache.triggered.connect(self._clear_breeding_cache)
        fm.addAction(clear_cache)

        fm.addSeparator()

        export_action = QAction(_tr("menu.file.export_cats", default="Export Cats…"), self)
        export_action.setShortcut("Ctrl+E")
        export_action.triggered.connect(self._export_cats)
        fm.addAction(export_action)

        fm.addSeparator()

        exit_action = QAction(_tr("menu.file.exit"), self)
        exit_action.setShortcut("Alt+F4")
        exit_action.triggered.connect(self.close)
        fm.addAction(exit_action)

        # ── View menu ─────────────────────────────────────────────────────
        vm = self.menuBar().addMenu(_tr("menu.view", default="View"))

        self._lineage_action = QAction(_tr("menu.settings.show_lineage"), self)
        self._lineage_action.setCheckable(True)
        self._lineage_action.setChecked(self._show_lineage)
        self._lineage_action.triggered.connect(self._toggle_lineage)
        vm.addAction(self._lineage_action)

        self._room_optimizer_auto_recalc_action = QAction(_tr("menu.settings.room_optimizer_auto_recalc", default="Auto Recalculate Room Optimizer"), self)
        self._room_optimizer_auto_recalc_action.setCheckable(True)
        self._room_optimizer_auto_recalc_action.setChecked(_saved_room_optimizer_auto_recalc())
        self._room_optimizer_auto_recalc_action.toggled.connect(self._toggle_room_optimizer_auto_recalc)
        vm.addAction(self._room_optimizer_auto_recalc_action)

        self._manual_scoring_auto_calc_action = QAction(_tr("menu.settings.manual_scoring_auto_calc", default="Auto Recalculate Manual Scoring"), self)
        self._manual_scoring_auto_calc_action.setCheckable(True)
        self._manual_scoring_auto_calc_action.setChecked(_saved_manual_scoring_auto_calc())
        self._manual_scoring_auto_calc_action.toggled.connect(self._toggle_manual_scoring_auto_calc)
        vm.addAction(self._manual_scoring_auto_calc_action)

        vm.addSeparator()

        self._roster_display_menu = vm.addMenu(_tr("menu.settings.roster_display", default="Roster Display"))
        self._total_stats_action = QAction(_tr("menu.settings.show_total_stats", default="Show Total Stats"), self)
        self._total_stats_action.setCheckable(True)
        self._total_stats_action.setShortcut("Ctrl+T")
        self._total_stats_action.setChecked(_saved_total_stats_display())
        self._total_stats_action.triggered.connect(self._toggle_total_stats_display)
        self._roster_display_menu.addAction(self._total_stats_action)

        self._stat_icons_action = QAction(_tr("menu.settings.show_stat_icons", default="Stat Icons"), self)
        self._stat_icons_action.setCheckable(True)
        self._stat_icons_action.setChecked(_saved_stat_icon_mode())
        self._stat_icons_action.triggered.connect(self._toggle_stat_icon_mode)
        self._roster_display_menu.addAction(self._stat_icons_action)

        self._visual_mode_action = QAction(
            _tr("menu.settings.roster_visual_mode", default="Visual Mode (larger rows, sprites & icons)"),
            self,
        )
        self._visual_mode_action.setCheckable(True)
        self._visual_mode_action.setChecked(_saved_roster_visual_mode())
        self._visual_mode_action.triggered.connect(self._toggle_roster_visual_mode)
        self._roster_display_menu.addAction(self._visual_mode_action)

        vm.addSeparator()

        zoom_in = QAction(_tr("menu.settings.zoom_in"), self)
        zoom_in_keys = QKeySequence.keyBindings(QKeySequence.StandardKey.ZoomIn)
        if not zoom_in_keys:
            zoom_in_keys = []
        for seq in (QKeySequence("Ctrl+="), QKeySequence("Ctrl++")):
            if seq not in zoom_in_keys:
                zoom_in_keys.append(seq)
        zoom_in.setShortcuts(zoom_in_keys)
        zoom_in.triggered.connect(lambda: self._change_zoom(+1))
        vm.addAction(zoom_in)

        zoom_out = QAction(_tr("menu.settings.zoom_out"), self)
        zoom_out_keys = QKeySequence.keyBindings(QKeySequence.StandardKey.ZoomOut)
        if not zoom_out_keys:
            zoom_out_keys = []
        if QKeySequence("Ctrl+-") not in zoom_out_keys:
            zoom_out_keys.append(QKeySequence("Ctrl+-"))
        zoom_out.setShortcuts(zoom_out_keys)
        zoom_out.triggered.connect(lambda: self._change_zoom(-1))
        vm.addAction(zoom_out)

        zoom_reset = QAction(_tr("menu.settings.reset_zoom"), self)
        zoom_reset.setShortcut("Ctrl+0")
        zoom_reset.triggered.connect(self._reset_zoom)
        vm.addAction(zoom_reset)

        self._zoom_info_action = QAction("", self)
        self._zoom_info_action.setEnabled(False)
        vm.addAction(self._zoom_info_action)
        self._update_zoom_info_action()

        vm.addSeparator()

        fs_in = QAction(_tr("menu.settings.increase_font_size"), self)
        fs_in.setShortcut("Ctrl+]")
        fs_in.triggered.connect(lambda: self._change_font_size(+1))
        vm.addAction(fs_in)

        fs_out = QAction(_tr("menu.settings.decrease_font_size"), self)
        fs_out.setShortcut("Ctrl+[")
        fs_out.triggered.connect(lambda: self._change_font_size(-1))
        vm.addAction(fs_out)

        fs_reset = QAction(_tr("menu.settings.reset_font_size"), self)
        fs_reset.setShortcut("Ctrl+\\")
        fs_reset.triggered.connect(lambda: self._set_font_size_offset(0))
        vm.addAction(fs_reset)

        self._font_size_info_action = QAction("", self)
        self._font_size_info_action.setEnabled(False)
        vm.addAction(self._font_size_info_action)
        self._update_font_size_info_action()

        vm.addSeparator()

        self._accessibility_menu = vm.addMenu(_tr("menu.settings.accessibility", default="Accessibility"))
        self._accessibility_group = QActionGroup(self)
        self._accessibility_group.setExclusive(True)
        self._accessibility_actions: dict[str, QAction] = {}
        for preset in ("Default", "Comfort", "High Contrast", "Large Table"):
            action = QAction(preset, self)
            action.setCheckable(True)
            action.setChecked(preset == self._accessibility_preset)
            action.triggered.connect(lambda checked=False, name=preset: self._apply_accessibility_preset(name))
            self._accessibility_group.addAction(action)
            self._accessibility_menu.addAction(action)
            self._accessibility_actions[preset] = action

        vm.addSeparator()

        self._reset_ui_settings_action = QAction(_tr("menu.settings.reset_ui_defaults"), self)
        self._reset_ui_settings_action.triggered.connect(self._reset_ui_settings_to_defaults)
        vm.addAction(self._reset_ui_settings_action)

        # ── Settings menu ────────────────────────────────────────────────
        sm = self.menuBar().addMenu(_tr("menu.settings"))

        locations_action = QAction(_tr("menu.settings.locations"), self)
        locations_action.triggered.connect(self._open_locations_dialog)
        sm.addAction(locations_action)

        self._thresholds_action = QAction(_tr("menu.settings.thresholds", default="Donation / Exceptional Thresholds…"), self)
        self._thresholds_action.triggered.connect(self._open_threshold_preferences_dialog)
        sm.addAction(self._thresholds_action)

        self._optimizer_search_settings_action = QAction(
            _tr("menu.settings.optimizer_search_settings", default="Optimizer Search Settings…"),
            self,
        )
        self._optimizer_search_settings_action.triggered.connect(self._open_optimizer_search_settings_dialog)
        sm.addAction(self._optimizer_search_settings_action)

        sm.addSeparator()

        self._language_menu = sm.addMenu(_tr("language.menu"))
        self._language_group = QActionGroup(self)
        self._language_group.setExclusive(True)
        for language in _SUPPORTED_LANGUAGES:
            action = QAction(_language_label(language), self)
            action.setCheckable(True)
            action.setChecked(language == _current_language())
            action.triggered.connect(lambda checked=False, lang=language: self._change_language(lang))
            self._language_group.addAction(action)
            self._language_menu.addAction(action)

        hm = self.menuBar().addMenu(_tr("menu.help", default="Help"))
        self._getting_started_action = QAction(_tr("menu.help.getting_started", default="Getting Started"), self)
        self._getting_started_action.triggered.connect(self._show_onboarding_dialog)
        hm.addAction(self._getting_started_action)

        self._whats_new_action = QAction(_tr("menu.help.whats_new", default="What's New"), self)
        self._whats_new_action.triggered.connect(self._show_whats_new_dialog)
        hm.addAction(self._whats_new_action)

        hm.addSeparator()
        self._about_action = QAction(_tr("menu.help.about", default="About"), self)
        self._about_action.triggered.connect(self._show_about_dialog)
        hm.addAction(self._about_action)

    def _refresh_recent_save_actions(self):
        if not hasattr(self, "_recent_saves_menu"):
            return
        self._recent_saves_menu.clear()
        self._recent_save_actions = []

        saves = find_save_files()
        if not saves:
            action = QAction(_tr("menu.file.no_saves_found", path=_save_root_dir()), self)
            action.setEnabled(False)
            self._recent_saves_menu.addAction(action)
            self._recent_save_actions.append(action)
            return

        for path in saves[:10]:
            action = QAction(os.path.basename(path), self)
            action.setToolTip(path)
            action.triggered.connect(lambda _, p=path: self.load_save(p))
            self._recent_saves_menu.addAction(action)
            self._recent_save_actions.append(action)

    def _open_locations_dialog(self):
        dlg = QDialog(self)
        dlg.setWindowTitle(_tr("dialog.locations.title"))
        dlg.setModal(True)
        layout = QVBoxLayout(dlg)
        layout.setContentsMargins(14, 14, 14, 14)
        layout.setSpacing(10)

        game_title = QLabel(_tr("dialog.locations.game_install"))
        game_title.setStyleSheet(_NAME_STYLE)
        game_path_label = QLabel()
        game_path_label.setWordWrap(True)
        game_path_label.setStyleSheet(_META_STYLE)

        save_title = QLabel(_tr("dialog.locations.save_root"))
        save_title.setStyleSheet(_NAME_STYLE)
        save_path_label = QLabel()
        save_path_label.setWordWrap(True)
        save_path_label.setStyleSheet(_META_STYLE)

        note_label = QLabel(_tr("dialog.locations.note", path=APPDATA_SAVE_DIR))
        note_label.setWordWrap(True)
        note_label.setStyleSheet(_META_STYLE)

        def _refresh_labels():
            game_path_label.setText(get_gpak_path() or _tr("common.not_found"))
            save_path_label.setText(_save_root_dir())

        def _choose_game_dir():
            start_dir = os.path.dirname(get_gpak_path()) if get_gpak_path() else _gpak_search_start_dir()
            chosen_dir = QFileDialog.getExistingDirectory(
                dlg,
                _tr("dialog.locations.select_game_folder"),
                start_dir,
            )
            if not chosen_dir:
                return
            gpak_path = os.path.join(chosen_dir, "resources.gpak")
            if not os.path.exists(gpak_path):
                QMessageBox.warning(
                    dlg,
                    _tr("dialog.locations.resources_not_found.title"),
                    _tr("dialog.locations.resources_not_found.body"),
                )
                return
            _set_gpak_path(gpak_path)
            _refresh_labels()
            if self._current_save:
                self.load_save(self._current_save)
            self.statusBar().showMessage(_tr("status.using_game_data", path=gpak_path))

        def _choose_save_dir():
            chosen_dir = QFileDialog.getExistingDirectory(
                dlg,
                _tr("dialog.locations.select_save_root"),
                _save_root_dir(),
            )
            if not chosen_dir:
                return
            _set_save_dir(chosen_dir)
            _refresh_labels()
            self._refresh_recent_save_actions()
            self.statusBar().showMessage(_tr("status.using_save_root", path=chosen_dir))

        game_btn = QPushButton(_tr("dialog.locations.change_game_folder"))
        game_btn.clicked.connect(_choose_game_dir)
        save_btn = QPushButton(_tr("dialog.locations.change_save_root"))
        save_btn.clicked.connect(_choose_save_dir)

        layout.addWidget(game_title)
        layout.addWidget(game_path_label)
        layout.addWidget(game_btn)
        layout.addSpacing(8)
        layout.addWidget(save_title)
        layout.addWidget(save_path_label)
        layout.addWidget(save_btn)
        layout.addSpacing(8)
        layout.addWidget(note_label)

        close_btn = QPushButton(_tr("common.close"))
        close_btn.clicked.connect(dlg.accept)
        layout.addWidget(close_btn, alignment=Qt.AlignRight)

        _refresh_labels()
        dlg.resize(640, 260)
        dlg.exec()

    def _open_threshold_preferences_dialog(self):
        dlg = ThresholdPreferencesDialog(self, _load_threshold_preferences(), self._cats)
        if dlg.exec() != QDialog.Accepted:
            return
        prefs = dlg.preferences()
        _save_threshold_preferences(prefs)
        self._refresh_threshold_runtime(self._cats)
        room_key = None
        if self._active_btn is not None:
            for key, btn in self._room_btns.items():
                if btn is self._active_btn:
                    room_key = key
                    break
        self._refresh_threshold_sensitive_ui(room_key)
        self.statusBar().showMessage(
            _tr("status.thresholds_saved", default="Threshold preferences saved")
        )

    def _open_optimizer_search_settings_dialog(self):
        dlg = SharedOptimizerSearchSettingsDialog(self, _load_optimizer_search_settings())
        if dlg.exec() != QDialog.Accepted:
            return
        settings = dlg.preferences()
        _save_optimizer_search_settings(settings)
        self.statusBar().showMessage(
            _tr("status.optimizer_search_settings_saved", default="Optimizer search settings saved")
        )

    def _show_about_dialog(self):
        AboutDialog(self).exec()

    def _show_whats_new_dialog(self, mark_seen: bool = True):
        dlg = WhatsNewDialog(self, APP_VERSION)
        dlg.exec()
        if mark_seen:
            _set_last_seen_version(APP_VERSION)

    def _show_onboarding_dialog(self, mark_seen: bool = False):
        OnboardingDialog(self).exec()
        if mark_seen:
            _set_last_seen_version(APP_VERSION)

    def _show_getting_started_prompt(self):
        dlg = GettingStartedPromptDialog(self)
        if dlg.exec() != QDialog.Accepted:
            return
        if dlg.choice == GettingStartedPromptDialog.ALWAYS_SKIP:
            _set_show_getting_started_prompt(False)
            return
        if dlg.choice == GettingStartedPromptDialog.OPEN_GUIDE:
            self._show_onboarding_dialog(mark_seen=True)

    def _maybe_show_startup_dialogs(self):
        if self._startup_dialogs_shown:
            return
        self._startup_dialogs_shown = True
        last_seen = _saved_last_seen_version()
        if last_seen != APP_VERSION:
            self._show_whats_new_dialog(mark_seen=True)
        if _saved_show_getting_started_prompt(True):
            self._show_getting_started_prompt()

    def _on_startup_save_load_finished_for_dialogs(self):
        # Run once on the next idle tick so the splash close + window paint
        # both finish before the modal prompt blocks the event loop.
        try:
            self.startup_save_load_finished.disconnect(
                self._on_startup_save_load_finished_for_dialogs
            )
        except (TypeError, RuntimeError):
            pass
        QTimer.singleShot(0, self._maybe_show_startup_dialogs)

    def _update_default_save_menu(self):
        """Update the enabled state of default save menu items."""
        has_save = self._current_save is not None
        default_save = _saved_default_save()
        is_current_default = has_save and default_save == self._current_save

        self._set_default_save_action.setEnabled(has_save and not is_current_default)
        self._clear_default_save_action.setEnabled(has_save and is_current_default)

    def _set_current_as_default(self):
        """Set the current save file as the default."""
        if self._current_save:
            _set_default_save(self._current_save)
            name = os.path.basename(self._current_save)
            self.statusBar().showMessage(_tr("status.default_save_set", default="Default save set to: {name}", name=name))
            self._update_default_save_menu()

    def _clear_default_save(self):
        """Clear the default save setting."""
        _set_default_save(None)
        self.statusBar().showMessage(_tr("status.default_save_cleared", default="Default save cleared"))
        self._update_default_save_menu()

    def _toggle_room_optimizer_auto_recalc(self, checked: bool):
        _set_room_optimizer_auto_recalc(bool(checked))
        if self._room_optimizer_view is not None and hasattr(self._room_optimizer_view, "set_auto_recalculate"):
            self._room_optimizer_view.set_auto_recalculate(bool(checked))

    def _toggle_manual_scoring_auto_calc(self, checked: bool):
        _set_manual_scoring_auto_calc(bool(checked))
        if self._manual_scoring_view is not None and hasattr(self._manual_scoring_view, "set_auto_recalculate"):
            self._manual_scoring_view.set_auto_recalculate(bool(checked))

    def _export_cats(self):
        if not self._cats:
            QMessageBox.information(self, _tr("export.title", default="Export"), _tr("export.no_save", default="No save loaded."))
            return

        base = os.path.splitext(self._current_save)[0] if self._current_save else "cats"
        path, _ = QFileDialog.getSaveFileName(
            self, _tr("export.dialog_title", default="Export Cats"),
            base,
            "CSV (*.csv);;Excel (*.xlsx)"
        )
        if not path:
            return

        base_stat_headers  = ["Base " + s for s in STAT_NAMES]
        actual_stat_headers = ["Actual " + s for s in STAT_NAMES]
        headers = (
            ["Name", "Status", "Room", "Age", "Gender", "Sexuality", "Generation", "Class"]
            + base_stat_headers + ["Base Sum"]
            + actual_stat_headers + ["Actual Sum"]
            + ["Abilities", "Passive Abilities", "Mutations", "Disorders", "Defects",
               "Aggression", "Libido", "Inbreeding",
               "Pinned", "Blacklisted", "Must Breed", "Tags",
               "Lovers", "Haters", "Parent A", "Parent B"]
        )

        def _trait(val, field):
            if val is None:
                return ""
            return _trait_label_from_value(field, val)

        def _names(cats):
            return "; ".join(c.name for c in (cats or []) if c is not None)

        rows = []
        for cat in self._cats:
            base_vals   = [cat.base_stats.get(s, 0) for s in STAT_NAMES]
            actual_vals = [cat.total_stats.get(s, 0) for s in STAT_NAMES]
            row = (
                [
                    cat.name,
                    cat.status or "",
                    cat.room_display,
                    str(cat.age) if cat.age is not None else "",
                    cat.gender or "",
                    cat.sexuality or "",
                    str(cat.generation),
                    getattr(cat, "cat_class", "") or "",
                ]
                + [str(v) for v in base_vals] + [str(sum(base_vals))]
                + [str(v) for v in actual_vals] + [str(sum(actual_vals))]
                + [
                    "; ".join(cat.abilities or []),
                    "; ".join(getattr(cat, "passive_abilities", []) or []),
                    "; ".join(cat.mutations or []),
                    "; ".join(getattr(cat, "disorders", []) or []),
                    "; ".join(getattr(cat, "defects", []) or []),
                    _trait(cat.aggression, "aggression"),
                    _trait(cat.libido, "libido"),
                    _trait(cat.inbredness, "inbredness"),
                    "Yes" if getattr(cat, "is_pinned", False) else "No",
                    "Yes" if getattr(cat, "is_blacklisted", False) else "No",
                    "Yes" if getattr(cat, "must_breed", False) else "No",
                    "; ".join(_cat_tags(cat) or []),
                    _names(getattr(cat, "lovers", [])),
                    _names(getattr(cat, "haters", [])),
                    cat.parent_a.name if cat.parent_a else "",
                    cat.parent_b.name if cat.parent_b else "",
                ]
            )
            rows.append(row)

        ext = os.path.splitext(path)[1].lower()

        if ext == ".xlsx":
            try:
                import openpyxl
                from openpyxl.styles import Font
            except ImportError:
                QMessageBox.critical(self, _tr("export.title", default="Export"), "openpyxl is not installed. Install it with: pip install openpyxl")
                return
            wb = openpyxl.Workbook()
            ws = wb.active
            ws.title = "Cats"
            ws.append(headers)
            for cell in ws[1]:
                cell.font = Font(bold=True)
            for row in rows:
                ws.append(row)
            wb.save(path)
        else:
            if not path.lower().endswith(".csv"):
                path += ".csv"
            import csv
            with open(path, "w", newline="", encoding="utf-8") as f:
                writer = csv.writer(f)
                writer.writerow(headers)
                writer.writerows(rows)

        QMessageBox.information(self, _tr("export.title", default="Export"), f"Exported {len(rows)} cats to:\n{path}")
