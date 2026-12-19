"""Perfect 7 planner read-only usage guide panel."""
from __future__ import annotations

import html

from PySide6.QtWidgets import QFrame, QLabel, QVBoxLayout, QWidget
from PySide6.QtCore import Qt

from mewgenics.utils.localization import _tr
from mewgenics.utils.styling import _enforce_min_font_in_widget_tree


class PerfectPlannerGuidePanel(QWidget):
    """Read-only guide for how the Perfect 7 planner is meant to be used."""

    def __init__(self, parent=None):
        super().__init__(parent)
        self.setStyleSheet(
            "QWidget { background:#100e0b; }"
            "QLabel { color:#cfc6b4; }"
            "QTextBrowser { background:#100e0b; color:#efe8d9; border:1px solid #2c2821; "
            "border-radius:6px; padding:10px; font-size:12px; }"
        )
        root = QVBoxLayout(self)
        root.setContentsMargins(12, 12, 12, 12)
        root.setSpacing(8)

        self._title = QLabel(_tr("perfect_planner.guide.title", default="Planner Guide"))
        self._title.setStyleSheet("color:#efe8d9; font-size:18px; font-weight:bold;")
        root.addWidget(self._title)

        self._subtitle = QLabel(_tr(
            "perfect_planner.guide.subtitle",
            default="A built-in README for the perfect-line workflow.",
        ))
        self._subtitle.setStyleSheet("color:#82a9c8; font-size:11px;")
        self._subtitle.setWordWrap(True)
        root.addWidget(self._subtitle)

        from PySide6.QtWidgets import QTextBrowser
        self._browser = QTextBrowser()
        self._browser.setOpenExternalLinks(False)
        self._browser.setFocusPolicy(Qt.NoFocus)
        self._browser.setFrameShape(QFrame.NoFrame)
        self._browser.setStyleSheet(
            "QTextBrowser { background:#100e0b; color:#efe8d9; border:1px solid #2c2821; "
            "border-radius:6px; padding:10px; }"
            "QTextBrowser h2 { color:#efe8d9; margin-top: 6px; margin-bottom: 6px; }"
            "QTextBrowser h3 { color:#b9d0e2; margin-top: 12px; margin-bottom: 4px; }"
            "QTextBrowser ul, QTextBrowser ol { margin-left: 18px; }"
            "QTextBrowser li { margin-bottom: 4px; }"
            "QTextBrowser p { margin-top: 4px; margin-bottom: 8px; }"
            "QTextBrowser .muted { color:#82a9c8; }"
        )
        root.addWidget(self._browser, 1)

        self.retranslate_ui()
        _enforce_min_font_in_widget_tree(self)

    def retranslate_ui(self):
        self._title.setText(_tr("perfect_planner.guide.title", default="Planner Guide"))
        self._subtitle.setText(_tr(
            "perfect_planner.guide.subtitle",
            default="A built-in README for the perfect-line workflow.",
        ))
        self._browser.setHtml(self._build_html())

    @staticmethod
    def _esc(text: str) -> str:
        return html.escape(text or "")

    def _build_html(self) -> str:
        stage1_details = self._esc(_tr("perfect_planner.stage1.details"))
        stage1_note1 = self._esc(_tr("perfect_planner.stage1.note1"))
        stage1_note2 = self._esc(_tr("perfect_planner.stage1.note2"))
        stage2_details = self._esc(_tr("perfect_planner.stage2.details"))
        stage3_details = self._esc(_tr("perfect_planner.stage3.details"))
        stage4_details = self._esc(_tr("perfect_planner.stage4.details"))
        description = self._esc(_tr("perfect_planner.description"))
        guide_note = self._esc(
            "Foundation pair edits and offspring selections refresh the plan automatically."
        )

        return f"""
        <html>
          <body style="font-family:Segoe UI, Arial, sans-serif; line-height:1.45;">
            <h2>{self._esc(_tr("perfect_planner.guide.title", default="Planner Guide"))}</h2>
            <p>{description}</p>

            <h3>Where to look</h3>
            <ul>
              <li><strong>Stage Details</strong> uses the wider layout now: parent pair, projected stat spread, coverage, and risk only.</li>
              <li><strong>Planner Guide</strong> holds the longer explanations that used to repeat in the lower-left pane.</li>
              <li><strong>Foundation Pairs</strong> is the one-time setup area for the starting lines you want to use.</li>
              <li><strong>Offspring Tracker</strong> is where you pick a keeper child for each pair and keep that choice over time.</li>
              <li><strong>Cat Locator</strong> keeps the room-moving side of the plan visible, including offspring.</li>
            </ul>

            <h3>How to use it</h3>
            <ol>
              <li>Pick your starting pairs in the Foundation Pairs tab.</li>
              <li>Set how many starting pairs you want with <strong>Start pairs</strong> and click <strong>Build Perfect 7 Plan</strong>.</li>
              <li>Use the stage table above to jump between the four planning stages.</li>
              <li>Read the focused stage notes on the left when you need the active action list without all the duplicate text.</li>
              <li>Use the Offspring Tracker to pick one keeper offspring per pair; the choice is saved and the plan refreshes.</li>
              <li>Use the Cat Locator to see where parents, offspring, and rotation candidates should live.</li>
            </ol>

            <h3>Stage map</h3>
            <ul>
              <li><strong>{self._esc(_tr("perfect_planner.stage1.title"))}</strong>: {stage1_details}</li>
              <li><strong>{self._esc(_tr("perfect_planner.stage2.title"))}</strong>: {stage2_details}</li>
              <li><strong>{self._esc(_tr("perfect_planner.stage3.title"))}</strong>: {stage3_details}</li>
              <li><strong>{self._esc(_tr("perfect_planner.stage4.title"))}</strong>: {stage4_details}</li>
            </ul>

            <h3>Working rules</h3>
            <ul>
              <li>{stage1_note1}</li>
              <li>{stage1_note2}</li>
              <li>{self._esc(_tr("perfect_planner.stage2.note1"))}</li>
              <li>{self._esc(_tr("perfect_planner.stage3.note1"))}</li>
              <li>{self._esc(_tr("perfect_planner.stage4.note1"))}</li>
              <li><span style="color:#82a9c8;">{guide_note}</span></li>
            </ul>
          </body>
        </html>
        """
