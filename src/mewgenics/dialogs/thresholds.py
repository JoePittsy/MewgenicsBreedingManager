"""ThresholdPreferencesDialog: donation / exceptional threshold preferences."""

from __future__ import annotations

from PySide6.QtWidgets import (
    QDialog, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QGridLayout, QSpinBox, QDoubleSpinBox,
    QCheckBox, QComboBox,
)

from mewgenics.utils.localization import _tr
from mewgenics.utils.thresholds import (
    _normalize_threshold_preferences, _load_threshold_preferences, _effective_thresholds_for_cats,
)
from save_parser import Cat


class ThresholdPreferencesDialog(QDialog):
    def __init__(self, parent=None, prefs: dict | None = None, cats: list[Cat] | None = None):
        super().__init__(parent)
        self.setModal(True)
        self.setWindowTitle(_tr("thresholds.title", default="Donation / Exceptional Thresholds"))
        self.setMinimumWidth(520)
        self.setStyleSheet(
            "QDialog { background:#100e0b; }"
            "QLabel { color:#cfc6b4; }"
            "QPushButton { background:#1c1914; color:#a0968a; border:1px solid #2c2821; "
            "border-radius:4px; padding:6px 12px; font-size:11px; }"
            "QPushButton:hover { background:#2c2821; color:#efe8d9; }"
            "QCheckBox { color:#efe8d9; }"
            "QSpinBox, QDoubleSpinBox { background:#100e0b; color:#efe8d9; border:1px solid #2c2821; "
            "border-radius:4px; padding:3px 6px; }"
        )

        self._cats = list(cats or [])
        self._prefs = _normalize_threshold_preferences(prefs or _load_threshold_preferences())

        root = QVBoxLayout(self)
        root.setContentsMargins(16, 16, 16, 16)
        root.setSpacing(12)

        desc = QLabel(_tr(
            "thresholds.description",
            default="Edit the donation and exceptional thresholds used by the sidebar filters."
        ))
        desc.setWordWrap(True)
        desc.setStyleSheet("font-size:12px; color:#a0968a;")
        root.addWidget(desc)

        grid = QGridLayout()
        grid.setHorizontalSpacing(10)
        grid.setVerticalSpacing(8)

        self._score_source_combo = QComboBox()
        self._score_source_combo.addItem(
            _tr("thresholds.source.base_sum", default="Base stat sum"), "base_sum"
        )
        self._score_source_combo.addItem(
            _tr("thresholds.source.detailed", default="Detailed Scoring total"), "detailed"
        )
        current_source = str(self._prefs.get("score_source", "base_sum"))
        idx = self._score_source_combo.findData(current_source)
        if idx >= 0:
            self._score_source_combo.setCurrentIndex(idx)
        self._score_source_combo.setToolTip(_tr(
            "thresholds.source.tooltip",
            default=(
                "Base stat sum compares raw base-stat totals against the "
                "integer thresholds below.  Detailed Scoring uses the latest "
                "total produced by the Detailed Scoring view — open that view "
                "at least once per save so the cache is populated."
            ),
        ))
        self._score_source_combo.currentIndexChanged.connect(self._update_preview)

        self._exceptional_spin = QSpinBox()
        self._exceptional_spin.setRange(0, 999)
        self._exceptional_spin.setValue(self._prefs["exceptional_sum_threshold"])
        self._exceptional_spin.valueChanged.connect(self._update_preview)

        self._donation_spin = QSpinBox()
        self._donation_spin.setRange(0, 999)
        self._donation_spin.setValue(self._prefs["donation_sum_threshold"])
        self._donation_spin.valueChanged.connect(self._update_preview)

        self._top_stat_spin = QSpinBox()
        self._top_stat_spin.setRange(0, 20)
        self._top_stat_spin.setValue(self._prefs["donation_max_top_stat"])
        self._top_stat_spin.valueChanged.connect(self._update_preview)

        self._detailed_exceptional_spin = QDoubleSpinBox()
        self._detailed_exceptional_spin.setRange(-999.0, 999.0)
        self._detailed_exceptional_spin.setDecimals(1)
        self._detailed_exceptional_spin.setSingleStep(1.0)
        self._detailed_exceptional_spin.setValue(float(self._prefs.get("detailed_exceptional_threshold", 20.0)))
        self._detailed_exceptional_spin.valueChanged.connect(self._update_preview)

        self._detailed_donation_spin = QDoubleSpinBox()
        self._detailed_donation_spin.setRange(-999.0, 999.0)
        self._detailed_donation_spin.setDecimals(1)
        self._detailed_donation_spin.setSingleStep(1.0)
        self._detailed_donation_spin.setValue(float(self._prefs.get("detailed_donation_threshold", -5.0)))
        self._detailed_donation_spin.valueChanged.connect(self._update_preview)

        self._planner_trait_check = QCheckBox(_tr(
            "thresholds.planner_trait_toggle",
            default="Count cats missing selected mutation/ability traits as donation candidates",
        ))
        self._planner_trait_check.setChecked(bool(self._prefs["donation_missing_planner_traits"]))
        self._planner_trait_check.setToolTip(_tr(
            "thresholds.planner_trait_toggle.tooltip",
            default="When enabled, cats that do not carry any selected mutation or ability traits will count as donation candidates.",
        ))
        self._planner_trait_check.toggled.connect(self._update_preview)

        self._adaptive_check = QCheckBox(_tr(
            "thresholds.adaptive_toggle",
            default="Adjust thresholds from the living-cat average",
        ))
        self._adaptive_check.setChecked(self._prefs["adaptive_enabled"])
        self._adaptive_check.toggled.connect(self._update_preview)

        self._reference_spin = QDoubleSpinBox()
        self._reference_spin.setRange(0.0, 99.0)
        self._reference_spin.setDecimals(1)
        self._reference_spin.setSingleStep(0.5)
        self._reference_spin.setValue(float(self._prefs["adaptive_reference_avg_sum"]))
        self._reference_spin.valueChanged.connect(self._update_preview)

        self._curve_spin = QDoubleSpinBox()
        self._curve_spin.setRange(0.0, 5.0)
        self._curve_spin.setDecimals(2)
        self._curve_spin.setSingleStep(0.1)
        self._curve_spin.setValue(float(self._prefs["adaptive_curve_strength"]))
        self._curve_spin.valueChanged.connect(self._update_preview)

        self._source_label = QLabel(_tr("thresholds.source", default="Score source"))
        grid.addWidget(self._source_label, 0, 0)
        grid.addWidget(self._score_source_combo, 0, 1)
        self._base_exc_label = QLabel(_tr("thresholds.exceptional", default="Exceptional threshold"))
        grid.addWidget(self._base_exc_label, 1, 0)
        grid.addWidget(self._exceptional_spin, 1, 1)
        self._base_don_label = QLabel(_tr("thresholds.donation", default="Donation threshold"))
        grid.addWidget(self._base_don_label, 2, 0)
        grid.addWidget(self._donation_spin, 2, 1)
        self._base_top_label = QLabel(_tr("thresholds.donation_top_stat", default="Donation max top stat"))
        grid.addWidget(self._base_top_label, 3, 0)
        grid.addWidget(self._top_stat_spin, 3, 1)
        self._detailed_exc_label = QLabel(_tr(
            "thresholds.detailed_exceptional", default="Exceptional detailed score"
        ))
        grid.addWidget(self._detailed_exc_label, 4, 0)
        grid.addWidget(self._detailed_exceptional_spin, 4, 1)
        self._detailed_don_label = QLabel(_tr(
            "thresholds.detailed_donation", default="Donation detailed score"
        ))
        grid.addWidget(self._detailed_don_label, 5, 0)
        grid.addWidget(self._detailed_donation_spin, 5, 1)
        grid.addWidget(self._planner_trait_check, 6, 0, 1, 2)
        grid.addWidget(self._adaptive_check, 7, 0, 1, 2)
        grid.addWidget(QLabel(_tr("thresholds.reference_average", default="Reference living average")), 8, 0)
        grid.addWidget(self._reference_spin, 8, 1)
        grid.addWidget(QLabel(_tr("thresholds.curve_strength", default="Curve strength")), 9, 0)
        grid.addWidget(self._curve_spin, 9, 1)
        root.addLayout(grid)

        self._current_avg_label = QLabel()
        self._current_avg_label.setWordWrap(True)
        self._current_avg_label.setStyleSheet("color:#82a9c8;")
        root.addWidget(self._current_avg_label)

        self._preview_label = QLabel()
        self._preview_label.setWordWrap(True)
        self._preview_label.setStyleSheet("color:#efe8d9; font-weight:bold;")
        root.addWidget(self._preview_label)

        button_row = QHBoxLayout()
        button_row.addStretch(1)
        cancel_btn = QPushButton(_tr("common.cancel", default="Cancel"))
        cancel_btn.clicked.connect(self.reject)
        ok_btn = QPushButton(_tr("common.ok", default="OK"))
        ok_btn.clicked.connect(self.accept)
        button_row.addWidget(cancel_btn)
        button_row.addWidget(ok_btn)
        root.addLayout(button_row)

        self._adaptive_check.toggled.connect(self._update_adaptive_controls)
        self._score_source_combo.currentIndexChanged.connect(self._update_source_visibility)
        self._update_adaptive_controls(self._adaptive_check.isChecked())
        self._update_source_visibility()
        self._update_preview()

    def _update_adaptive_controls(self, enabled: bool):
        self._reference_spin.setEnabled(enabled)
        self._curve_spin.setEnabled(enabled)

    def _update_source_visibility(self, *_args):
        source = str(self._score_source_combo.currentData() or "base_sum")
        use_detailed = source == "detailed"
        for widget in (self._base_exc_label, self._exceptional_spin,
                       self._base_don_label, self._donation_spin,
                       self._base_top_label, self._top_stat_spin):
            widget.setVisible(not use_detailed)
        for widget in (self._detailed_exc_label, self._detailed_exceptional_spin,
                       self._detailed_don_label, self._detailed_donation_spin):
            widget.setVisible(use_detailed)

    def _sync_exceptional_floor(self):
        if self._exceptional_spin.value() < self._donation_spin.value():
            self._exceptional_spin.blockSignals(True)
            try:
                self._exceptional_spin.setValue(self._donation_spin.value())
            finally:
                self._exceptional_spin.blockSignals(False)

    def _collect_preferences(self) -> dict:
        return {
            "exceptional_sum_threshold": int(self._exceptional_spin.value()),
            "donation_sum_threshold": int(self._donation_spin.value()),
            "donation_max_top_stat": int(self._top_stat_spin.value()),
            "donation_missing_planner_traits": bool(self._planner_trait_check.isChecked()),
            "adaptive_enabled": bool(self._adaptive_check.isChecked()),
            "adaptive_reference_avg_sum": float(self._reference_spin.value()),
            "adaptive_curve_strength": float(self._curve_spin.value()),
            "score_source": str(self._score_source_combo.currentData() or "base_sum"),
            "detailed_exceptional_threshold": float(self._detailed_exceptional_spin.value()),
            "detailed_donation_threshold": float(self._detailed_donation_spin.value()),
        }

    def _update_preview(self, *_args):
        self._sync_exceptional_floor()
        prefs = _normalize_threshold_preferences(self._collect_preferences())
        exceptional, donation, top_stat, avg_sum = _effective_thresholds_for_cats(prefs, self._cats)
        if prefs.get("score_source") == "detailed":
            det_exc = prefs["detailed_exceptional_threshold"]
            det_don = prefs["detailed_donation_threshold"]
            preview_text = _tr(
                "thresholds.preview_detailed",
                default="Detailed Scoring: Exceptional >= {exc:+.1f}, Donation <= {don:+.1f}",
                exc=det_exc,
                don=det_don,
            )
            from mewgenics.utils.thresholds import _detailed_scores_ready
            if not _detailed_scores_ready():
                preview_text += _tr(
                    "thresholds.preview_detailed.cache_missing",
                    default=" — open the Detailed Scoring view to populate the cache; base-sum is used until then.",
                )
            self._preview_label.setText(preview_text)
            if self._cats:
                self._current_avg_label.setText(
                    _tr(
                        "thresholds.current_average",
                        default="Living cats average base sum: {avg:.1f}",
                        avg=avg_sum,
                    )
                )
            else:
                self._current_avg_label.setText("")
            return
        if self._cats:
            self._current_avg_label.setText(
                _tr(
                    "thresholds.current_average",
                    default="Living cats average base sum: {avg:.1f}",
                    avg=avg_sum,
                )
            )
        else:
            self._current_avg_label.setText(
                _tr(
                    "thresholds.no_save_preview",
                    default="Load a save to preview the curve; the values below will still be saved.",
                )
            )
        if prefs["adaptive_enabled"] and self._cats:
            preview_text = _tr(
                "thresholds.preview",
                default="Effective now: Exceptional >= {exceptional}, Donation <= {donation}, Donation top stat <= {top_stat}",
                exceptional=exceptional,
                donation=donation,
                top_stat=top_stat,
            )
        elif prefs["adaptive_enabled"]:
            preview_text = _tr(
                "thresholds.preview_no_save",
                default="Adaptive mode is on, but there is no save loaded yet.",
            )
        else:
            preview_text = _tr(
                "thresholds.preview_fixed",
                default="Fixed thresholds: Exceptional >= {exceptional}, Donation <= {donation}, Donation top stat <= {top_stat}",
                exceptional=exceptional,
                donation=donation,
                top_stat=top_stat,
            )
        if prefs.get("donation_missing_planner_traits"):
            preview_text += _tr(
                "thresholds.preview.planner_trait_note",
                default=" Cats missing the selected mutation/ability traits will count as donation candidates if they are still under the stat floor.",
            )
        self._preview_label.setText(preview_text)

    def preferences(self) -> dict:
        return _normalize_threshold_preferences(self._collect_preferences())
