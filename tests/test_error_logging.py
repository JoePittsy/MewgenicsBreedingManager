"""log_suppressed: first failure per line is a WARNING, repeats are DEBUG."""

import logging
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src"))

from error_logging import log_suppressed  # noqa: E402


def _fail_and_suppress():
    try:
        raise ValueError("boom")
    except Exception:
        log_suppressed("doing a thing")


def test_first_failure_warns_with_traceback_then_debug(caplog):
    caplog.set_level(logging.DEBUG)
    _fail_and_suppress()
    _fail_and_suppress()
    records = [r for r in caplog.records if "Ignored error" in r.getMessage()]
    assert [r.levelno for r in records] == [logging.WARNING, logging.DEBUG]
    first = records[0]
    assert first.name == __name__
    assert "_fail_and_suppress" in first.getMessage()
    assert "doing a thing" in first.getMessage()
    assert first.exc_info and first.exc_info[0] is ValueError
