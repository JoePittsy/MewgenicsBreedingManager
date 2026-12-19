"""WhatsNewDialog: release highlights shown after an update.

The default highlights list lives here (see the release checklist).
"""

from __future__ import annotations

from PySide6.QtWidgets import QDialog, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QTextBrowser

from mewgenics.utils.paths import APP_VERSION


class WhatsNewDialog(QDialog):
    def __init__(self, parent=None, version: str = APP_VERSION, highlights: list[str] | None = None):
        super().__init__(parent)
        self.setModal(True)
        self.setWindowTitle(f"What's New in v{version}")
        self.setMinimumWidth(620)
        self.setStyleSheet(
            "QDialog { background:#100e0b; }"
            "QLabel { color:#efe8d9; }"
            "QTextBrowser { background:#16140f; color:#efe8d9; border:1px solid #2c2821;"
            " border-radius:6px; padding:12px; }"
            "QPushButton { background:#3c5230; color:#efe8d9; border:1px solid #5f7f45;"
            " border-radius:4px; padding:6px 12px; }"
            "QPushButton:hover { background:#5f7f45; }"
        )

        default_highlights = highlights or [
            "Final maintained release. This project is being archived — the repo will be read-only shortly and no further issues or PRs will be accepted. The app is in a working state; anyone is welcome to fork and continue from here. See the README for build instructions.",
            "Mating Pair Search: 'Hide in-love' filters now treat any lover (not just mutual) as disqualifying. Cats with any lover show a ♥ next to their name in both the left list and the matches table, and the list now shows age for quick context (#2a2233, #100e0b).",
            "Donation/Exceptional thresholds can now be driven by Detailed Scoring — new 'Score source' combo in the Thresholds dialog swaps base-sum thresholds for Detailed Scoring floats (#3a2418).",
            "CSV/XLSX export: added Class, Passive Abilities, Disorders, Defects, Tags, Lovers, and Haters columns.",
            "Getting Started guide: new 9-page walkthrough with a startup prompt (Open Guide / Skip Once / Always Skip), accessible from Help > Getting Started.",
            "Startup: splash screen now waits for the save to finish loading before the Getting Started prompt or What's New dialog appears, so the splash doesn't stay parked behind modal windows.",
            "Breeding math: can_breed and the new game_compatibility helper now cite the wiki's formula directly (0.15 × CHA × libido × lover_mult × sexuality_mult with the > 0.05 gate) and used for compat-aware scoring.",
        ]

        root = QVBoxLayout(self)
        root.setContentsMargins(16, 16, 16, 16)
        root.setSpacing(12)

        title = QLabel(f"What's New in v{version}")
        title.setStyleSheet("color:#efe8d9; font-size:18px; font-weight:bold;")
        root.addWidget(title)

        body = QTextBrowser()
        body.setOpenExternalLinks(True)
        bullets = "".join(f"<li>{item}</li>" for item in default_highlights)
        body.setHtml(
            f"""
            <div style="line-height:1.5;">
              <p><b>Final maintained release.</b> Bundles the #2a2233–#3a2418 fixes, the new Getting Started guide, and the Detailed Scoring donation/exceptional source.</p>
              <ul>{bullets}</ul>
              <p><a href="https://github.com/frankieg33/MewgenicsBreedingManager/releases">View releases on GitHub</a></p>
            </div>
            """
        )
        root.addWidget(body, 1)

        button_row = QHBoxLayout()
        button_row.addStretch(1)
        close_btn = QPushButton("Close")
        close_btn.clicked.connect(self.accept)
        button_row.addWidget(close_btn)
        root.addLayout(button_row)
