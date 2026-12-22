import os
import sys
from types import SimpleNamespace

_proj_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(_proj_root, "src"))
sys.path.insert(0, _proj_root)

from tests.test_class_suggest import class_data, _stats  # noqa: F401  (fixture)
from mewgenics.utils.recommendations import (
    ADVENTURE, DONATE, KEEP, NO_ACTION, recommend_actions,
)


def _cat(key, name, stats, *, status="In House", must_breed=False, blacklisted=False,
         adventured=False, sex="F"):
    s = dict(stats)
    return SimpleNamespace(
        db_key=key, name=name, status=status, base_stats=s, total_stats=s,
        must_breed=must_breed, is_blacklisted=blacklisted, has_adventured=adventured,
        gender_display=sex,
    )


def _run(cats, accessible=None, *, exceptional=(), donate=(), classes=("Fighter", "Mage", "Tank"),
         keep_min=0, keep_per_sex=0):
    accessible = [c.db_key for c in cats] if accessible is None else accessible
    recs = recommend_actions(
        cats, accessible, classes,
        is_exceptional=lambda c: c.name in exceptional,
        donation_reason=lambda c: "base sum low" if c.name in donate else None,
        party_size=2, keep_min=keep_min, keep_per_sex=keep_per_sex,
    )
    return {r.cat.name: r for r in recs}, recs


def test_every_house_cat_gets_one_action_and_gone_cats_none(class_data):
    cats = [_cat(i, f"c{i}", _stats()) for i in range(6)]
    cats.append(_cat(99, "ghost", _stats(), status="Gone"))
    by_name, recs = _run(cats)
    assert len(recs) == 6
    assert "ghost" not in by_name


def test_keepers_stay_home(class_data):
    cats = [
        _cat(1, "must", _stats(str_=7), must_breed=True),
        _cat(2, "exc", _stats(int_=7, cha=7)),
        _cat(3, "a", _stats()),
        _cat(4, "b", _stats()),
    ]
    by_name, _ = _run(cats, exceptional={"exc"})
    assert by_name["must"].action == KEEP
    assert by_name["exc"].action == KEEP
    assert "Marked must breed" in by_name["must"].reasons
    assert by_name["a"].action == ADVENTURE and by_name["b"].action == ADVENTURE


def test_rare_seven_is_kept_unless_excluded_from_breeding(class_data):
    cats = [
        _cat(1, "lucky", _stats(lck=7)),
        _cat(2, "excluded", _stats(dex=7), blacklisted=True),
        _cat(3, "x", _stats()),
        _cat(4, "y", _stats()),
        _cat(5, "z", _stats()),
    ]
    by_name, _ = _run(cats)
    assert by_name["lucky"].action == KEEP
    assert by_name["lucky"].reasons == ["Only cat with a 7 in LCK"]
    assert by_name["excluded"].action != KEEP


def test_common_seven_is_not_a_reason_to_keep(class_data):
    cats = [_cat(i, f"c{i}", _stats(spd=7)) for i in range(3)]
    by_name, _ = _run(cats)
    assert all(r.action != KEEP for r in by_name.values())


def test_party_has_distinct_classes_and_only_eligible_cats(class_data):
    cats = [
        _cat(1, "away", _stats(str_=6, con=6), adventured=True),
        _cat(2, "locked", _stats(int_=6)),
        _cat(3, "p", _stats(str_=6, spd=6)),
        _cat(4, "q", _stats(int_=6, cha=6)),
        _cat(5, "r", _stats()),
    ]
    by_name, recs = _run(cats, accessible=[1, 3, 4, 5])
    party = [r for r in recs if r.action == ADVENTURE]
    assert len(party) == 2
    assert len({r.class_fit.name for r in party}) == 2
    assert {r.cat.name for r in party} <= {"p", "q", "r"}
    assert by_name["away"].reasons[0] == "Has been on an adventure"
    assert by_name["locked"].reasons[0] == "Not able to go on an adventure yet"


def test_donate_and_spare(class_data):
    cats = [_cat(i, f"c{i}", _stats()) for i in range(4)]
    by_name, recs = _run(cats, donate={"c0", "c1", "c2", "c3"})
    actions = sorted(r.action for r in recs)
    assert actions.count(ADVENTURE) == 2
    assert actions.count(DONATE) == 2
    for r in recs:
        if r.action == ADVENTURE:
            assert "would otherwise be a donation candidate" in r.reasons
        else:
            assert r.reasons == ["Base sum low"]


def test_no_class_data_means_no_party(class_data):
    cats = [_cat(i, f"c{i}", _stats()) for i in range(3)]
    by_name, recs = _run(cats, classes=())
    assert not [r for r in recs if r.action == ADVENTURE]
    assert all(r.action == NO_ACTION and r.reasons == ["Spare for a later adventure"] for r in recs)


def test_sorted_by_action_then_sum(class_data):
    cats = [
        _cat(1, "low", _stats(), must_breed=True),
        _cat(2, "high", _stats(str_=6, dex=6), must_breed=True),
    ]
    _, recs = _run(cats)
    assert [r.cat.name for r in recs] == ["high", "low"]


def test_breeding_stock_floor_keeps_best_and_both_sexes(class_data):
    cats = [
        _cat(1, "f_best", _stats(str_=6, dex=6), sex="F"),
        _cat(2, "f_next", _stats(str_=6), sex="F"),
        _cat(3, "f_low", _stats(), sex="F"),
        _cat(4, "m_low", _stats(str_=4), sex="M"),
        _cat(5, "excluded_m", _stats(str_=6, dex=6), sex="M", blacklisted=True),
        _cat(6, "f_mid", _stats(dex=6), sex="F"),
    ]
    names = [c.name for c in cats]
    by_name, _ = _run(cats, donate=set(names), keep_min=3, keep_per_sex=1)
    kept = {n for n, r in by_name.items() if r.action == KEEP}
    assert "m_low" in kept            # only eligible male
    assert "f_best" in kept           # best female
    assert "excluded_m" not in kept   # excluded from breeding
    assert len(kept) == 3
    assert by_name["m_low"].reasons[0].startswith("One of your best male breeders")


def test_donation_reason_is_plain_english(class_data):
    cats = [_cat(i, f"c{i}", _stats()) for i in range(3)]
    recs = recommend_actions(
        cats, [], ("Fighter",),
        is_exceptional=lambda c: False,
        donation_reason=lambda c: "base sum 30 <= 34, top base stat 5 <= 6",
        keep_min=0, keep_per_sex=0,
    )
    assert recs[0].reasons == ["Base stat total is only 30; best base stat is only 5"]
