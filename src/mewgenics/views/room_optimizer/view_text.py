"""RoomOptimizerView mixin: Translatable text (retranslate_ui) and the setup guide HTML."""

import html

from mewgenics.utils.localization import _tr


class _RoomOptimizerTextMixin:
    """Translatable text (retranslate_ui) and the setup guide HTML."""

    def _build_setup_info_html(self) -> str:
        def row(title: str, body: str) -> str:
            return (
                "<tr>"
                f"<td>{html.escape(title)}</td>"
                f"<td>{html.escape(body)}</td>"
                "</tr>"
            )

        entries = [
            row(
                _tr("room_optimizer.min_stats"),
                "Filter out cats below this base-stat total.",
            ),
            row(
                _tr("room_optimizer.max_risk"),
                "Set the highest inbreeding risk the optimizer will allow.",
            ),
            row(
                _tr("room_optimizer.import_planner", default="Import Mutation Planner"),
                "Load traits from the breeding planner before you optimize.",
            ),
            row(
                _tr("room_optimizer.optimize_btn"),
                "Run the optimizer once using the current room and scoring settings.",
            ),
            row(
                _tr("room_optimizer.more_depth_calculation", default="More Depth Calculation"),
                "Run a slower simulated-annealing search for a deeper pass. Available in both Pair Quality and Family Separation modes.",
            ),
            row(
                _tr("menu.settings.optimizer_search_settings", default="Optimizer Search Settings"),
                "Open Settings to adjust the shared temperature and neighbor sampling values used by both planners.",
            ),
            row(
                "Optimizer Mode",
                "Switch between Pair Quality and Family Separation scoring.",
            ),
            row(
                _tr("room_optimizer.toggle.minimize_variance"),
                "Favor more even room pair counts. Only meaningful in Pair Quality mode.",
            ),
            row(
                _tr("room_optimizer.toggle.avoid_lovers"),
                "Keep mutual lovers in the same room.",
            ),
            row(
                _tr("room_optimizer.toggle.prefer_low_aggression"),
                "Prefer cats with lower aggression scores.",
            ),
            row(
                _tr("room_optimizer.toggle.prefer_high_libido"),
                "Prefer cats with higher libido scores.",
            ),
            row(
                _tr("room_optimizer.toggle.maximize_throughput"),
                "Favor layouts with the most simultaneous valid pairs.",
            ),
        ]
        return (
            "<style>"
            "table { border-collapse: collapse; width: 100%; }"
            "th, td { border: 1px solid #6d3b23; padding: 4px 8px; vertical-align: top; }"
            "th { background: #1c1914; color: #b9d0e2; text-align: left; }"
            "td { color: #efe8d9; }"
            "td:first-child { width: 34%; font-weight: bold; color: #efe8d9; white-space: nowrap; }"
            "td:last-child { width: 66%; }"
            "</style>"
            "<table>"
            "<thead><tr><th>Optimizer options</th><th>Description</th></tr></thead>"
            "<tbody>"
            f"{''.join(entries)}"
            "</tbody></table>"
        )

    def retranslate_ui(self):
        self._title.setText(_tr("room_optimizer.title"))
        self._summary.setText(_tr("room_optimizer.summary_empty"))
        self._min_stats_label.setText(_tr("room_optimizer.min_stats"))
        self._min_stats_input.setPlaceholderText(_tr("room_optimizer.placeholder.min_stats"))
        self._max_risk_label.setText(_tr("room_optimizer.max_risk"))
        self._max_risk_input.setPlaceholderText(_tr("room_optimizer.placeholder.max_risk"))
        self._min_stats_label.setToolTip(_tr("room_optimizer.min_stats_tooltip", default="Minimum base-stat total a cat must meet to be considered."))
        self._min_stats_input.setToolTip(_tr("room_optimizer.min_stats_tooltip", default="Minimum base-stat total a cat must meet to be considered."))
        self._max_risk_label.setToolTip(_tr("room_optimizer.max_risk_tooltip", default="Highest inbreeding risk percentage the optimizer will accept."))
        self._max_risk_input.setToolTip(_tr("room_optimizer.max_risk_tooltip", default="Highest inbreeding risk percentage the optimizer will accept."))
        self._optimize_btn.setToolTip(
            _tr(
                "room_optimizer.optimize_btn_tooltip",
                default="Run the optimizer once using the current room and scoring settings.",
            )
        )
        self._optimize_btn.setText(_tr("room_optimizer.optimize_btn"))
        self._cancel_btn.setText(_tr("room_optimizer.cancel_btn", default="Cancel"))
        self._set_mode_button_text(self._mode_toggle_btn.isChecked())
        self._set_toggle_button_label(self._deep_optimize_btn, "room_optimizer.toggle.use_sa")
        self._deep_optimize_btn.setEnabled(True)
        self._deep_optimize_btn.setToolTip(
            _tr("room_optimizer.more_depth_tooltip", default="Use simulated annealing for a slower, deeper search.")
        )
        self._minimize_variance_checkbox.setEnabled(not self._mode_toggle_btn.isChecked())
        self._minimize_variance_checkbox.setToolTip(
            "" if not self._mode_toggle_btn.isChecked() else _tr("room_optimizer.tooltip.variance")
        )
        self._maximize_throughput_checkbox.setEnabled(not self._mode_toggle_btn.isChecked())
        if self._planner_mode_profiles_total_traits(self._planner_mode_profiles) > 0 and self._planner_view is not None:
            self._import_from_planner()
        else:
            self._import_planner_btn.setText(_tr("room_optimizer.import_none", default="No Mutations Imported"))
            self._import_planner_btn.setToolTip(self._import_planner_button_tooltip())
            self._style_import_planner_button(self._import_planner_btn, active=False)
        # Refresh toggle button labels
        self._set_toggle_button_label(self._minimize_variance_checkbox, "room_optimizer.toggle.minimize_variance")
        self._set_toggle_button_label(self._avoid_lovers_checkbox, "room_optimizer.toggle.avoid_lovers")
        self._set_toggle_button_label(self._prefer_low_aggression_checkbox, "room_optimizer.toggle.prefer_low_aggression")
        self._set_toggle_button_label(self._prefer_high_libido_checkbox, "room_optimizer.toggle.prefer_high_libido")
        self._set_toggle_button_label(self._maximize_throughput_checkbox, "room_optimizer.toggle.maximize_throughput")
        self._maximize_throughput_checkbox.setToolTip(_tr("room_optimizer.tooltip.maximize_throughput"))
        if hasattr(self, "_ignore_stat_priority_checkbox"):
            self._set_toggle_button_label(self._ignore_stat_priority_checkbox, "room_optimizer.toggle.ignore_stat_priority")
            self._ignore_stat_priority_checkbox.setToolTip(
                _tr(
                    "room_optimizer.tooltip.ignore_stat_priority",
                    default="Disable class stat prioritization when scoring pairs. Use this when chasing all-7 stat lines.",
                )
            )
        if hasattr(self, "_send_kittens_checkbox"):
            self._set_toggle_button_label(self._send_kittens_checkbox, "room_optimizer.toggle.send_kittens_to_fallback")
            self._send_kittens_checkbox.setToolTip(
                _tr(
                    "room_optimizer.tooltip.send_kittens_to_fallback",
                    default="Route kittens (age 0-1) to fallback rooms since they can't breed yet. Eternal-youth cats are unaffected.",
                )
            )
        if hasattr(self, "_avoid_trait_loss_checkbox"):
            self._set_toggle_button_label(self._avoid_trait_loss_checkbox, "room_optimizer.toggle.avoid_trait_loss")
            self._avoid_trait_loss_checkbox.setToolTip(
                _tr(
                    "room_optimizer.tooltip.avoid_trait_loss",
                    default="Avoid placing cats with desired mutations into high-Evolution rooms, and cats with desired disorders into high-Health rooms (those effects can strip the traits).",
                )
            )
        if hasattr(self, "_shared_search_note"):
            self._shared_search_note.setText(_tr(
                "menu.settings.optimizer_search_settings.summary",
                default="Shared annealing settings live in Settings and apply to both planners.",
            ))
        self._import_planner_btn.setToolTip(self._import_planner_button_tooltip())
        self._setup_info_title.setText(_tr("room_optimizer.setup_info.title", default="Optimizer Setup Guide"))
        self._setup_info_subtitle.setText(
            _tr(
                "room_optimizer.setup_info.subtitle",
                default="The controls on the left shape how room layouts are scored before you calculate.",
            )
        )
        self._setup_info_browser.setHtml(self._build_setup_info_html())
        # Refresh tab titles
        self._bottom_tabs.setTabText(0, _tr("room_optimizer.tab.configure_rooms"))
        self._bottom_tabs.setTabText(1, _tr("room_optimizer.tab.stat_priorities", default="Class Stats"))
        self._bottom_tabs.setTabText(2, _tr("room_optimizer.tab.setup"))
        self._bottom_tabs.setTabText(3, _tr("room_optimizer.tab.breeding_pairs"))
        self._bottom_tabs.setTabText(4, _tr("room_optimizer.tab.cat_locator"))
        self._table.setHorizontalHeaderLabels([
            _tr("room_optimizer.table.room"),
            _tr("room_optimizer.table.type", default="Type"),
            _tr("room_optimizer.table.cats"),
            _tr("room_optimizer.table.expected_pairs"),
            _tr("room_optimizer.table.avg_stats"),
            _tr("room_optimizer.table.risk"),
            _tr("room_optimizer.table.details"),
        ])
