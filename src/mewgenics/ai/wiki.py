"""Read the Mewgenics community wiki as plain text, for Claude.

Uses the wiki's MediaWiki API (search, and parse for page text) and turns the
page HTML into compact text: headings as ``##``, list items as ``-``, tables
as ``a | b | c`` rows, with navboxes, edit links and references dropped.
Responses are cached on disk for a week so repeat questions are quick.
No third-party packages: urllib and html.parser only.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from typing import Optional

WIKI_BASE = os.environ.get("MEWGENICS_WIKI_API", "https://mewgenics.wiki.gg/api.php")
WIKI_PAGE_URL = os.environ.get("MEWGENICS_WIKI_PAGE", "https://mewgenics.wiki.gg/wiki/")
USER_AGENT = "MewgenicsBreedingManager-wiki-tool/1.0 (read-only; cached)"
CACHE_TTL = 7 * 24 * 3600
MAX_CHARS = 12000
TIMEOUT = 20


class WikiError(ValueError):
    """Something Claude can report or retry (not found, offline)."""


# ── fetching + cache ────────────────────────────────────────────────────────

def _cache_dir() -> str:
    try:
        from mewgenics.utils.paths import APPDATA_CONFIG_DIR
        base = APPDATA_CONFIG_DIR
    except Exception:  # noqa: BLE001 - tools must work without the app package
        base = os.path.expanduser("~")
    path = os.path.join(base, "wiki_cache")
    os.makedirs(path, exist_ok=True)
    return path


def _api(params: dict) -> dict:
    params = {**params, "format": "json", "formatversion": "2"}
    url = WIKI_BASE + "?" + urllib.parse.urlencode(sorted(params.items()))
    key = hashlib.sha1(url.encode("utf-8")).hexdigest()
    cache_file = os.path.join(_cache_dir(), key + ".json")
    if os.path.exists(cache_file) and time.time() - os.path.getmtime(cache_file) < CACHE_TTL:
        with open(cache_file, encoding="utf-8") as f:
            return json.load(f)
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
        # Offline: fall back to a stale cached copy if there is one.
        if os.path.exists(cache_file):
            with open(cache_file, encoding="utf-8") as f:
                return json.load(f)
        raise WikiError(f"Couldn't reach the Mewgenics wiki ({exc}).") from exc
    if "error" in data:
        err = data["error"]
        if err.get("code") == "missingtitle":
            raise WikiError("No wiki page with that title. Use wiki_search to find the right one.")
        raise WikiError(f"Wiki error: {err.get('info') or err.get('code')}")
    with open(cache_file, "w", encoding="utf-8") as f:
        json.dump(data, f)
    return data


# ── HTML to text ────────────────────────────────────────────────────────────

_SKIP_CLASSES = {
    "mw-editsection", "navbox", "toc", "reference", "references", "reflist",
    "mw-references-wrap", "noprint", "printfooter", "catlinks", "mw-empty-elt",
    "thumbcaption", "mw-jump-link", "navigation-not-searchable",
}
# Sections that only hold translations or citations.
_DROP_SECTIONS = {"other languages", "references", "gallery"}
_SKIP_TAGS = {"script", "style", "sup", "noscript"}
_VOID = {"br", "img", "hr", "input", "meta", "link", "wbr", "source", "col"}
_BLOCK = {"p", "div", "ul", "ol", "dl", "table", "blockquote", "pre", "section"}


class _TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out: list[str] = []
        self._stack: list[tuple[str, bool]] = []   # (tag, starts a skip)
        self._skip = 0
        self._row: Optional[list[str]] = None
        self._cell: Optional[list[str]] = None

    def _emit(self, text: str) -> None:
        if self._cell is not None:
            self._cell.append(text)
        else:
            self.out.append(text)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        classes = set((a.get("class") or "").split())
        skip = (tag in _SKIP_TAGS or bool(classes & _SKIP_CLASSES)
                or "display:none" in (a.get("style") or "").replace(" ", ""))
        if tag in _VOID:
            if skip:
                return
        else:
            self._stack.append((tag, skip))
            if skip:
                self._skip += 1
        if self._skip:
            return
        if tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self._emit("\n\n" + "#" * max(2, int(tag[1])) + " ")
        elif tag == "li":
            self._emit("\n- ")
        elif tag in ("dt",):
            self._emit("\n")
        elif tag == "dd":
            self._emit("\n  ")
        elif tag == "br":
            self._emit("\n")
        elif tag == "tr":
            self._row = []
        elif tag in ("td", "th") and self._row is not None:
            self._cell = []
        elif tag == "img" and a.get("alt") and self._cell is not None:
            # Icons in tables often carry the only label (e.g. a stat icon).
            self._emit(a["alt"].rsplit(".", 1)[0])
        elif tag in _BLOCK:
            self._emit("\n")

    def handle_startendtag(self, tag, attrs):
        # <x/>: void tags have no end; others open and close at once.
        self.handle_starttag(tag, attrs)
        if tag not in _VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if tag in _VOID or not any(t == tag for t, _ in self._stack):
            return  # stray end tag: ignore rather than unwind everything
        # Pop to the matching tag; tolerate sloppy HTML.
        while self._stack:
            open_tag, started_skip = self._stack.pop()
            if started_skip:
                self._skip -= 1
            if open_tag == tag:
                break
        if self._skip:
            return
        if tag in ("td", "th") and self._row is not None and self._cell is not None:
            self._row.append(" ".join("".join(self._cell).split()))
            self._cell = None
        elif tag == "tr" and self._row is not None:
            if any(self._row):
                self.out.append("\n" + " | ".join(self._row))
            self._row = None
        elif tag in _BLOCK or tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self._emit("\n")

    def handle_data(self, data):
        if not self._skip:
            self._emit(data)


def html_to_text(html: str) -> str:
    p = _TextExtractor()
    p.feed(html)
    p.close()
    text = "".join(p.out)
    text = re.sub(r"[ \t\u00a0]+", " ", text)
    text = re.sub(r" *\n *", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


# ── tools ───────────────────────────────────────────────────────────────────

def wiki_search(query: str, limit: int = 8) -> dict:
    """Search the Mewgenics wiki. Returns page titles with a short snippet each."""
    limit = max(1, min(int(limit or 8), 20))
    data = _api({"action": "query", "list": "search", "srsearch": query,
                 "srlimit": limit, "srprop": "snippet"})
    hits = data.get("query", {}).get("search", [])
    return {
        "query": query,
        "results": [{"title": h["title"], "snippet": html_to_text(h.get("snippet", ""))}
                    for h in hits],
        "note": None if hits else "No matches. Try a shorter or different word.",
    }


def wiki_page(title: str, section: str = "") -> dict:
    """Read a wiki page as plain text, or one section of it by heading."""
    meta = _api({"action": "parse", "page": title, "prop": "sections", "redirects": 1})
    parsed = meta.get("parse", {})
    real_title = parsed.get("title", title)
    sections = [{"index": s["index"], "heading": html_to_text(s["line"]), "level": int(s["level"])}
                for s in parsed.get("sections", []) if str(s.get("index", "")).isdigit()
                and html_to_text(s["line"]).lower() not in _DROP_SECTIONS]
    params = {"action": "parse", "page": real_title, "prop": "text", "disablelimitreport": 1,
              "disableeditsection": 1}
    if section:
        want = section.strip().lower()
        match = next((s for s in sections if s["heading"].lower() == want), None) or next(
            (s for s in sections if want in s["heading"].lower()), None)
        if match is None:
            raise WikiError(f"No section '{section}' on {real_title}. Sections: "
                            + ", ".join(s["heading"] for s in sections))
        params["section"] = match["index"]
    text = html_to_text(_api(params).get("parse", {}).get("text", ""))
    for heading in _DROP_SECTIONS:
        # Cut "## Other languages" etc. and everything under it, up to the next ## heading.
        text = re.sub(rf"(?ims)^## {re.escape(heading)}\n.*?(?=^## |\Z)", "", text).strip()
    truncated = len(text) > MAX_CHARS
    if truncated:
        text = text[:MAX_CHARS].rsplit("\n", 1)[0]
    return {
        "title": real_title,
        "url": WIKI_PAGE_URL + urllib.parse.quote(real_title.replace(" ", "_")),
        "section": section or None,
        "sections": [s["heading"] for s in sections],
        "text": text,
        "truncated": truncated,
        "note": "Text was cut short; ask for one of the sections to read the rest." if truncated else None,
    }
