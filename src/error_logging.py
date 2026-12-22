"""Logging for errors the app deliberately carries on from.

Many places wrap optional work (restoring a saved layout, writing a cache,
rendering a thumbnail) in ``try/except Exception`` so one bad value can't
break the UI. ``log_suppressed()`` records those errors instead of dropping
them: the first time a given line fails it is logged as a WARNING with the
traceback, later failures of the same line only at DEBUG, so a hot path
can't flood the log. Stdlib only, so it is safe to import anywhere,
including optimizer worker processes.
"""

from __future__ import annotations

import logging
import os
import sys

_seen: set[tuple[str, int]] = set()


def log_suppressed(what: str = "") -> None:
    """Log the exception being handled. Call from inside an ``except`` block."""
    frame = sys._getframe(1)
    code = frame.f_code
    key = (code.co_filename, frame.f_lineno)
    level = logging.DEBUG if key in _seen else logging.WARNING
    _seen.add(key)
    logger = logging.getLogger(frame.f_globals.get("__name__") or "mewgenics")
    if not logger.isEnabledFor(level):
        return
    logger.log(
        level,
        "Ignored error in %s (%s:%d)%s",
        code.co_name,
        os.path.basename(code.co_filename),
        frame.f_lineno,
        f": {what}" if what else "",
        exc_info=True,
    )
