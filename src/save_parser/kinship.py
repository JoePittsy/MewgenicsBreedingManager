"""Ancestry traversal and kinship / COI / birth-defect risk math."""

from __future__ import annotations

from collections import deque
from typing import Optional

from .cat import Cat


# ── Ancestry helpers ──────────────────────────────────────────────────────────

def get_all_ancestors(cat: Optional[Cat], depth: int = 6) -> set:
    """Return all ancestor Cat objects up to `depth` generations."""
    if cat is None or depth <= 0:
        return set()
    ancestors: set[Cat] = set()
    seen: set[int] = {id(cat)}
    stack: list[tuple[Cat, int]] = [(cat, 0)]
    while stack:
        node, dist = stack.pop()
        if dist >= depth:
            continue
        for parent in (node.parent_a, node.parent_b):
            if parent is None:
                continue
            pid = id(parent)
            if pid in seen:
                continue
            seen.add(pid)
            ancestors.add(parent)
            stack.append((parent, dist + 1))
    return ancestors


def _ancestor_depths(cat: Optional[Cat], max_depth: int = 8) -> dict[Cat, int]:
    """
    Return a map of ancestor -> generational distance (minimum).
    Includes `cat` itself at depth 0, then parents at depth 1, etc.
    """
    if cat is None:
        return {}
    depths: dict[Cat, int] = {cat: 0}
    frontier: deque = deque([(cat, 0)])
    while frontier:
        cur, d = frontier.popleft()
        if d >= max_depth:
            continue
        for parent in (cur.parent_a, cur.parent_b):
            if parent is None:
                continue
            nd = d + 1
            prev = depths.get(parent)
            if prev is None or nd < prev:
                depths[parent] = nd
                frontier.append((parent, nd))
    return depths


def _ancestor_paths(start: Optional['Cat'], max_steps: int = 12) -> dict['Cat', list[tuple['Cat', ...]]]:
    """
    For each reachable ancestor, return all unique upward paths from `start`
    to that ancestor (inclusive). Paths never repeat the same cat.
    """
    if start is None:
        return {}
    paths: dict[Cat, list[tuple[Cat, ...]]] = {}
    stack: list[tuple[Cat, tuple[Cat, ...], frozenset[int]]] = [(start, (start,), frozenset({id(start)}))]
    while stack:
        node, path, seen = stack.pop()
        paths.setdefault(node, []).append(path)
        steps = len(path) - 1
        if steps >= max_steps:
            continue
        for parent in (node.parent_a, node.parent_b):
            if parent is None:
                continue
            pid = id(parent)
            if pid in seen:
                continue
            stack.append((parent, path + (parent,), seen | frozenset({pid})))
    return paths


def _build_ancestor_paths_batch(
    cats: list['Cat'],
    max_steps: int = 12,
) -> dict[int, dict['Cat', list[tuple['Cat', ...]]]]:
    """
    Compute ancestor paths for all cats using a shared memo keyed by id(cat).
    """
    ordered = sorted(cats, key=lambda c: c.generation)
    memo: dict[int, dict['Cat', list[tuple['Cat', ...]]]] = {}
    result: dict[int, dict['Cat', list[tuple['Cat', ...]]]] = {}

    for cat in ordered:
        paths: dict['Cat', list[tuple['Cat', ...]]] = {cat: [(cat,)]}

        for parent in (cat.parent_a, cat.parent_b):
            if parent is None:
                continue
            parent_paths = memo.get(id(parent))
            if parent_paths is None:
                parent_paths = _ancestor_paths(parent, max_steps)
                memo[id(parent)] = parent_paths

            for anc, path_list in parent_paths.items():
                for path in path_list:
                    if len(path) >= max_steps:
                        continue
                    new_path = (cat,) + path
                    paths.setdefault(anc, []).append(new_path)

        memo[id(cat)] = paths
        result[cat.db_key] = paths

    return result


def raw_coi(a: Optional['Cat'], b: Optional['Cat'], max_steps: int = 12) -> float:
    """
    Raw Coefficient of Inbreeding between two cats.
    """
    if a is None or b is None:
        return 0.0
    pa = _ancestor_paths(a, max_steps=max_steps)
    pb = _ancestor_paths(b, max_steps=max_steps)
    common = set(pa.keys()) & set(pb.keys())
    if not common:
        return 0.0
    coi = 0.0
    for anc in common:
        for path_a in pa[anc]:
            set_a = {id(x) for x in path_a}
            sa = len(path_a) - 1
            for path_b in pb[anc]:
                overlap = (set_a & {id(x) for x in path_b}) - {id(anc)}
                if overlap:
                    continue
                sb = len(path_b) - 1
                coi += 0.5 ** (sa + sb + 1)
    return coi


def _raw_coi_from_paths(
    pa: dict['Cat', list[tuple['Cat', ...]]],
    pb: dict['Cat', list[tuple['Cat', ...]]],
) -> float:
    common = set(pa.keys()) & set(pb.keys())
    if not common:
        return 0.0
    coi = 0.0
    for anc in common:
        for path_a in pa[anc]:
            set_a = {id(x) for x in path_a}
            sa = len(path_a) - 1
            for path_b in pb[anc]:
                overlap = (set_a & {id(x) for x in path_b}) - {id(anc)}
                if overlap:
                    continue
                sb = len(path_b) - 1
                coi += 0.5 ** (sa + sb + 1)
    return coi


_MIN_CONTRIB = 1e-10  # prune ancestors with contribution < 2^-33 (depth > 33)

def _ancestor_contributions(cat: Optional['Cat'], max_depth: int = 14) -> dict['Cat', float]:
    """
    For each reachable ancestor, return the sum of (0.5 ** depth) over every
    path from *cat* to that ancestor.
    """
    if cat is None:
        return {}
    contribs: dict['Cat', float] = {}
    stack: list[tuple['Cat', int, float]] = [(cat, 0, 1.0)]
    while stack:
        node, depth, prob = stack.pop()
        contribs[node] = contribs.get(node, 0.0) + prob
        if depth >= max_depth:
            continue
        half_prob = prob * 0.5
        if half_prob < _MIN_CONTRIB:
            continue
        for parent in (node.parent_a, node.parent_b):
            if parent is not None:
                stack.append((parent, depth + 1, half_prob))
    return contribs


def _build_ancestor_contribs_batch(
    cats: list['Cat'],
    max_depth: int = 14,
) -> dict[int, dict['Cat', float]]:
    """
    Batch-compute ancestor contribution dicts for all cats using a shared memo.
    """
    ordered = sorted(cats, key=lambda c: c.generation)
    memo: dict[int, dict['Cat', float]] = {}
    result: dict[int, dict['Cat', float]] = {}

    for cat in ordered:
        contribs: dict['Cat', float] = {cat: 1.0}

        for parent in (cat.parent_a, cat.parent_b):
            if parent is None:
                continue
            pc = memo.get(id(parent))
            if pc is None:
                pc = _ancestor_contributions(parent, max_depth)
                memo[id(parent)] = pc
            for anc, prob in pc.items():
                new_prob = prob * 0.5
                if new_prob < _MIN_CONTRIB:
                    continue
                contribs[anc] = contribs.get(anc, 0.0) + new_prob

        memo[id(cat)] = contribs
        result[cat.db_key] = {k: v for k, v in contribs.items() if k is not cat}

    return result


def _coi_from_contribs(
    ca: dict['Cat', float],
    cb: dict['Cat', float],
) -> float:
    """
    Compute raw COI from two ancestor-contribution dicts.
    """
    if not ca or not cb:
        return 0.0
    coi = 0.0
    if len(ca) > len(cb):
        ca, cb = cb, ca
    for anc, prob_a in ca.items():
        prob_b = cb.get(anc)
        if prob_b is not None:
            coi += prob_a * prob_b
    return coi * 0.5


_KINSHIP_CYCLE = object()  # sentinel for cycle detection


def _kinship(start_a: Optional['Cat'], start_b: Optional['Cat'],
             memo: dict[tuple[int, int], float]) -> float:
    """
    Memoised kinship coefficient between two cats.
    Converted to iterative stack-based evaluation to avoid RecursionError.
    """
    if start_a is None or start_b is None:
        return 0.0

    stack = [(start_a, start_b, False)]

    while stack:
        a, b, processed = stack.pop()
        
        ia, ib = id(a), id(b)
        key = (ia, ib) if ia <= ib else (ib, ia)

        if processed:
            # Both sides evaluated. Compute local value
            if a is b:
                ka = 0.0
                if a.parent_a and a.parent_b:
                    pak = (id(a.parent_a), id(a.parent_b)) if id(a.parent_a) <= id(a.parent_b) else (id(a.parent_b), id(a.parent_a))
                    v = memo.get(pak)
                    if v is not None and v is not _KINSHIP_CYCLE: ka = v
                memo[key] = (1.0 + ka) / 2.0
            elif a.generation > b.generation:
                k1, k2 = 0.0, 0.0
                if a.parent_a:
                    k1k = (id(a.parent_a), id(b)) if id(a.parent_a) <= id(b) else (id(b), id(a.parent_a))
                    v = memo.get(k1k)
                    if v is not None and v is not _KINSHIP_CYCLE: k1 = v
                if a.parent_b:
                    k2k = (id(a.parent_b), id(b)) if id(a.parent_b) <= id(b) else (id(b), id(a.parent_b))
                    v = memo.get(k2k)
                    if v is not None and v is not _KINSHIP_CYCLE: k2 = v
                memo[key] = (k1 + k2) / 2.0
            else:
                k1, k2 = 0.0, 0.0
                if b.parent_a:
                    k1k = (id(a), id(b.parent_a)) if id(a) <= id(b.parent_a) else (id(b.parent_a), id(a))
                    v = memo.get(k1k)
                    if v is not None and v is not _KINSHIP_CYCLE: k1 = v
                if b.parent_b:
                    k2k = (id(a), id(b.parent_b)) if id(a) <= id(b.parent_b) else (id(b.parent_b), id(a))
                    v = memo.get(k2k)
                    if v is not None and v is not _KINSHIP_CYCLE: k2 = v
                memo[key] = (k1 + k2) / 2.0
            continue

        cached = memo.get(key)
        if cached is not None:
            continue

        memo[key] = _KINSHIP_CYCLE
        stack.append((a, b, True))

        if a is b:
            if a.parent_a and a.parent_b:
                stack.append((a.parent_a, a.parent_b, False))
        elif a.generation > b.generation:
            if a.parent_a:
                stack.append((a.parent_a, b, False))
            if a.parent_b:
                stack.append((a.parent_b, b, False))
        else:
            if b.parent_a:
                stack.append((a, b.parent_a, False))
            if b.parent_b:
                stack.append((a, b.parent_b, False))

    ska, skb = id(start_a), id(start_b)
    skey = (ska, skb) if ska <= skb else (skb, ska)
    v = memo.get(skey)
    return 0.0 if v is None or v is _KINSHIP_CYCLE else v


def kinship_coi(a: Optional['Cat'], b: Optional['Cat'],
                memo: Optional[dict] = None) -> float:
    """
    COI of a hypothetical offspring of a x b, using memoised kinship.
    """
    if a is None or b is None:
        return 0.0
    if memo is None:
        memo = {}
    return _kinship(a, b, memo)


def _malady_breakdown(coi: float) -> tuple[float, float, float]:
    """
    Return (disorder_chance, part_defect_chance, combined_chance) from game logic.
    """
    disorder = 0.02 + 0.4 * min(max(coi - 0.20, 0.0), 1.0)
    defect = min(1.5 * coi, 1.0) if coi > 0.05 else 0.0
    combined = 1.0 - (1.0 - disorder) * (1.0 - defect)
    return disorder, defect, combined


def _combined_malady_chance(coi: float) -> float:
    """
    Probability that AT LEAST ONE birth defect occurs.
    """
    return _malady_breakdown(coi)[2]


def risk_percent(a: Optional['Cat'], b: Optional['Cat'],
                 memo: Optional[dict] = None) -> float:
    """Combined birth-defect probability as a percentage, clamped to [0, 100]."""
    coi = kinship_coi(a, b, memo)
    return max(0.0, min(100.0, _combined_malady_chance(coi) * 100.0))


def find_common_ancestors(a: Cat, b: Cat, depth: int = 6) -> list[Cat]:
    """Return cats that appear in both ancestry trees."""
    return list(get_all_ancestors(a, depth=depth) & get_all_ancestors(b, depth=depth))


def shared_ancestor_counts(a: Cat, b: Cat, recent_depth: int = 3, max_depth: int = 8) -> tuple[int, int]:
    """
    Return (total_shared, recent_shared) common ancestor counts.
    """
    da = _ancestor_depths(a, max_depth=max_depth)
    db = _ancestor_depths(b, max_depth=max_depth)
    common = set(da.keys()) & set(db.keys())
    if not common:
        return 0, 0
    recent_shared = sum(1 for anc in common if da[anc] <= recent_depth and db[anc] <= recent_depth)
    return len(common), recent_shared


def get_parents(cat: Cat) -> list[Cat]:
    return [p for p in (cat.parent_a, cat.parent_b) if p is not None]


def get_grandparents(cat: Cat) -> list[Cat]:
    gp = []
    for p in get_parents(cat):
        gp.extend(get_parents(p))
    return gp


def can_breed(a: Cat, b: Cat) -> tuple[bool, str]:
    """Return (ok, reason). When ok is True, reason may hold a low-compatibility warning.

    Game rules (per wiki, Breeding): male-male and female-female pairs never
    produce a kitten (bi/gay cats can still court each other, which only
    affects strays). A cat of unknown gender ("?") can breed with anyone.
    For opposite-sex pairs, compatibility = 0.15 * charisma * libido *
    lover_mult * sexuality_mult with sexuality_mult = cos(0.5*pi*coeff), so a
    gay cat has very low opposite-sex compatibility and two gay cats are blocked.
    """
    if a is b:
        return False, "Cannot pair a cat with itself"
    ga = (a.gender or "?").strip().lower()
    gb = (b.gender or "?").strip().lower()

    if ga == "?" or gb == "?":
        return True, ""

    if ga == gb:
        return False, "Same-sex pairs can't have kittens"

    # Opposite-sex pair
    sa = (getattr(a, "sexuality", None) or "straight").lower()
    sb = (getattr(b, "sexuality", None) or "straight").lower()
    if sa == "gay" and sb == "gay":
        return False, f"Both cats are gay — very low opposite-sex compatibility"
    if sa == "gay":
        return True, f"{a.name} is gay — very low opposite-sex compatibility"
    if sb == "gay":
        return True, f"{b.name} is gay — very low opposite-sex compatibility"
    return True, ""


def apply_pedigree_inbreeding(cats) -> None:
    """Set each cat's ``inbredness`` to its COI from the family tree.

    The parser leaves the raw sexuality float in ``inbredness``; this replaces
    it with the kinship of the cat's parents (0.25 = full siblings), or 0 for
    strays. Manual calibration overrides (inbredness != parsed_inbredness) win.
    """
    memo: dict[tuple[int, int], float] = {}
    for cat in cats:
        if cat.inbredness != cat.parsed_inbredness:
            continue
        if cat.parent_a is not None and cat.parent_b is not None:
            cat.inbredness = _kinship(cat.parent_a, cat.parent_b, memo)
        else:
            cat.inbredness = 0.0


def _is_hater_pair(a: 'Cat', b: 'Cat') -> bool:
    return b in getattr(a, 'haters', []) or a in getattr(b, 'haters', [])
