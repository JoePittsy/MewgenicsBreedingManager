"""Render Ask Claude replies (Markdown) as Qt rich text, and cat stats cards.

Qt's own Markdown reader drops tables that sit inside a list and has no hook
for adding links, so replies go through this small renderer instead. It
covers what Claude writes: headings, paragraphs, bullet and numbered lists
(nested by indent), tables, fenced code, rules, **bold**, *italic*, `code`
and [links](url). Known cat names become ``cat:<key>`` links, which the
chat view shows as a stats card on hover and opens in the roster on click.
"""
from __future__ import annotations

import html
import re
from typing import Callable, Iterable, Optional

from mewgenics import theme

STAT_NAMES = ("STR", "DEX", "CON", "INT", "SPD", "CHA", "LCK")

# Pictographs (and the dingbats/symbols blocks) are dropped: the app uses words, not emoji.
_EMOJI = re.compile("[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D]")

_TABLE_ROW = re.compile(r"^\s*\|.*\|\s*$")
_TABLE_RULE = re.compile(r"^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$")
_LIST_ITEM = re.compile(r"^(\s*)([-*+]|\d+[.)])\s+(.*)$")
_HEADING = re.compile(r"^\s*(#{1,6})\s+(.*?)\s*#*\s*$")
_RULE = re.compile(r"^\s*([-*_])(\s*\1){2,}\s*$")
_FENCE = re.compile(r"^\s*(```|~~~)")


class NameLinker:
    """Turns known cat names in escaped text into ``cat:<key>`` links."""

    def __init__(self, names: Iterable[tuple[str, int]] = ()):
        self._keys: dict[str, int] = {}
        for name, key in names:
            if name and name.strip() and name not in self._keys:
                self._keys[name] = key
        if self._keys:
            alts = sorted((re.escape(html.escape(n, quote=False)) for n in self._keys), key=len, reverse=True)
            self._re = re.compile(r"(?<![\w&])(" + "|".join(alts) + r")(?![\w])")
        else:
            self._re = None

    def __call__(self, escaped: str) -> str:
        if self._re is None:
            return escaped
        return self._re.sub(
            lambda m: f'<a href="cat:{self._keys[html.unescape(m.group(1))]}">{m.group(1)}</a>',
            escaped)


def _inline(text: str, link_names: Callable[[str], str]) -> str:
    out = []
    # Code spans first, so nothing inside them is formatted or linked.
    for i, part in enumerate(re.split(r"(`[^`]+`)", text)):
        if i % 2:
            out.append(f"<code>{html.escape(part[1:-1])}</code>")
            continue
        s = html.escape(part, quote=False)
        links: list[str] = []

        def keep_link(m):
            url = html.unescape(m.group(2))
            if not re.match(r"https?://", url):
                return m.group(1)
            links.append(f'<a href="{html.escape(url)}">{m.group(1)}</a>')
            return f"\x00{len(links) - 1}\x00"

        s = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", keep_link, s)
        s = re.sub(r"\*\*(.+?)\*\*|__(.+?)__", lambda m: f"<b>{m.group(1) or m.group(2)}</b>", s)
        s = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<i>\1</i>", s)
        s = re.sub(r"(?<![\w])_(?!\s)(.+?)(?<!\s)_(?![\w])", r"<i>\1</i>", s)
        # Link names only in text, never inside a tag.
        s = "".join(seg if seg.startswith("<") else link_names(seg)
                    for seg in re.split(r"(<[^>]+>)", s))
        s = re.sub(r"\x00(\d+)\x00", lambda m: links[int(m.group(1))], s)
        out.append(s)
    return "".join(out)


def _cells(line: str) -> list[str]:
    line = line.strip()
    if line.startswith("|"):
        line = line[1:]
    if line.endswith("|"):
        line = line[:-1]
    return [c.strip() for c in re.split(r"(?<!\\)\|", line)]


def markdown_to_html(text: str, link_names: Optional[Callable[[str], str]] = None) -> str:
    link = link_names or (lambda s: s)
    lines = _EMOJI.sub("", text or "").replace("\r\n", "\n").split("\n")
    out: list[str] = []
    para: list[str] = []
    lists: list[tuple[int, str]] = []   # open lists: (indent, "ul"|"ol")
    li_open = False

    def flush_para():
        if para:
            out.append("<p>" + _inline(" ".join(para), link) + "</p>")
            para.clear()

    def close_lists(to_indent: int = -1):
        nonlocal li_open
        while lists and lists[-1][0] > to_indent:
            if li_open:
                out.append("</li>")
            out.append(f"</{lists.pop()[1]}>")
            li_open = bool(lists)

    def close_blocks():
        flush_para()
        close_lists()

    i = 0
    while i < len(lines):
        line = lines[i]
        if _FENCE.match(line):
            close_blocks()
            fence = _FENCE.match(line).group(1)
            body = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith(fence):
                body.append(lines[i])
                i += 1
            out.append("<pre>" + html.escape("\n".join(body)) + "</pre>")
            i += 1
            continue
        # A table: a header row then a |---| rule. Allowed anywhere, even inside a list item.
        if _TABLE_ROW.match(line) and i + 1 < len(lines) and _TABLE_RULE.match(lines[i + 1]):
            close_blocks()
            head = _cells(line)
            i += 2
            rows = []
            while i < len(lines) and _TABLE_ROW.match(lines[i]):
                rows.append(_cells(lines[i]))
                i += 1
            t = ['<table cellspacing="0" cellpadding="5"><tr>']
            t += [f"<th>{_inline(c, link)}</th>" for c in head]
            t.append("</tr>")
            for r in rows:
                r = (r + [""] * len(head))[:len(head)]
                t.append("<tr>" + "".join(f"<td>{_inline(c, link)}</td>" for c in r) + "</tr>")
            t.append("</table>")
            out.append("".join(t))
            continue
        if not line.strip():
            flush_para()
            i += 1
            continue
        m = _HEADING.match(line)
        if m:
            close_blocks()
            level = min(4, max(2, len(m.group(1)) + 1))
            out.append(f"<h{level}>{_inline(m.group(2), link)}</h{level}>")
            i += 1
            continue
        if _RULE.match(line):
            close_blocks()
            out.append("<hr>")
            i += 1
            continue
        m = _LIST_ITEM.match(line)
        if m:
            flush_para()
            indent = len(m.group(1).expandtabs(4))
            kind = "ol" if m.group(2)[0].isdigit() else "ul"
            close_lists(indent)
            if not lists or lists[-1][0] < indent:
                start = ""
                if kind == "ol":
                    n = int(re.match(r"\d+", m.group(2)).group())
                    start = f' start="{n}"' if n != 1 else ""
                out.append(f"<{kind}{start}>")
                lists.append((indent, kind))
            elif li_open:
                out.append("</li>")
            out.append("<li>" + _inline(m.group(3), link))
            li_open = True
            i += 1
            continue
        if lists and line.startswith((" ", "\t")) and li_open:
            out.append(" " + _inline(line.strip(), link))   # continuation of a list item
            i += 1
            continue
        close_lists()
        para.append(line.strip())
        i += 1
    close_blocks()
    return "\n".join(out)


def chat_css() -> str:
    return theme.doc_css() + (
        f"p {{ margin-top: 2px; margin-bottom: 6px; }}"
        f"ul, ol {{ margin-top: 2px; margin-bottom: 6px; }}"
        f"li {{ margin-bottom: 2px; }}"
        f"h2, h3, h4 {{ color: {theme.T0}; margin-top: 8px; margin-bottom: 4px; }}"
        f"table {{ margin-top: 4px; margin-bottom: 8px; border-color: {theme.N5}; }}"
        f"code {{ background: {theme.N3}; color: {theme.T0}; }}"
        f"pre {{ background: {theme.N3}; color: {theme.T0}; padding: 6px; }}"
        f"a {{ color: {theme.INFO}; text-decoration: none; }}"
        f".who {{ color: {theme.T2}; font-weight: 600; margin-top: 10px; margin-bottom: 2px; }}"
        f".note {{ color: {theme.WARN}; }}"
    )


# ── stats card ──────────────────────────────────────────────────────────────

def _names(cats) -> str:
    return ", ".join(html.escape(c.name) for c in cats if c is not None) or "none"


def cat_card_html(cat, *, can_adventure: Optional[bool] = None,
                  donation_reason: Optional[str] = None, exceptional: bool = False) -> str:
    """A compact stats card for a tooltip."""
    stats = dict(getattr(cat, "base_stats", None) or {})
    total = sum(stats.values())
    head = " · ".join(str(x) for x in (
        getattr(cat, "gender_display", ""), f"age {cat.age}" if getattr(cat, "age", None) is not None else "",
        getattr(cat, "room_display", "") or getattr(cat, "status", ""),
        getattr(cat, "cat_class", "") or "") if x)
    cells_h = "".join(f'<td align="center" style="color:{theme.T2}">{s}</td>' for s in STAT_NAMES)
    cells_v = []
    for s in STAT_NAMES:
        v = stats.get(s, 0)
        color = theme.stat_text_color(v).name()
        weight = "font-weight:700;" if v >= 7 else ""
        cells_v.append(f'<td align="center" style="color:{color};{weight}">{v}</td>')
    lines = []
    flags = []
    if getattr(cat, "must_breed", False):
        flags.append("Must breed")
    if exceptional:
        flags.append("Exceptional breeder")
    if getattr(cat, "is_blacklisted", False):
        flags.append("Excluded from breeding")
    if getattr(cat, "has_adventured", False):
        flags.append("Has been on an adventure")
    elif can_adventure:
        flags.append("Can go on an adventure")
    if flags:
        lines.append(" · ".join(flags))
    if donation_reason:
        lines.append(f'<span style="color:{theme.WARN}">Donation candidate: {html.escape(donation_reason)}</span>')
    sexuality = getattr(cat, "sexuality", None)
    if sexuality and str(sexuality).lower() != "straight":
        lines.append(f"Sexuality: {html.escape(str(sexuality))}")
    if getattr(cat, "lovers", None):
        lines.append(f"Lovers: {_names(cat.lovers)}")
    if getattr(cat, "haters", None):
        lines.append(f"Hates: {_names(cat.haters)}")
    defects = [str(x) for x in (getattr(cat, "defects", None) or [])]
    if defects:
        lines.append(f'<span style="color:{theme.BAD}">Birth defects: {html.escape(", ".join(defects))}</span>')
    inbred = getattr(cat, "inbredness", None)
    if isinstance(inbred, (int, float)) and inbred >= 0.10:
        lines.append(f"Inbreeding: {inbred * 100:.0f}%")
    for label, attr in (("Mutations", "mutations"), ("Disorders", "disorders")):
        items = [str(x) for x in (getattr(cat, attr, None) or [])]
        if items:
            lines.append(f"{label}: {html.escape(', '.join(items[:6]))}" + (" …" if len(items) > 6 else ""))
    current = dict(getattr(cat, "total_stats", None) or {})
    now_row = ""
    if current and any(current.get(s, 0) != stats.get(s, 0) for s in STAT_NAMES):
        cells = []
        for s in STAT_NAMES:
            v, base = current.get(s, 0), stats.get(s, 0)
            color = theme.BAD if v < base else theme.GOOD if v > base else theme.T2
            cells.append(f'<td align="center" style="color:{color}">{v}</td>')
        now_row = f'<tr>{"".join(cells)}<td style="color:{theme.T2}">now</td></tr>'
    extra = "".join(f'<p style="margin:2px 0">{ln}</p>' for ln in lines)
    return (
        f'<p style="margin:0"><b>{html.escape(cat.name)}</b>'
        f' <span style="color:{theme.T2}">{html.escape(head)}</span></p>'
        f'<table cellspacing="0" cellpadding="3" style="margin-top:4px"><tr>{cells_h}'
        f'<td style="color:{theme.T2}">Sum</td></tr><tr>{"".join(cells_v)}'
        f'<td align="center"><b>{total}</b></td></tr>{now_row}</table>{extra}'
    )
