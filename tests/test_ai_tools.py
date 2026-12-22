"""Read-only Claude tools over a save (mewgenics.ai.tools)."""
import json
import os
import sys
import zipfile
from types import SimpleNamespace

import pytest

_proj_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(_proj_root, "src"))

from mewgenics.ai.tools import (  # noqa: E402
    TOOLS, SaveContext, ToolError, call_tool, find_cat, json_schema, list_cats, save_overview,
)


def _cat(key, name, *, status="In House", lck=5, sex="F"):
    stats = {s: 5 for s in ("STR", "DEX", "CON", "INT", "SPD", "CHA")}
    stats["LCK"] = lck
    return SimpleNamespace(
        db_key=key, name=name, status=status, base_stats=stats, total_stats=stats,
        gender_display=sex, age=3, room_display="Attic", cat_class="",
        must_breed=False, is_blacklisted=False, has_adventured=False, is_pinned=False,
        aggression=0.1, libido=0.5,
    )


@pytest.fixture
def ctx():
    cats = [
        _cat(1, "Gelatina", lck=7),
        _cat(2, "Gelato"),
        _cat(3, "Denise", lck=7, sex="M"),
        _cat(4, "Old Denise", status="Gone"),
        _cat(5, "Twin"),
        _cat(6, "Twin", status="Gone"),
    ]
    return SaveContext(cats=cats, accessible_keys={1, 2, 3}, save_path="x.sav")


def test_find_cat_by_key_exact_prefix_and_substring(ctx):
    assert find_cat(ctx, "3").name == "Denise"
    assert find_cat(ctx, "denise").db_key == 3          # exact beats substring
    assert find_cat(ctx, "gelati").db_key == 1          # unique prefix
    assert find_cat(ctx, "old").db_key == 4             # substring
    assert find_cat(ctx, "twin").db_key == 5            # living cat wins a repeated name


def test_find_cat_ambiguous_and_missing(ctx):
    with pytest.raises(ToolError, match="several cats"):
        find_cat(ctx, "gel")
    with pytest.raises(ToolError, match="No cat called"):
        find_cat(ctx, "nobody")


def test_overview_counts_and_sevens(ctx):
    out = save_overview(ctx)
    assert out["in_house"] == 4 and out["gone"] == 2
    assert out["base_7_holders_in_house"]["LCK"] == ["Gelatina", "Denise"]
    assert out["can_adventure"] == 3


def test_list_cats_filters_sorts_and_validates(ctx):
    out = list_cats(ctx, status="house", sort_by="lck", limit=2)
    assert out["count"] == 4 and [c["name"] for c in out["cats"]] == ["Gelatina", "Denise"]
    assert list_cats(ctx, status="gone")["count"] == 2
    with pytest.raises(ToolError):
        list_cats(ctx, status="sideways")
    with pytest.raises(ToolError):
        list_cats(ctx, sort_by="vibes")


def test_call_tool_requires_arguments(ctx):
    with pytest.raises(ToolError, match="Missing argument: cat"):
        call_tool(ctx, "get_cat", {})


def test_every_tool_has_a_schema_and_description():
    for name, (_fn, doc, params) in TOOLS.items():
        schema = json_schema(name)
        assert doc and schema["type"] == "object"
        assert set(schema["properties"]) == set(params)
    assert json_schema("pair_report")["required"] == ["cat_a", "cat_b"]


def test_tools_on_a_real_save(tmp_path):
    zip_path = os.path.join(_proj_root, "tools", "saves", "saves.zip")
    if not os.path.exists(zip_path):
        pytest.skip("saves.zip not available")
    with zipfile.ZipFile(zip_path) as zf:
        target = tmp_path / "21cats.sav"
        target.write_bytes(zf.read("21cats.sav"))
    from mewgenics.ai.mcp_server import load_context
    real = load_context(str(target))
    house = [c for c in real.cats if c.status == "In House"]
    assert house
    a, b = house[0], house[1]
    # Every tool runs and returns JSON-able data.
    for name, args in [
        ("save_overview", {}), ("list_cats", {}), ("get_cat", {"cat": str(a.db_key)}),
        ("pair_report", {"cat_a": str(a.db_key), "cat_b": str(b.db_key)}),
        ("best_partners", {"cat": str(a.db_key)}), ("recommended_actions", {}),
        ("suggest_party", {}),
    ]:
        json.dumps(call_tool(real, name, args), default=str)
    report = call_tool(real, "pair_report", {"cat_a": str(a.db_key), "cat_b": str(b.db_key)})
    assert 0 <= report["birth_defect_risk_percent"] <= 100
    lo, hi = report["kitten_sum_range"]
    assert lo <= hi


# ── wiki ─────────────────────────────────────────────────────────────────────

from mewgenics.ai import wiki  # noqa: E402

_PAGE_HTML = """<div class="mw-parser-output">
<p>Mages use <b>INT</b>.<sup class="reference">[1]</sup></p>
<div class="toc">Contents 1 Stats</div>
<h2><span class="mw-headline">Stats</span><span class="mw-editsection">[edit]</span></h2>
<table><tr><th>Stat</th><th>Bonus</th></tr><tr><td><img alt="INT.png"></td><td>+2</td></tr></table>
<ul><li>Fireball</li><li>Blink</li></ul>
<div class="navbox">Classes: Fighter Mage Tank</div>
</div>"""


def test_html_to_text_keeps_content_and_drops_chrome():
    text = wiki.html_to_text(_PAGE_HTML)
    assert "Mages use INT." in text
    assert "## Stats" in text
    assert "Stat | Bonus" in text and "INT | +2" in text
    assert "- Fireball" in text and "- Blink" in text
    for junk in ("[1]", "[edit]", "Contents", "Classes:"):
        assert junk not in text


def test_wiki_tools_with_fake_api(monkeypatch, ctx):
    def fake_api(params):
        if params.get("list") == "search":
            return {"query": {"search": [{"title": "Mage", "snippet": 'A <span class="searchmatch">mage</span>'}]}}
        if params.get("prop") == "sections":
            return {"parse": {"title": "Mage", "sections": [
                {"index": "1", "line": "Stats", "level": "2"}]}}
        assert params.get("section") in (None, "1")
        return {"parse": {"text": _PAGE_HTML}}

    monkeypatch.setattr(wiki, "_api", fake_api)
    found = call_tool(ctx, "wiki_search", {"query": "mage"})
    assert found["results"] == [{"title": "Mage", "snippet": "A mage"}]
    page = call_tool(ctx, "wiki_page", {"title": "mage"})
    assert page["title"] == "Mage" and page["sections"] == ["Stats"]
    assert page["url"].endswith("/wiki/Mage")
    assert call_tool(ctx, "wiki_page", {"title": "Mage", "section": "stat"})["section"] == "stat"
    with pytest.raises(ToolError, match="No section"):
        call_tool(ctx, "wiki_page", {"title": "Mage", "section": "lore"})


def test_wiki_offline_is_a_tool_error(monkeypatch, tmp_path, ctx):
    monkeypatch.setattr(wiki, "_cache_dir", lambda: str(tmp_path))
    monkeypatch.setattr(wiki, "WIKI_BASE", "http://127.0.0.1:9/api.php")
    with pytest.raises(ToolError, match="Couldn't reach"):
        call_tool(ctx, "wiki_search", {"query": "mage"})


# ── birth defects, mutations, inbreeding ─────────────────────────────────────

def test_traits_parse_the_apps_mutation_tooltips():
    from mewgenics.ai.tools import _traits
    out = _traits([("Leg Birth Defect",
                    "Leg Birth Defect (ID 706)\nLeg Birth Defect\n-1 SPD\nAffects: Left Leg, Right Leg")])
    assert out == [{"name": "Leg Birth Defect", "effect": "-1 SPD", "body_parts": "Left Leg, Right Leg"}]


def test_summary_and_get_cat_show_defects_and_current_stats(ctx):
    cat = ctx.cats[0]
    cat.defects = ["Leg Birth Defect"]
    cat.defect_chip_items = [("Leg Birth Defect", "Leg Birth Defect (ID 706)\nLeg Birth Defect\n-1 SPD")]
    cat.mutations, cat.mutation_chip_items, cat.disorders = [], [], []
    cat.total_stats = {**cat.base_stats, "SPD": 4}
    cat.mutation_stat_bonus = {"SPD": -1, "STR": 0}
    cat.inbredness = 0.263
    cat.lovers, cat.haters, cat.children = [], [], []
    cat.parent_a = cat.parent_b = None
    row = list_cats(ctx, sort_by="lck")["cats"][0]
    assert row["birth_defects"] == ["Leg Birth Defect"]
    assert row["current_stats"]["SPD"] == 4 and row["inbreeding_percent"] == 26.3
    full = call_tool(ctx, "get_cat", {"cat": "Gelatina"})
    assert full["birth_defects"][0]["effect"] == "-1 SPD"
    assert full["mutation_and_defect_stat_mods"] == {"SPD": -1}


def test_pedigree_inbreeding_replaces_the_parsed_sexuality_value():
    from save_parser import apply_pedigree_inbreeding

    def cat(key, a=None, b=None, raw=0.9):
        gen = 0 if a is None else max(a.generation, b.generation) + 1
        return SimpleNamespace(db_key=key, parent_a=a, parent_b=b, inbredness=raw,
                               parsed_inbredness=raw, generation=gen)

    mom, dad = cat(1), cat(2)
    kid1, kid2 = cat(3, mom, dad), cat(4, mom, dad)
    inbred = cat(5, kid1, kid2)
    override = cat(6, kid1, kid2)
    override.inbredness = 0.5        # manual calibration override is kept
    apply_pedigree_inbreeding([mom, dad, kid1, kid2, inbred, override])
    assert mom.inbredness == 0.0 and kid1.inbredness == 0.0
    assert inbred.inbredness == 0.25  # full siblings
    assert override.inbredness == 0.5
