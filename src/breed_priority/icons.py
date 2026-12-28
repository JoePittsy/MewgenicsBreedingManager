"""Breed Priority — small painted icons (no Unicode glyphs).

Arrows for steppers, the sort indicator and the collapse tab are drawn as
vector triangles in theme colours, so they look the same in every font.
"""

from PySide6.QtWidgets import QAbstractButton
from PySide6.QtCore import Qt, QPointF, QSize
from PySide6.QtGui import QColor, QPainter, QPolygonF

from mewgenics import theme as _t


def paint_triangle(painter: QPainter, rect, direction: str, color, size: float = 6.0):
    """Fill a small triangle pointing *direction* ("up", "down", "left", "right")
    centred in *rect*. *size* is the length of the base in pixels."""
    cx = rect.x() + rect.width() / 2.0
    cy = rect.y() + rect.height() / 2.0
    h = size / 2.0          # half base
    d = size * 0.3          # half height (a flat, quiet chevron)
    if direction == "up":
        pts = [QPointF(cx - h, cy + d), QPointF(cx + h, cy + d), QPointF(cx, cy - d)]
    elif direction == "down":
        pts = [QPointF(cx - h, cy - d), QPointF(cx + h, cy - d), QPointF(cx, cy + d)]
    elif direction == "left":
        pts = [QPointF(cx + d, cy - h), QPointF(cx + d, cy + h), QPointF(cx - d, cy)]
    else:
        pts = [QPointF(cx - d, cy - h), QPointF(cx - d, cy + h), QPointF(cx + d, cy)]
    painter.save()
    painter.setRenderHint(QPainter.Antialiasing)
    painter.setPen(Qt.NoPen)
    painter.setBrush(QColor(color))
    painter.drawPolygon(QPolygonF(pts))
    painter.restore()


class StepButton(QAbstractButton):
    """Tiny up/down stepper button drawn with a painted arrow.

    Used by the weight and filter steppers, where a regular push button's
    padding would not fit the 11 px half-height slot.
    """

    def __init__(self, direction: str, parent=None):
        super().__init__(parent)
        self._direction = direction
        self.setCursor(Qt.PointingHandCursor)
        self.setFocusPolicy(Qt.NoFocus)

    def sizeHint(self):
        return QSize(18, 11)

    def paintEvent(self, _event):
        p = QPainter(self)
        r = self.rect()
        if self.isDown():
            bg = _t.N2
        elif self.underMouse():
            bg = _t.N4
        else:
            bg = _t.N3
        p.fillRect(r, QColor(bg))
        color = _t.T0 if self.underMouse() else _t.T2
        if not self.isEnabled():
            color = _t.T3
        paint_triangle(p, r, self._direction, color, size=7.0)
        p.end()

    def enterEvent(self, event):
        self.update()
        super().enterEvent(event)

    def leaveEvent(self, event):
        self.update()
        super().leaveEvent(event)
