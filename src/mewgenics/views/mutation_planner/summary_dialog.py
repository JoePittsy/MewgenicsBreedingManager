"""Mutation tree summary dialog for the Mutation & Disorder planner."""

from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QLabel, QPushButton, QFrame, QScrollArea, QDialog,
)
from PySide6.QtCore import Qt

from mewgenics.utils.abilities import _planner_trait_name_html
from mewgenics.utils.planner_state import MUTATION_CLASS_MODES, _mutation_class_label


class _MutationClassSummaryDialog(QDialog):
    def __init__(self, mode_profiles: dict[str, dict], parent=None):
        super().__init__(parent)
        self.setWindowTitle("Mutation Trees")
        self.resize(520, 520)
        self.setStyleSheet(
            "QDialog { background:#100e0b; color:#efe8d9; }"
            "QLabel { color:#cfc6b4; }"
            "QFrame { background:#16140f; border:1px solid #2c2821; border-radius:6px; }"
            "QPushButton { background:#1c1914; color:#efe8d9; border:1px solid #2c2821; border-radius:4px; padding:6px 10px; }"
            "QPushButton:hover { background:#2c2821; }"
        )

        root = QVBoxLayout(self)
        root.setContentsMargins(10, 10, 10, 10)
        root.setSpacing(8)

        title = QLabel("Mutation Trees")
        title.setStyleSheet("color:#efe8d9; font-size:16px; font-weight:bold;")
        root.addWidget(title)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.NoFrame)
        scroll.setStyleSheet("QScrollArea { background:transparent; border:none; }")
        body = QWidget()
        body_layout = QVBoxLayout(body)
        body_layout.setContentsMargins(0, 0, 0, 0)
        body_layout.setSpacing(8)

        for mode in MUTATION_CLASS_MODES:
            profile = mode_profiles.get(mode, {})
            traits = list(profile.get("traits", []) or [])

            card = QFrame()
            card_layout = QVBoxLayout(card)
            card_layout.setContentsMargins(10, 8, 10, 8)
            card_layout.setSpacing(4)

            header = QLabel(_mutation_class_label(mode))
            header.setStyleSheet("color:#93b86f; font-size:13px; font-weight:bold;")
            card_layout.addWidget(header)

            if traits:
                trait_lines = ", ".join(
                    f"{_planner_trait_name_html(trait.get('display', trait.get('key', '?')), trait.get('weight', 0))} "
                    f"<span style=\"color:#82a9c8;\">({int(trait.get('weight', 0) or 0):+d})</span>"
                    for trait in traits
                )
            else:
                trait_lines = "No mutation traits selected."
            trait_label = QLabel(trait_lines)
            trait_label.setTextFormat(Qt.RichText)
            trait_label.setWordWrap(True)
            trait_label.setStyleSheet("color:#a0968a; font-size:11px;")
            card_layout.addWidget(trait_label)
            body_layout.addWidget(card)

        body_layout.addStretch()
        scroll.setWidget(body)
        root.addWidget(scroll, 1)

        close_btn = QPushButton("Close")
        close_btn.clicked.connect(self.accept)
        root.addWidget(close_btn, 0, Qt.AlignRight)
