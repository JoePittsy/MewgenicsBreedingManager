"""Perfect 7 Planner cached results must be JSON-serialisable."""

import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src"))

from breeding import PairProjection  # noqa: E402
from mewgenics.views.perfect_planner.session import _jsonable_projection  # noqa: E402


def test_projection_round_trips_through_json_with_dict_access():
    proj = PairProjection(
        expected_stats={"STR": 5.5}, stat_ranges={"STR": (4, 7)},
        locked_stats=("STR",), reachable_stats=(), missing_stats=("DEX",),
        sum_range=(30, 40), avg_expected=5.5, seven_plus_total=1.0, distance_total=2.0,
    )
    restored = json.loads(json.dumps(_jsonable_projection(proj)))
    for key in ("stat_ranges", "sum_range", "locked_stats", "missing_stats", "avg_expected"):
        assert list(restored[key]) if isinstance(restored[key], list) else restored[key] is not None
    assert restored["stat_ranges"]["STR"] == [4, 7]
    assert restored.get("seven_plus_total") == 1.0
    assert _jsonable_projection(None) is None
    assert _jsonable_projection({"a": 1}) == {"a": 1}
