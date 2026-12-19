import os
import sys
from types import SimpleNamespace

import pytest

_proj_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(_proj_root, "src"))
sys.path.insert(0, _proj_root)

import save_parser
from mewgenics.utils.class_suggest import (
    BASE_CLASSES, available_classes, best_class, class_fit_tooltip, class_fits,
)

_CLASSES_GON = """
Fighter {
    name "CAT_CLASS_FIGHTER_NAME"
    stat_mods {
        str 2
        spd 1
        int -1
    }
    levelup_stats [str con spd]
}

Mage {
    stat_mods {
        int 2
        cha 2 // comment
    }
    levelup_stats [int cha dex]
}

Tank {
    stat_mods {
        con 4
    }
    levelup_stats [con str spd]
}

Jester {
    levelup_stats [str dex con int spd cha lck]
}
"""

_ADVANCED_GON = """
Butcher {
    stat_mods {
        con 3
        str 2
        spd -2
    }
    levelup_stats [con str lck]
}
"""


@pytest.fixture
def class_data():
    mods = save_parser._parse_class_stat_mods_gon(_CLASSES_GON)
    mods.update(save_parser._parse_class_stat_mods_gon(_ADVANCED_GON))
    levelup = save_parser._parse_class_levelup_stats_gon(_CLASSES_GON)
    levelup.update(save_parser._parse_class_levelup_stats_gon(_ADVANCED_GON))
    old_mods = dict(save_parser._CLASS_STAT_MODS)
    old_levelup = save_parser.all_class_levelup_stats()
    save_parser.set_class_stat_mods(mods)
    save_parser.set_class_levelup_stats(levelup)
    yield
    save_parser.set_class_stat_mods(old_mods)
    save_parser.set_class_levelup_stats(old_levelup)


def _stats(str_=5, dex=5, con=5, int_=5, spd=5, cha=5, lck=5):
    return {"STR": str_, "DEX": dex, "CON": con, "INT": int_, "SPD": spd, "CHA": cha, "LCK": lck}


def test_parse_levelup_stats_from_gon():
    parsed = save_parser._parse_class_levelup_stats_gon(_CLASSES_GON)
    assert parsed["Fighter"] == ["STR", "CON", "SPD"]
    assert parsed["Mage"] == ["INT", "CHA", "DEX"]
    assert len(parsed["Jester"]) == 7


def test_class_fit_score_applies_class_mods_to_levelup_stats(class_data):
    fits = {f.name: f for f in class_fits(_stats(), ["Fighter", "Mage", "Tank"])}
    # Fighter: STR 5+2, CON 5, SPD 5+1
    assert fits["Fighter"].score == 18
    assert fits["Fighter"].stats["INT"] == 4
    # Mage: INT 7, CHA 7, DEX 5
    assert fits["Mage"].score == 19
    # Tank: CON 9, STR 5, SPD 5
    assert fits["Tank"].score == 19


def test_best_class_follows_stats(class_data):
    caster = _stats(int_=7, cha=7, dex=6, str_=3)
    bruiser = _stats(str_=7, con=7, spd=6, int_=3)
    assert best_class(caster, ["Fighter", "Mage", "Tank"]).name == "Mage"
    assert best_class(bruiser, ["Fighter", "Mage", "Tank"]).name in {"Fighter", "Tank"}


def test_ties_keep_given_order(class_data):
    fits = class_fits(_stats(), ["Tank", "Mage"])
    assert [f.name for f in fits] == ["Tank", "Mage"]


def test_jester_and_unknown_classes_are_never_suggested(class_data):
    names = [f.name for f in class_fits(_stats(), ["Jester", "Nope", "Fighter"])]
    assert names == ["Fighter"]


def test_available_classes_adds_advanced_classes_seen_in_save(class_data):
    cats = [SimpleNamespace(cat_class=""), SimpleNamespace(cat_class="Butcher"),
            SimpleNamespace(cat_class="Jester")]
    avail = available_classes(cats)
    # Only base classes the game data defines, then advanced ones seen in the save.
    assert avail == [c for c in BASE_CLASSES if c in ("Fighter", "Mage", "Tank")] + ["Butcher"]


def test_no_game_data_means_no_suggestions():
    old_levelup = save_parser.all_class_levelup_stats()
    save_parser.set_class_levelup_stats({})
    try:
        assert available_classes([]) == []
        assert best_class(_stats(), BASE_CLASSES) is None
    finally:
        save_parser.set_class_levelup_stats(old_levelup)


def test_tooltip_lists_top_fits(class_data):
    text = class_fit_tooltip(class_fits(_stats(), ["Fighter", "Mage", "Tank"]), limit=2)
    lines = text.splitlines()
    assert lines[1].startswith("Mage  19") or lines[1].startswith("Tank  19")
    assert len([ln for ln in lines if ln.split(" ")[0] in {"Fighter", "Mage", "Tank"}]) == 2


# ── Party suggestion ────────────────────────────────────────────────────────

import itertools
import random

from mewgenics.utils.class_suggest import suggest_party


def _cat(name, **stats):
    return SimpleNamespace(name=name, total_stats=_stats(**stats))


def _brute_force_best(cats, classes, size):
    best = -1
    for group in itertools.combinations(cats, min(size, len(cats), len(classes))):
        for perm in itertools.permutations(classes, len(group)):
            total = sum(
                class_fits(c.total_stats, [k])[0].score for c, k in zip(group, perm)
            )
            best = max(best, total)
    return best


def test_party_uses_distinct_classes_and_cats(class_data):
    cats = [_cat(f"c{i}", int_=7, cha=7) for i in range(6)]  # everyone wants Mage
    party = suggest_party(cats, ["Fighter", "Mage", "Tank", "Butcher"])
    assert len(party) == 4
    assert len({slot.fit.name for slot in party}) == 4
    assert len({id(slot.cat) for slot in party}) == 4


def test_party_matches_brute_force(class_data):
    rng = random.Random(1234)
    classes = ["Fighter", "Mage", "Tank", "Butcher"]
    for _ in range(25):
        cats = [
            _cat(f"c{i}", **{k: rng.randint(2, 8) for k in ("str_", "dex", "con", "int_", "spd", "cha", "lck")})
            for i in range(rng.randint(1, 7))
        ]
        party = suggest_party(cats, classes)
        assert sum(slot.fit.score for slot in party) == _brute_force_best(cats, classes, 4)
        assert len(party) == min(4, len(cats))


def test_party_with_fewer_classes_than_slots(class_data):
    cats = [_cat("a", str_=8), _cat("b", int_=8), _cat("c", con=8)]
    party = suggest_party(cats, ["Fighter", "Mage"])
    assert len(party) == 2
    assert {slot.fit.name for slot in party} == {"Fighter", "Mage"}


def test_party_empty_without_game_data():
    old_levelup = save_parser.all_class_levelup_stats()
    save_parser.set_class_levelup_stats({})
    try:
        assert suggest_party([_cat("a")], BASE_CLASSES) == []
    finally:
        save_parser.set_class_levelup_stats(old_levelup)
