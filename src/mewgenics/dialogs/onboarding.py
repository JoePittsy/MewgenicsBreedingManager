"""Getting Started prompt and the multi-page onboarding guide."""

from __future__ import annotations

from PySide6.QtWidgets import (
    QWidget, QDialog, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QStackedWidget, QTextBrowser,
)

from mewgenics.utils.config import _save_root_dir


class GettingStartedPromptDialog(QDialog):
    OPEN_GUIDE = "open"
    SKIP_ONCE = "skip_once"
    ALWAYS_SKIP = "always_skip"

    def __init__(self, parent=None):
        super().__init__(parent)
        self.choice = self.SKIP_ONCE
        self.setModal(True)
        self.setWindowTitle("Getting Started")
        self.setMinimumWidth(460)
        self.setStyleSheet(
            "QDialog { background:#100e0b; }"
            "QLabel { color:#efe8d9; }"
            "QPushButton { background:#1c1914; color:#a0968a; border:1px solid #2c2821;"
            " border-radius:4px; padding:6px 12px; }"
            "QPushButton:hover { background:#2c2821; color:#efe8d9; }"
        )

        root = QVBoxLayout(self)
        root.setContentsMargins(16, 16, 16, 16)
        root.setSpacing(12)

        title = QLabel("Open the getting started guide?")
        title.setStyleSheet("color:#efe8d9; font-size:18px; font-weight:bold;")
        root.addWidget(title)

        body = QLabel(
            "This short guide explains the main roster workflow, breeding tools, and where to export cats when you want outside help."
        )
        body.setWordWrap(True)
        body.setStyleSheet("color:#b9d0e2; line-height:1.4;")
        root.addWidget(body)

        button_row = QHBoxLayout()
        button_row.addStretch(1)

        open_btn = QPushButton("Open Guide")
        open_btn.clicked.connect(self._open_guide)
        button_row.addWidget(open_btn)

        skip_once_btn = QPushButton("Skip Once")
        skip_once_btn.clicked.connect(self._skip_once)
        button_row.addWidget(skip_once_btn)

        always_skip_btn = QPushButton("Always Skip")
        always_skip_btn.clicked.connect(self._always_skip)
        button_row.addWidget(always_skip_btn)

        root.addLayout(button_row)

    def _open_guide(self):
        self.choice = self.OPEN_GUIDE
        self.accept()

    def _skip_once(self):
        self.choice = self.SKIP_ONCE
        self.accept()

    def _always_skip(self):
        self.choice = self.ALWAYS_SKIP
        self.accept()


class OnboardingDialog(QDialog):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setModal(True)
        self.setWindowTitle("Getting Started")
        self.setMinimumWidth(680)
        # Default size tall enough that the longer pages (Detailed Scoring,
        # Sprites) fit without an internal scrollbar, but not so tall that
        # short pages leave a huge empty void.
        self.setMinimumHeight(420)
        self.resize(760, 560)
        self.setStyleSheet(
            "QDialog { background:#100e0b; }"
            "QLabel { color:#efe8d9; }"
            "QTextBrowser { background:#16140f; color:#efe8d9; border:1px solid #2c2821;"
            " border-radius:6px; padding:12px; }"
            "QPushButton { background:#1c1914; color:#a0968a; border:1px solid #2c2821;"
            " border-radius:4px; padding:6px 12px; }"
            "QPushButton:hover { background:#2c2821; color:#efe8d9; }"
            "QPushButton:disabled { color:#4b4539; background:#16140f; }"
        )

        root = QVBoxLayout(self)
        root.setContentsMargins(16, 16, 16, 16)
        root.setSpacing(12)

        title = QLabel("Getting Started With Mewgenics Breeding Manager")
        title.setStyleSheet("color:#efe8d9; font-size:18px; font-weight:bold;")
        root.addWidget(title)

        self._stack = QStackedWidget()
        self._stack.addWidget(self._make_page(
            "1. Start Here",
            f"""
            <p>This app helps you inspect your save, find strong breeders, compare pairings, and export cat data when you want outside help.</p>
            <p>A practical workflow is: load your save, use the app to narrow the roster, export a CSV, then ask an LLM or check the community wiki for extra ideas and terminology.</p>
            <p>Start with <b>File &gt; Open Save</b> or your configured default save.</p>
            <p>The save root currently points to:</p>
            <p><code>{_save_root_dir()}</code></p>
            """,
        ))
        self._stack.addWidget(self._make_page(
            "2. Your Main Workflow",
            """
            <p>Most sessions follow the same loop:</p>
            <ul>
              <li>Start in the roster to sort, filter, and tag cats.</li>
              <li>Use quick scoring views to identify weak cats, strong cats, and likely breeders.</li>
              <li>Open pair search or scoring views when you want recommendations.</li>
              <li>Use planner and family views when you need longer-term context.</li>
            </ul>
            <p>You do not need every tab every time. The app is most useful when you jump to the tool that matches your current breeding question.</p>
            """,
        ))
        self._stack.addWidget(self._make_page(
            "3. Roster: Your Home Base",
            """
            <p>The roster is the home base for almost everything. Use it to sort, filter, tag, and inspect cats before opening more specialized tools.</p>
            <ul>
              <li>Click column headers to sort by the stats or traits you care about.</li>
              <li>Use tags and quick actions to mark breeders, experiments, or cats you plan to donate.</li>
              <li>Open cat details whenever you need a clearer picture before making a pairing decision.</li>
            </ul>
            """,
        ))
        self._stack.addWidget(self._make_page(
            "4. Find Weak Cats Fast",
            """
            <p>When you want to trim the roster quickly, start with the built-in shortcuts for weak-cat review.</p>
            <ul>
              <li><b>Donation Candidates</b> helps surface cats that are usually safe to give away.</li>
              <li><b>Simple Scoring</b> is great when you want a fast custom point system for your current breeding goal.</li>
              <li>Combining filters, tags, and a simple score usually gets you to a manageable shortlist fast.</li>
            </ul>
            """,
        ))
        self._stack.addWidget(self._make_page(
            "5. Understand Pair Suggestions",
            """
            <p>Pair-search tools are useful because the app checks a huge number of possible combinations for you.</p>
            <ul>
              <li>Instead of manually eyeballing every match, the app searches many combinations and surfaces the strongest-looking options.</li>
              <li>If you ever wonder <b>&ldquo;why these 4 pairs?&rdquo;</b>, treat the list as a shortlist generated from the app&apos;s scoring rules and breeding constraints.</li>
              <li>The right next step is usually to click into a promising pair and inspect the details, not to assume the first result is always the only correct answer.</li>
            </ul>
            <ul>
              <li>Some top pairs are balanced all-rounders.</li>
              <li>Others are specialized picks for a stat, trait, or safer lineage goal.</li>
            </ul>
            """,
        ))
        self._stack.addWidget(self._make_page(
            "6. Detailed Scoring",
            """
            <p><b>Detailed Scoring</b> is the deeper ranking tool when you want more than a quick yes/no filter.</p>
            <ul>
              <li>It ranks cats using configurable weights, scope, and trait priorities.</li>
              <li>Use it when you want to understand <i>why</i> a cat rises to the top instead of just seeing a simple total.</li>
              <li>Profiles let you save different breeding philosophies and switch between them quickly.</li>
              <li>Heatmap coloring makes strengths and weaknesses easier to scan at a glance.</li>
            </ul>
            """,
        ))
        self._stack.addWidget(self._make_page(
            "7. Planning Tools",
            """
            <p>Use the planning views when you are no longer asking &ldquo;Who looks good right now?&rdquo; and have moved on to &ldquo;What should I do over the next few generations?&rdquo;</p>
            <ul>
              <li><b>Perfect Planner</b> helps you map out future breeding steps.</li>
              <li><b>Room Optimizer</b> helps organize active breeders and room assignments.</li>
              <li>These tools are best after you already know which cats you want to keep in the program.</li>
            </ul>
            """,
        ))
        self._stack.addWidget(self._make_page(
            "8. Family Tree And Context",
            """
            <p>The family and context views are where you sanity-check a promising idea before you commit to it.</p>
            <ul>
              <li><b>Family Tree</b> helps you understand ancestry, relationships, and how a cat fits into the bigger picture.</li>
              <li>Use detail views when you need context on traits, parents, offspring, or lineage risks.</li>
              <li>Good pair suggestions become much easier to trust once you confirm the surrounding family context.</li>
            </ul>
            """,
        ))
        self._stack.addWidget(self._make_page(
            "9. Export And Ask For Help",
            """
            <p>When you want a second opinion, export your data and ask a focused question.</p>
            <p>Use <b>File &gt; Export Cats</b>, then share the CSV with your helper tool of choice.</p>
            <p>Example prompts:</p>
            <ul>
              <li>&ldquo;Based on this CSV, which cats look like the best long-term breeders and why?&rdquo;</li>
              <li>&ldquo;Which cats look safest to donate without hurting my breeding options?&rdquo;</li>
              <li>&ldquo;What do these mutations and traits mean, and which ones should I prioritize?&rdquo;</li>
            </ul>
            """,
        ))
        root.addWidget(self._stack, 1)

        self._page_label = QLabel("")
        self._page_label.setStyleSheet("color:#82a9c8; font-size:11px;")
        root.addWidget(self._page_label)

        button_row = QHBoxLayout()
        self._back_btn = QPushButton("Back")
        self._back_btn.clicked.connect(self._previous_page)
        button_row.addWidget(self._back_btn)
        button_row.addStretch(1)
        self._next_btn = QPushButton("Next")
        self._next_btn.clicked.connect(self._next_page)
        button_row.addWidget(self._next_btn)
        self._finish_btn = QPushButton("Finish")
        self._finish_btn.clicked.connect(self.accept)
        button_row.addWidget(self._finish_btn)
        root.addLayout(button_row)

        self._stack.currentChanged.connect(self._update_controls)
        self._update_controls(0)

    def _make_page(self, title: str, html_body: str) -> QWidget:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(6, 6, 6, 6)
        layout.setSpacing(10)
        heading = QLabel(title)
        heading.setStyleSheet("color:#efe8d9; font-size:16px; font-weight:bold;")
        layout.addWidget(heading)
        body = QTextBrowser()
        body.setOpenExternalLinks(True)
        body.setHtml(f"<div style='line-height:1.5;'>{html_body}</div>")
        layout.addWidget(body, 1)
        return page

    def _update_controls(self, index: int):
        total = self._stack.count()
        self._page_label.setText(f"Page {index + 1} of {total}")
        self._back_btn.setEnabled(index > 0)
        if index >= total - 1:
            self._next_btn.setEnabled(False)
            self._finish_btn.setDefault(True)
        else:
            self._next_btn.setEnabled(True)
            self._finish_btn.setDefault(False)

    def _previous_page(self):
        self._stack.setCurrentIndex(max(0, self._stack.currentIndex() - 1))

    def _next_page(self):
        next_index = self._stack.currentIndex() + 1
        if next_index >= self._stack.count():
            self.accept()
            return
        self._stack.setCurrentIndex(next_index)
