"""AboutDialog: version, platform and credits."""

from __future__ import annotations

import platform

from PySide6.QtWidgets import QDialog, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QTextBrowser

from mewgenics.utils.paths import APP_VERSION


class AboutDialog(QDialog):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setModal(True)
        self.setWindowTitle("About Mewgenics Breeding Manager")
        self.setMinimumWidth(560)
        self.setStyleSheet(
            "QDialog { background:#0d0d1c; }"
            "QLabel { color:#ddd; }"
            "QTextBrowser { background:#101023; color:#ddd; border:1px solid #26264a;"
            " border-radius:6px; padding:12px; }"
            "QPushButton { background:#1a1a32; color:#aaa; border:1px solid #2a2a4a;"
            " border-radius:4px; padding:6px 12px; }"
            "QPushButton:hover { background:#252545; color:#ddd; }"
        )

        root = QVBoxLayout(self)
        root.setContentsMargins(16, 16, 16, 16)
        root.setSpacing(12)

        title = QLabel(f"Mewgenics Breeding Manager v{APP_VERSION}")
        title.setStyleSheet("color:#f0f0ff; font-size:18px; font-weight:bold;")
        root.addWidget(title)

        body = QTextBrowser()
        body.setOpenExternalLinks(True)
        import PySide6

        pyside_version = getattr(PySide6, "__version__", "unknown")
        body.setHtml(
            f"""
            <div style="line-height:1.45;">
              <p>A desktop companion for breeding analysis, room planning, mutation inspection, and save-file organization.</p>
              <ul>
                <li><b>App version:</b> {APP_VERSION}</li>
                <li><b>Python:</b> {platform.python_version()}</li>
                <li><b>PySide6:</b> {pyside_version}</li>
              </ul>
              <p><a href="https://github.com/frankieg33/MewgenicsBreedingManager">Project on GitHub</a></p>
              <hr style="border:none; border-top:1px solid #26264a; margin:8px 0;">
              <p><b>Credits</b></p>
              <ul>
                <li><b>Detailed Scoring</b> — concept and implementation by <a href="https://github.com/byronaltice">Byron Altice</a>.</li>
              </ul>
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
