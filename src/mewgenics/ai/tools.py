"""Read-only questions about a loaded save, for Claude.

Plain functions over a :class:`SaveContext` that return JSON-able dicts. The
standalone MCP server (``mewgenics.ai.mcp_server``) and the in-app chat panel
(``mewgenics.views.assistant``) both expose these same functions as tools.
Nothing here changes the save or the app's state.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Iterable, Optional

from save_parser import STAT_NAMES, can_breed, risk_percent

_FIELDS = ("name", "key", "sex", "age", "room", "status")


@dataclass
class SaveContext:
    cats: list
    accessible_keys: set[int] = field(default_factory=set)
    save_path: str = ""

    @property
    def house(self) -> list:
        return [c for c in self.cats if c.status == "In House"]


class ToolError(ValueError):
    """A question Claude can fix and retry (unknown or ambiguous cat name)."""


# ── helpers ──────────────────────────────────────────────────────────────────

def _base_sum(cat) -> int:
    return int(sum((cat.base_stats or {}).values()))


def _flags(cat, ctx: SaveContext) -> dict:
    from mewgenics.utils.cat_analysis import _donation_candidate_reason, _is_exceptional_breeder
    return {
        "must_breed": bool(cat.must_breed),
        "excluded_from_breeding": bool(cat.is_blacklisted),
        "pinned": bool(getattr(cat, "is_pinned", False)),
        "has_adventured": bool(cat.has_adventured),
        "can_adventure": cat.status == "In House" and cat.db_key in ctx.accessible_keys
        and not cat.has_adventured,
        "exceptional_breeder": bool(_is_exceptional_breeder(cat)),
        "donation_candidate": _donation_candidate_reason(cat),
    }


def _traits(chip_items) -> list[dict]:
    """[(name, tooltip)] -> [{name, effect, body_parts}] from the app's mutation chips."""
    out = []
    for name, tip in chip_items or []:
        lines = [ln.strip() for ln in str(tip or "").split("\n") if ln.strip()]
        affects = next((ln.split(":", 1)[1].strip() for ln in lines if ln.startswith("Affects:")), None)
        effect = [ln for ln in lines[1:] if ln != name and not ln.startswith("Affects:")
                  and "(ID " not in ln]
        out.append({"name": name, "effect": "; ".join(effect) or None, "body_parts": affects})
    return out


def _inbreeding_percent(cat) -> Optional[float]:
    v = getattr(cat, "inbredness", None)
    return round(float(v) * 100, 1) if isinstance(v, (int, float)) else None


def _summary(cat, ctx: SaveContext) -> dict:
    return {
        "name": cat.name,
        "key": cat.db_key,
        "sex": cat.gender_display,
        "age": cat.age,
        "room": cat.room_display,
        "status": cat.status,
        "class": getattr(cat, "cat_class", "") or None,
        "base_stats": dict(cat.base_stats or {}),
        "base_sum": _base_sum(cat),
        "current_stats": dict(getattr(cat, "total_stats", None) or {}),
        "birth_defects": list(getattr(cat, "defects", None) or []),
        "mutations": list(getattr(cat, "mutations", None) or []),
        "disorders": list(getattr(cat, "disorders", None) or []),
        "inbreeding_percent": _inbreeding_percent(cat),
        **_flags(cat, ctx),
    }


def find_cat(ctx: SaveContext, name_or_key) -> object:
    """Resolve a cat by save key or name (exact, then unique prefix, then unique substring)."""
    text = str(name_or_key).strip()
    if text.isdigit():
        for c in ctx.cats:
            if c.db_key == int(text):
                return c
    low = text.lower()
    # Prefer living cats when names repeat across generations.
    ordered = sorted(ctx.cats, key=lambda c: (c.status == "Gone", c.db_key))
    for test in (lambda n: n == low, lambda n: n.startswith(low), lambda n: low in n):
        hits = [c for c in ordered if test((c.name or "").lower())]
        alive = [c for c in hits if c.status != "Gone"]
        pool = alive or hits
        if len(pool) == 1:
            return pool[0]
        if len(pool) > 1:
            names = ", ".join(f"{c.name} (key {c.db_key}, {c.status})" for c in pool[:10])
            raise ToolError(f"'{text}' matches several cats: {names}. Use the key.")
    raise ToolError(f"No cat called '{text}'. Use list_cats to see names.")


# ── tools ────────────────────────────────────────────────────────────────────

def save_overview(ctx: SaveContext) -> dict:
    """Counts by status, room and sex, plus who holds a base 7 in each stat."""
    house = ctx.house
    rooms: dict[str, int] = {}
    sexes: dict[str, int] = {}
    for c in house:
        rooms[c.room_display] = rooms.get(c.room_display, 0) + 1
        sexes[c.gender_display] = sexes.get(c.gender_display, 0) + 1
    sevens = {
        s: [c.name for c in house if (c.base_stats or {}).get(s, 0) >= 7] for s in STAT_NAMES
    }
    return {
        "save_file": ctx.save_path,
        "cats_total": len(ctx.cats),
        "in_house": len(house),
        "on_adventure": sum(1 for c in ctx.cats if c.status == "Adventure"),
        "gone": sum(1 for c in ctx.cats if c.status == "Gone"),
        "in_house_by_room": rooms,
        "in_house_by_sex": sexes,
        "can_adventure": sum(1 for c in house if c.db_key in ctx.accessible_keys and not c.has_adventured),
        "base_7_holders_in_house": sevens,
        "stat_names": list(STAT_NAMES),
    }


_SORTS = {
    "base_sum": lambda c: -_base_sum(c),
    "name": lambda c: (c.name or "").lower(),
    "age": lambda c: -(c.age or 0),
    **{s.lower(): (lambda s: lambda c: -(c.base_stats or {}).get(s, 0))(s) for s in STAT_NAMES},
}


def list_cats(ctx: SaveContext, status: str = "house", sort_by: str = "base_sum",
              limit: int = 200) -> dict:
    """Cats with stats and flags. status: house | adventure | gone | alive | all."""
    status = (status or "house").lower()
    pick = {
        "house": lambda c: c.status == "In House",
        "adventure": lambda c: c.status == "Adventure",
        "gone": lambda c: c.status == "Gone",
        "alive": lambda c: c.status != "Gone",
        "all": lambda c: True,
    }.get(status)
    if pick is None:
        raise ToolError("status must be one of house, adventure, gone, alive, all")
    key = _SORTS.get((sort_by or "base_sum").lower())
    if key is None:
        raise ToolError(f"sort_by must be one of {', '.join(_SORTS)}")
    cats = sorted((c for c in ctx.cats if pick(c)), key=key)
    limit = max(1, min(int(limit or 200), 500))
    return {"count": len(cats), "shown": min(len(cats), limit),
            "cats": [_summary(c, ctx) for c in cats[:limit]]}


def get_cat(ctx: SaveContext, cat: str) -> dict:
    """Everything known about one cat: stats (base and current, with what changes them),
    birth defects, mutations and disorders with their effects, inbreeding, abilities,
    equipment, personality, relationships and family."""
    c = find_cat(ctx, cat)

    def names(cats: Iterable) -> list[str]:
        return [x.name for x in cats if x is not None]

    out = _summary(c, ctx)
    out.update({
        "stats_note": "base_stats are what kittens inherit; current_stats add class, "
                      "mutation/defect and other modifiers",
        "class_stat_mods": dict(getattr(c, "class_stat_mods", None) or {}),
        "mutation_and_defect_stat_mods": {
            k: v for k, v in (getattr(c, "mutation_stat_bonus", None) or {}).items() if v},
        "birth_defects": _traits(getattr(c, "defect_chip_items", None)),
        "mutations": _traits(getattr(c, "mutation_chip_items", None)),
        "disorders": list(getattr(c, "disorders", []) or []),
        "abilities": list(getattr(c, "abilities", []) or []),
        "passive_abilities": [
            {"name": p, "tier": (getattr(c, "passive_tiers", None) or {}).get(p)}
            for p in getattr(c, "passive_abilities", []) or []],
        "equipment": [str(e) for e in getattr(c, "equipment", None) or []],
        "collar": None if getattr(c, "collar", None) in (None, "", "None") else c.collar,
        "aggression": c.aggression,
        "libido": c.libido,
        "sexuality": getattr(c, "sexuality", None),
        "lovers": names(c.lovers),
        "haters": names(c.haters),
        "parents": names((c.parent_a, c.parent_b)),
        "children": names(c.children),
        "generation": getattr(c, "generation", None),
        "tags": list(getattr(c, "tags", []) or []),
    })
    return out


def pair_report(ctx: SaveContext, cat_a: str, cat_b: str) -> dict:
    """Can two cats breed, the defect risk, and expected kitten stat ranges."""
    from breeding import pair_projection
    a, b = find_cat(ctx, cat_a), find_cat(ctx, cat_b)
    ok, why = can_breed(a, b)
    proj = pair_projection(a, b)
    return {
        "cat_a": a.name, "cat_b": b.name,
        "can_breed": ok, ("note" if ok else "cannot_breed_reason"): why or None,
        "birth_defect_risk_percent": round(risk_percent(a, b), 1),
        "kitten_stat_ranges": {s: list(proj.stat_ranges[s]) for s in STAT_NAMES},
        "kitten_expected_stats": {s: round(proj.expected_stats[s], 2) for s in STAT_NAMES},
        "kitten_sum_range": list(proj.sum_range),
        "stats_where_7_is_possible": list(proj.reachable_stats),
        "stats_where_7_is_certain": list(proj.locked_stats),
        "lovers": b in (a.lovers or []) or a in (b.lovers or []),
        "haters": b in (a.haters or []) or a in (b.haters or []),
        "parents_traits": {
            x.name: {"birth_defects": list(x.defects or []), "mutations": list(x.mutations or []),
                     "disorders": list(x.disorders or []),
                     "inbreeding_percent": _inbreeding_percent(x)} for x in (a, b)},
        "traits_note": "Kittens can inherit body parts, mutations and defects from a parent; "
                       "read wiki 'Breeding' (Kitten Birth Process) and 'Mutations' for the odds.",
    }


def best_partners(ctx: SaveContext, cat: str, limit: int = 8, max_risk_percent: float = 100.0) -> dict:
    """Rank the other cats in the house as partners for one cat."""
    from breeding import pair_projection
    c = find_cat(ctx, cat)
    rows = []
    for other in ctx.house:
        if other is c:
            continue
        ok, note = can_breed(c, other)
        if not ok:
            continue
        risk = risk_percent(c, other)
        if risk > max_risk_percent:
            continue
        proj = pair_projection(c, other)
        rows.append({
            "partner": other.name, "key": other.db_key, "sex": other.gender_display,
            "room": other.room_display, "risk_percent": round(risk, 1),
            "kitten_sum_range": list(proj.sum_range),
            "kitten_avg_expected": round(proj.avg_expected, 2),
            "stats_where_7_is_possible": list(proj.reachable_stats),
            "note": note or None,
        })
    rows.sort(key=lambda r: (-r["kitten_avg_expected"], r["risk_percent"]))
    limit = max(1, min(int(limit or 8), 50))
    return {"cat": c.name, "compatible_partners": len(rows), "partners": rows[:limit]}


def recommended_actions(ctx: SaveContext) -> dict:
    """Keep / adventure / donate / no action for every cat in the house, with reasons."""
    from mewgenics.utils.cat_analysis import _donation_candidate_reason, _is_exceptional_breeder
    from mewgenics.utils.class_suggest import available_classes
    from mewgenics.utils.recommendations import recommend_actions
    recs = recommend_actions(
        ctx.cats, ctx.accessible_keys, available_classes(ctx.cats),
        is_exceptional=_is_exceptional_breeder, donation_reason=_donation_candidate_reason,
    )
    out: dict[str, list] = {"keep": [], "adventure": [], "donate": [], "none": []}
    for r in recs:
        row = {"name": r.cat.name, "key": r.cat.db_key, "why": r.reason_text}
        if r.class_fit:
            row["class"] = r.class_fit.name
        out[r.action].append(row)
    return out


def suggest_party(ctx: SaveContext, size: int = 4, include_keepers: bool = False) -> dict:
    """Best adventure party with a different class each, from cats that can still go.

    By default cats recommended to keep for breeding stay home, matching the
    Recommended actions view."""
    from mewgenics.utils.class_suggest import available_classes, suggest_party as _suggest
    classes = available_classes(ctx.cats)
    pool = [c for c in ctx.house if c.db_key in ctx.accessible_keys and not c.has_adventured]
    if not include_keepers:
        keep = {row["key"] for row in recommended_actions(ctx)["keep"]}
        pool = [c for c in pool if c.db_key not in keep]
    pool.sort(key=lambda c: (_base_sum(c), (c.name or "").lower(), c.db_key))
    slots = _suggest(pool, classes, size=max(1, min(int(size or 4), 8)))
    return {
        "classes_considered": list(classes),
        "eligible_cats": len(pool),
        "party": [{"name": s.cat.name, "key": s.cat.db_key, "class": s.fit.name,
                   "fit_score": s.fit.score, "levelup_stats": list(s.fit.levelup_stats)}
                  for s in slots],
        "note": None if classes else "No class data: the game folder isn't set, so no party can be suggested.",
    }


def _wiki(fn):
    def run(ctx: SaveContext, **kwargs) -> dict:
        from mewgenics.ai.wiki import WikiError
        try:
            return fn(**kwargs)
        except WikiError as exc:
            raise ToolError(str(exc)) from exc
    run.__doc__ = fn.__doc__
    return run


def wiki_search(ctx: SaveContext, query: str, limit: int = 8) -> dict:
    """Search the Mewgenics community wiki for game rules: classes, abilities, mutations,
    disorders, breeding, furniture, events. Returns page titles and snippets."""
    from mewgenics.ai import wiki
    return _wiki(wiki.wiki_search)(ctx, query=query, limit=limit)


def wiki_page(ctx: SaveContext, title: str, section: str = "") -> dict:
    """Read a Mewgenics wiki page as plain text (tables as 'a | b' rows). Long pages
    are cut short: read the listed sections one at a time."""
    from mewgenics.ai import wiki
    return _wiki(wiki.wiki_page)(ctx, title=title, section=section)


# name -> (function, description, parameters as {name: (type, description, default or REQUIRED)})
REQUIRED = object()
TOOLS: dict[str, tuple] = {
    "save_overview": (save_overview, save_overview.__doc__, {}),
    "list_cats": (list_cats, list_cats.__doc__, {
        "status": (str, "house, adventure, gone, alive or all", "house"),
        "sort_by": (str, "base_sum, name, age or a stat name such as lck", "base_sum"),
        "limit": (int, "Maximum cats to return (1-500)", 200),
    }),
    "get_cat": (get_cat, get_cat.__doc__, {"cat": (str, "Cat name or save key", REQUIRED)}),
    "pair_report": (pair_report, pair_report.__doc__, {
        "cat_a": (str, "First cat name or key", REQUIRED),
        "cat_b": (str, "Second cat name or key", REQUIRED),
    }),
    "best_partners": (best_partners, best_partners.__doc__, {
        "cat": (str, "Cat name or key", REQUIRED),
        "limit": (int, "How many partners to return", 8),
        "max_risk_percent": (float, "Skip partners above this birth-defect risk", 100.0),
    }),
    "recommended_actions": (recommended_actions, recommended_actions.__doc__, {}),
    "suggest_party": (suggest_party, suggest_party.__doc__, {
        "size": (int, "Party size", 4),
        "include_keepers": (bool, "Also consider must-breed cats and exceptional breeders", False),
    }),
    "wiki_search": (wiki_search, wiki_search.__doc__, {
        "query": (str, "Words to search for, e.g. 'Necromancer' or 'inbreeding'", REQUIRED),
        "limit": (int, "How many results (1-20)", 8),
    }),
    "wiki_page": (wiki_page, wiki_page.__doc__, {
        "title": (str, "Exact page title from wiki_search", REQUIRED),
        "section": (str, "Optional section heading to read on its own", ""),
    }),
}


def call_tool(ctx: SaveContext, name: str, args: Optional[dict] = None) -> dict:
    fn, _doc, params = TOOLS[name]
    args = dict(args or {})
    kwargs = {}
    for pname, (_typ, _desc, default) in params.items():
        if pname in args and args[pname] is not None:
            kwargs[pname] = args[pname]
        elif default is REQUIRED:
            raise ToolError(f"Missing argument: {pname}")
    return fn(ctx, **kwargs)


SYSTEM_PROMPT = """You help a player of the game Mewgenics manage their cats, using \
read-only tools over their current save. Answer breeding, donation and adventure \
questions from the tool results; don't guess stats, names or relationships.

Each cat's birth defects, mutations and disorders, and their stat effects, are in \
list_cats and get_cat: always check them when judging a cat or a pair. A current stat \
below base usually means a defect or class penalty; get_cat says which.

Game facts: cats have seven base stats (STR, DEX, CON, INT, SPD, CHA, LCK); 7 is the \
cap and the breeding goal. Kittens inherit each stat from one parent. Only a male and \
a female (or a cat of unknown gender "?" with anyone) can have kittens; same-sex pairs \
never do. Breeding related \
cats raises the birth-defect risk. Each cat can go on one adventure. "Excluded from \
breeding" and "must breed" are the player's own marks.

For game rules (what a class, ability, mutation, disorder, item or event does, how \
breeding or inheritance works) use wiki_search then wiki_page, and name the wiki page you \
used. The save tools are the truth for this player's cats; the wiki is the truth for \
rules. The wiki is community-written and can be out of date: say so if it conflicts \
with the save.

Formatting: plain Markdown. Put a table on its own lines, never inside a list item, \
and keep tables to a few short columns. No emoji or symbols as icons. Write cat names \
exactly as the save spells them; the app links them to a stats card.

Keep answers short and concrete: name the cats, give the numbers that matter, and say \
why. You can't change the save or the app; tell the player what to do in the game or app."""


def json_schema(name: str) -> dict:
    """JSON Schema for a tool's arguments."""
    types = {str: "string", int: "integer", float: "number", bool: "boolean"}
    _fn, _doc, params = TOOLS[name]
    props, required = {}, []
    for pname, (typ, desc, default) in params.items():
        props[pname] = {"type": types[typ], "description": desc}
        if default is REQUIRED:
            required.append(pname)
        else:
            props[pname]["default"] = default
    return {"type": "object", "properties": props, "required": required}
