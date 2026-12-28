"""Perfect 7 planner read-only usage guide panel."""
from __future__ import annotations

import html

from PySide6.QtWidgets import QFrame, QLabel, QVBoxLayout, QWidget
from PySide6.QtCore import Qt

from mewgenics.utils.localization import _tr
from mewgenics.utils.styling import _enforce_min_font_in_widget_tree
from mewgenics import theme
from mewgenics.theme import set_role

_GUIDE_CSS = f"""
body {{ color: {theme.T1}; }}
h3 {{ color: {theme.T0}; font-size: {theme.SIZE_MD}px; font-weight: 600; margin-top: 14px; margin-bottom: 4px; }}
p {{ margin-top: 2px; margin-bottom: 8px; }}
li {{ margin-bottom: 3px; }}
strong {{ color: {theme.T0}; font-weight: 600; }}
.note {{ color: {theme.T2}; }}
"""


class PerfectPlannerGuidePanel(QWidget):
    """Read-only guide for how the Perfect 7 planner is meant to be used."""

    def __init__(self, parent=None):
        super().__init__(parent)
        root = QVBoxLayout(self)
        root.setContentsMargins(12, 12, 12, 12)
        root.setSpacing(8)

        self._title = QLabel(_tr("perfect_planner.guide.title", default="Planner guide"))
        set_role(self._title, "heading")
        root.addWidget(self._title)

        self._subtitle = QLabel(_tr(
            "perfect_planner.guide.subtitle",
            default="A built-in README for the perfect-line workflow.",
        ))
        set_role(self._subtitle, "hint")
        self._subtitle.setWordWrap(True)
        root.addWidget(self._subtitle)

        from PySide6.QtWidgets import QTextBrowser
        self._browser = QTextBrowser()
        self._browser.setOpenExternalLinks(False)
        self._browser.setFocusPolicy(Qt.NoFocus)
        self._browser.setFrameShape(QFrame.NoFrame)
        # QTextBrowser rich text ignores QSS selectors for HTML tags, so the
        # guide's typography lives in a document stylesheet built from tokens.
        self._browser.document().setDefaultStyleSheet(_GUIDE_CSS)
        root.addWidget(self._browser, 1)

        self.retranslate_ui()
        _enforce_min_font_in_widget_tree(self)

    def retranslate_ui(self):
        self._title.setText(_tr("perfect_planner.guide.title", default="Planner guide"))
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
          <body>
            <p>{description}</p>

            <h3>Where to look</h3>
            <ul>
              <li><strong>Stage details</strong> uses the wider layout now: parent pair, projected stat spread, coverage, and risk only.</li>
              <li><strong>Planner guide</strong> holds the longer explanations that used to repeat in the lower-left pane.</li>
              <li><strong>Foundation pairs</strong> is the one-time setup area for the starting lines you want to use.</li>
              <li><strong>Offspring tracker</strong> is where you pick a keeper child for each pair and keep that choice over time.</li>
              <li><strong>Cat locator</strong> keeps the room-moving side of the plan visible, including offspring.</li>
            </ul>

            <h3>How to use it</h3>
            <ol>
              <li>Pick your starting pairs in the Foundation pairs tab.</li>
              <li>Set how many starting pairs you want with <strong>Start pairs</strong> and click <strong>Build Perfect 7 Plan</strong>.</li>
              <li>Use the stage table above to jump between the four planning stages.</li>
              <li>Read the focused stage notes on the left when you need the active action list without all the duplicate text.</li>
              <li>Use the Offspring tracker to pick one keeper offspring per pair; the choice is saved and the plan refreshes.</li>
              <li>Use the Cat locator to see where parents, offspring, and rotation candidates should live.</li>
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
              <li class="note">{guide_note}</li>
            </ul>
          </body>
        </html>
        """
