"""Ask Claude reply rendering (mewgenics.views.chat_render)."""
import os
import sys
from types import SimpleNamespace

_proj_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(_proj_root, "src"))

from mewgenics.views.chat_render import NameLinker, cat_card_html, markdown_to_html  # noqa: E402


def test_table_inside_a_numbered_list_renders_as_a_table():
    md = "1. **Donate**\n   - Jafar\n2. **Keep 2**\n| Cat | Role |\n|---|---|\n| A | x |\n| B | y |\n3. Next"
    out = markdown_to_html(md)
    assert "<table" in out and out.count("<tr>") == 3
    assert "<th>Cat</th>" in out and "<td>B</td>" in out
    assert '<ol start="3">' in out           # numbering carries on after the table
    assert "|---|" not in out


def test_inline_formatting_and_safe_links():
    out = markdown_to_html("**bold** *it* `a<b` [wiki](https://example.com/x) [bad](javascript:alert(1))")
    assert "<b>bold</b>" in out and "<i>it</i>" in out
    assert "<code>a&lt;b</code>" in out
    assert '<a href="https://example.com/x">wiki</a>' in out
    assert "javascript" not in out


def test_emoji_dropped_and_html_escaped():
    out = markdown_to_html("Skip ❌ this <script>x</script>")
    assert "❌" not in out and "<script>" not in out


def test_cat_names_link_outside_code_and_tags():
    link = NameLinker([("Fat Baby", 136), ("Fat", 9), ("Nino", 5)])
    out = markdown_to_html("**Fat Baby** and Nino, not Ninotchka or `Nino`.", link)
    assert '<a href="cat:136">Fat Baby</a>' in out
    assert 'href="cat:9"' not in out           # longest name wins
    assert out.count('href="cat:5"') == 1      # not in Ninotchka, not in code


def test_stats_card_highlights_sevens():
    cat = SimpleNamespace(name="Gelatina", base_stats={"STR": 5, "LCK": 7}, gender_display="F",
                          age=8, room_display="Attic", cat_class="", must_breed=True,
                          is_blacklisted=False, has_adventured=False, sexuality="bi",
                          lovers=[SimpleNamespace(name="Nino")], haters=[], mutations=[], disorders=[])
    card = cat_card_html(cat, can_adventure=True, donation_reason="low stats")
    assert "Gelatina" in card and "Must breed" in card and "Lovers: Nino" in card
    assert "font-weight:700" in card and "<b>12</b>" in card
    assert "Donation candidate: low stats" in card
