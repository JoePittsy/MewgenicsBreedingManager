"""Breed Priority — the few stylesheet fragments that carry runtime values.

Ordinary widgets (buttons, inputs, tables, tabs, splitters, scroll bars) are
styled by the app-wide stylesheet in :mod:`mewgenics.theme`, with
``theme.set_role`` for labels and buttons that need a role. What remains here
is only for values computed at runtime, built from theme tokens.
"""


def text_color_style(widget_type: str, color: str) -> str:
    """Stylesheet that only sets the text colour of *widget_type*.

    Used for per-row rating combos, whose colour follows the chosen rating.
    """
    return f"{widget_type} {{ color:{color}; }}"
