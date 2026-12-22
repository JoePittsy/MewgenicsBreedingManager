"""Mutation tree summary dialog for the Mutation & Disorder planner."""

from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QLabel, QPushButton, QFrame, QScrollArea, QDialog,
)
from PySide6.QtCore import Qt

from mewgenics import theme
from mewgenics.theme import set_role
from mewgenics.utils.abilities import _planner_trait_name_html
from mewgenics.utils.planner_state import MUTATION_CLASS_MODES, _mutation_class_label


class _MutationClassSummaryDialog(QDialog):
    def __init__(self, mode_profiles: dict[str, dict], parent=None):
        super().__init__(parent)
        self.setWindowTitle("Mutation trees")
        self.resize(520, 520)

        root = QVBoxLayout(self)
        root.setContentsMargins(10, 10, 10, 10)
        root.setSpacing(8)

        title = QLabel("Mutation trees")
        set_role(title, "heading")
        root.addWidget(title)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.NoFrame)
        body = QWidget()
        body_layout = QVBoxLayout(body)
        body_layout.setContentsMargins(0, 0, 0, 0)
        body_layout.setSpacing(8)

        for mode in MUTATION_CLASS_MODES:
            profile = mode_profiles.get(mode, {})
            traits = list(profile.get("traits", []) or [])

            card = QWidget()
            set_role(card, "panel")
            card_layout = QVBoxLayout(card)
            card_layout.setContentsMargins(10, 8, 10, 8)
            card_layout.setSpacing(4)

            header = QLabel(_mutation_class_label(mode))
            set_role(header, "section")
            card_layout.addWidget(header)

            if traits:
                trait_lines = ", ".join(
                    f"{_planner_trait_name_html(trait.get('display', trait.get('key', '?')), trait.get('weight', 0))} "
                    f"<span style=\"color:{theme.T2};\">({int(trait.get('weight', 0) or 0):+d})</span>"
                    for trait in traits
                )
            else:
                trait_lines = "No mutation traits selected."
            trait_label = QLabel(trait_lines)
            trait_label.setTextFormat(Qt.RichText)
            trait_label.setWordWrap(True)
            set_role(trait_label, "body")
            card_layout.addWidget(trait_label)
            body_layout.addWidget(card)

        body_layout.addStretch()
        scroll.setWidget(body)
        root.addWidget(scroll, 1)

        close_btn = QPushButton("Close")
        close_btn.clicked.connect(self.accept)
        root.addWidget(close_btn, 0, Qt.AlignRight)
