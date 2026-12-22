"""Reading the save database: ``parse_save``, ``SaveData``, pedigree tables,
house/adventure/furniture rows and save-file discovery."""

from __future__ import annotations

import logging
import math
import os
import re
import sqlite3
import struct
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

from .cat import Cat
from .constants import ROOM_KEYS, _pair_key_u64
from .furniture import FurnitureDefinition, FurnitureItem

logger = logging.getLogger("mewgenics.parser")


@dataclass(slots=True)
class SaveData:
    """Parsed save output with tuple-style compatibility."""

    cats: list["Cat"]
    errors: list[tuple[int, str]]
    unlocked_house_rooms: list[str]
    furniture: list["FurnitureItem"] = field(default_factory=list)
    furniture_data: dict[str, "FurnitureDefinition"] = field(default_factory=dict)
    pedigree_map: dict[int, tuple[Optional[int], Optional[int]]] = field(default_factory=dict)
    pedigree_coi_memos: dict[tuple[int, int], float] = field(default_factory=dict)
    accessible_cats: set[int] = field(default_factory=set)

    def as_tuple(self) -> tuple[list["Cat"], list[tuple[int, str]], list[str]]:
        return self.cats, self.errors, self.unlocked_house_rooms

    def __iter__(self):
        yield from self.as_tuple()

    def __len__(self) -> int:
        return 3

    def __getitem__(self, index: int):
        return self.as_tuple()[index]

    def pedigree_coi_for(self, parent_a: int, parent_b: int) -> Optional[float]:
        """Look up a cached COI value for a parent pair, if present."""
        return self.pedigree_coi_memos.get(_pair_key_u64(int(parent_a), int(parent_b)))

    @property
    def furniture_by_room(self) -> dict[str, list["FurnitureItem"]]:
        grouped: dict[str, list[FurnitureItem]] = {}
        for item in self.furniture:
            grouped.setdefault(item.room, []).append(item)
        return grouped

    @property
    def placed_furniture(self) -> list["FurnitureItem"]:
        return [item for item in self.furniture if item.room]

    @property
    def unplaced_furniture(self) -> list["FurnitureItem"]:
        return [item for item in self.furniture if not item.room]


# ── Parent UID scanner ────────────────────────────────────────────────────────

def _scan_blob_for_parent_uids(raw: bytes, uid_set: frozenset, self_uid: int) -> tuple[int, int]:
    """
    Scan the decompressed blob byte-by-byte looking for two consecutive u64
    values (4-byte aligned) that are in uid_set and are not self_uid.
    Parent UIDs appear early in the blob so we only scan the first 1 KB.
    Returns (parent_a_uid, parent_b_uid), each 0 if not found.
    """
    if not uid_set:
        return 0, 0
    limit = min(1024, len(raw) - 16)
    i = 12  # skip breed_id(4) + own uid(8)
    while i <= limit - 16:
        lo1, hi1 = struct.unpack_from('<II', raw, i)
        v1 = lo1 + hi1 * 4_294_967_296
        if v1 in uid_set and v1 != self_uid:
            lo2, hi2 = struct.unpack_from('<II', raw, i + 8)
            v2 = lo2 + hi2 * 4_294_967_296
            if v2 in uid_set and v2 != self_uid:
                return v1, v2          # both parents found
            if v2 == 0:
                return v1, 0           # one parent (other unknown)
        i += 4  # u64-aligned steps
    return 0, 0


def _resolve_parent_uids(
    cat: "Cat",
    ped_map: dict[int, tuple[Optional[int], Optional[int]]],
) -> tuple[Optional[int], Optional[int]]:
    """Resolve parent IDs from pedigree data only.

    The pedigree blob is the authoritative source. If it does not name a
    parent, leave that parent unknown rather than guessing from raw blob bytes.
    """
    pa_k, pb_k = ped_map.get(cat.db_key, (None, None))
    if pa_k == cat.db_key:
        pa_k = None
    if pb_k == cat.db_key:
        pb_k = None
    return pa_k, pb_k


def _break_pedigree_cycles(cats: list["Cat"]) -> int:
    """Break invalid parent loops so ancestry helpers stay simple downstream.

    Uses iterative DFS with white/gray/black coloring for O(V+E) cycle
    detection instead of the previous O(V²) approach.
    """
    broken = 0

    def _mark_repair(cat: "Cat"):
        cat.pedigree_was_repaired = True
        cat.pedigree_cycle_breaks = getattr(cat, "pedigree_cycle_breaks", 0) + 1

    # Quick pass: fix self-parent loops
    for cat in cats:
        for attr in ("parent_a", "parent_b"):
            if getattr(cat, attr) is cat:
                logger.warning("Breaking self-parent loop for cat %s", cat.db_key)
                _mark_repair(cat)
                setattr(cat, attr, None)
                broken += 1

    # Iterative DFS cycle detection: WHITE=0, GRAY=1, BLACK=2
    WHITE, GRAY, BLACK = 0, 1, 2
    color: dict[int, int] = {cat.db_key: WHITE for cat in cats}
    cat_by_key: dict[int, "Cat"] = {cat.db_key: cat for cat in cats}
    attrs = ("parent_a", "parent_b")

    for start_cat in cats:
        if color[start_cat.db_key] != WHITE:
            continue
        stack: list[tuple[int, int]] = [(start_cat.db_key, 0)]
        while stack:
            ck, pi = stack[-1]
            if pi == 0:
                color[ck] = GRAY
            if pi < 2:
                stack[-1] = (ck, pi + 1)
                c = cat_by_key[ck]
                parent = getattr(c, attrs[pi])
                if parent is not None and parent.db_key in color:
                    pk = parent.db_key
                    if color[pk] == GRAY:
                        logger.warning(
                            "Breaking pedigree cycle: cat %s -> parent %s via %s",
                            ck, pk, attrs[pi],
                        )
                        _mark_repair(c)
                        setattr(c, attrs[pi], None)
                        broken += 1
                    elif color[pk] == WHITE:
                        stack.append((pk, 0))
            else:
                color[ck] = BLACK
                stack.pop()

    return broken


# ── Save-file helpers ─────────────────────────────────────────────────────────

def _parse_furniture_entry(blob: bytes, key: int) -> FurnitureItem:
    """Parse a single row from the furniture table."""
    if len(blob) < 12 + 16:
        raise ValueError("Furniture blob too short")

    version = struct.unpack_from("<I", blob, 0)[0]
    item_name_len = struct.unpack_from("<Q", blob, 4)[0]
    item_name_start = 12
    item_name_end = item_name_start + int(item_name_len)
    if item_name_end > len(blob):
        raise ValueError("Furniture item name overruns blob")

    item_name = blob[item_name_start:item_name_end].decode("utf-8", errors="ignore")

    header_start = item_name_end
    header_end = header_start + 16
    if header_end > len(blob):
        raise ValueError("Furniture room header overruns blob")

    header_fields = struct.unpack_from("<4I", blob, header_start)
    room_name_len = int(header_fields[2])
    room_start = header_end
    room_end = room_start + room_name_len
    if room_end > len(blob):
        raise ValueError("Furniture room name overruns blob")

    room = blob[room_start:room_end].decode("utf-8", errors="ignore")

    tail_start = room_end
    placement_fields: list[int] = []
    while tail_start + 4 <= len(blob):
        placement_fields.append(struct.unpack_from("<i", blob, tail_start)[0])
        tail_start += 4

    return FurnitureItem(
        key=int(key),
        version=version,
        item_name=item_name,
        room=room,
        header_fields=header_fields,
        placement_fields=tuple(placement_fields),
        trailing_bytes=blob[tail_start:],
    )


def _get_furniture_items(conn) -> list[FurnitureItem]:
    try:
        rows = conn.execute("SELECT key, data FROM furniture ORDER BY key").fetchall()
    except Exception:
        return []

    items: list[FurnitureItem] = []
    for key, blob in rows:
        try:
            items.append(_parse_furniture_entry(blob, int(key)))
        except Exception:
            logger.warning("Failed to parse furniture key=%s", key, exc_info=True)
    return items

def _get_house_info(conn) -> dict:
    row = conn.execute("SELECT data FROM files WHERE key = 'house_state'").fetchone()
    if not row or len(row[0]) < 8:
        return {}
    data  = row[0]
    count = struct.unpack_from('<I', data, 4)[0]
    pos   = 8
    result = {}
    for _ in range(count):
        if pos + 8 > len(data):
            break
        cat_key  = struct.unpack_from('<I', data, pos)[0]
        pos += 8
        room_len = struct.unpack_from('<I', data, pos)[0]
        pos += 8
        room_name = ""
        if room_len > 0:
            room_name = data[pos:pos + room_len].decode('ascii', errors='ignore')
            pos += room_len
        pos += 24
        result[cat_key] = room_name
    return result


def _get_unlocked_house_rooms(conn, house: dict | None = None, furniture: list[FurnitureItem] | None = None) -> list[str]:
    """Return the house rooms that are unlocked in this save.

    Merges two sources: rooms observed in ``house_state``/furniture (concrete
    evidence a room is in use) and the ``house_unlocks`` blob (which records
    unlock flags).  The union ensures newly unlocked but still-empty rooms
    (no cats or furniture placed yet) are not missed.
    """
    rooms: set[str] = set()

    if isinstance(house, dict):
        rooms.update(room for room in house.values() if room in ROOM_KEYS)

    if furniture:
        rooms.update(
            item.room for item in furniture
            if getattr(item, "room", None) in ROOM_KEYS
        )

    row = conn.execute("SELECT data FROM files WHERE key = 'house_unlocks'").fetchone()
    if row and row[0]:
        tokens = {
            m.group(0).decode("ascii", errors="ignore")
            for m in re.finditer(rb"[A-Za-z][A-Za-z0-9_]+", row[0])
        }
        if tokens & {"Default", "House3", "MediumHouse", "LargeHouse"}:
            rooms.add("Floor1_Large")
        if tokens & {"House3", "MediumHouse_SmallRoom", "LargeHouse"}:
            rooms.add("Floor1_Small")
        if "SmallHouse_Attic" in tokens:
            rooms.add("Attic")
        if tokens & {"LargeHouse", "LargeHouse_Floor2Large"}:
            rooms.add("Floor2_Large")
        if "LargeHouse_Floor2Small" in tokens:
            rooms.add("Floor2_Small")

    return [room for room in ROOM_KEYS if room in rooms]


def _get_adventure_keys(conn) -> set:
    keys = set()
    try:
        row = conn.execute("SELECT data FROM files WHERE key = 'adventure_state'").fetchone()
        if not row or len(row[0]) < 8:
            return keys
        data  = row[0]
        count = struct.unpack_from('<I', data, 4)[0]
        pos   = 8
        for _ in range(count):
            if pos + 8 > len(data):
                break
            val = struct.unpack_from('<Q', data, pos)[0]
            pos += 8
            cat_key = (val >> 32) & 0xFFFF_FFFF
            if cat_key:
                keys.add(cat_key)
    except Exception:
            logger.warning("Failed to parse adventure_state blob", exc_info=True)
    return keys


def _read_parallel_hash_table(
    buffer: bytes,
    offset: int,
    unpack_string: str,
    unpack_size: int,
) -> tuple[list[tuple], int]:
    """
    Read one parallel-hashmap table from a serialized blob.

    This mirrors the structure reverse-engineered in the analysis tools:
    24-byte header, control bytes, compacted data table, then growth_left.
    """
    if offset + 24 > len(buffer):
        return [], len(buffer)

    first_qword = struct.unpack_from("<Q", buffer, offset)[0]
    if first_qword < 0xFFFFFFFFFFFFFFF5:
        # Older layout without the version field.
        size, capacity = struct.unpack_from("<QQ", buffer, offset)
        table_start = offset + 16
    else:
        _, size, capacity = struct.unpack_from("<QQQ", buffer, offset)
        table_start = offset + 24

    _ = size  # kept for parity with the reverse-engineering notes
    hash_table_size = capacity + 1 + 16
    if table_start + hash_table_size > len(buffer):
        return [], len(buffer)

    hash_table = struct.unpack_from(f"<{capacity}B", buffer, table_start)
    data_start = table_start + hash_table_size
    rows: list[tuple] = []
    for i in range(capacity):
        if hash_table[i] <= 0x7F:
            row_start = data_start + i * unpack_size
            if row_start + unpack_size > len(buffer):
                break
            rows.append(struct.unpack_from(unpack_string, buffer, row_start))

    next_offset = data_start + capacity * unpack_size + 8
    return rows, next_offset


def _parse_pedigree_tables(
    conn,
) -> tuple[
    dict[int, tuple[Optional[int], Optional[int]]],
    dict[tuple[int, int], float],
    set[int],
]:
    """
    Parse the pedigree blob from the files table.

    The blob is a concatenation of parallel-hashmap tables:
    - pedigree rows: child -> parents + cached COI
    - COI memo rows: parent pair -> cached COI
    - accessible cat keys
    """
    try:
        row = conn.execute("SELECT data FROM files WHERE key='pedigree'").fetchone()
        if not row:
            return {}, {}, set()
        data = row[0]
    except Exception:
        logger.warning("Failed to read pedigree blob", exc_info=True)
        return {}, {}, set()

    MAX_KEY = 1_000_000
    ped_map: dict[int, tuple[Optional[int], Optional[int]]] = {}
    coi_memos: dict[tuple[int, int], float] = {}
    accessible_cats: set[int] = set()

    rows, offset = _read_parallel_hash_table(data, 0, "<qqqd", 32)
    for cat_k, pa_k, pb_k, _coi in rows:
        cat_key = int(cat_k)
        if cat_key <= 0 or cat_key > MAX_KEY:
            continue

        pa = int(pa_k) if 0 < int(pa_k) <= MAX_KEY else None
        pb = int(pb_k) if 0 < int(pb_k) <= MAX_KEY else None
        existing = ped_map.get(cat_key)
        if existing is None:
            ped_map[cat_key] = (pa, pb)
            continue

        merged = (
            pa if pa is not None else existing[0],
            pb if pb is not None else existing[1],
        )
        if merged != existing:
            ped_map[cat_key] = merged

    memo_rows, offset = _read_parallel_hash_table(data, offset, "<qqd", 24)
    for pa_k, pb_k, coi in memo_rows:
        pa = int(pa_k)
        pb = int(pb_k)
        if not (0 < pa <= MAX_KEY and 0 < pb <= MAX_KEY):
            continue
        if not math.isfinite(float(coi)):
            continue
        key = _pair_key_u64(pa, pb)
        coi_memos[key] = float(coi)

    access_rows, _ = _read_parallel_hash_table(data, offset, "<q", 8)
    for (cat_k,) in access_rows:
        cat_key = int(cat_k)
        if 0 < cat_key <= MAX_KEY:
            accessible_cats.add(cat_key)

    return ped_map, coi_memos, accessible_cats


def _parse_pedigree(conn) -> dict:
    """Return the child -> parent pedigree map only."""
    return _parse_pedigree_tables(conn)[0]


def parse_save(path: str) -> SaveData:
    conn  = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    house = _get_house_info(conn)
    adv   = _get_adventure_keys(conn)
    furniture = _get_furniture_items(conn)
    unlocked_house_rooms = _get_unlocked_house_rooms(conn, house=house, furniture=furniture)
    rows  = conn.execute("SELECT key, data FROM cats").fetchall()
    ped_map, pedigree_coi_memos, accessible_cats = _parse_pedigree_tables(conn)
    current_day_row = conn.execute("SELECT data FROM properties WHERE key='current_day'").fetchone()
    current_day = current_day_row[0] if current_day_row else None
    conn.close()

    cats, errors = [], []
    for key, blob in rows:
        try:
            cats.append(Cat(blob, key, house, adv, current_day))
        except Exception as e:
            logger.warning("Failed to parse cat key=%s: %s", key, e, exc_info=True)
            errors.append((key, str(e)))

    key_to_cat: dict = {c.db_key: c for c in cats}

    for cat in cats:
        pa = pb = None
        pa_k, pb_k = _resolve_parent_uids(cat, ped_map)
        if pa_k is not None:
            pa = key_to_cat.get(pa_k)
        if pb_k is not None:
            pb = key_to_cat.get(pb_k)
        if pa is cat:
            pa = None
        if pb is cat:
            pb = None
        cat.parent_a = pa
        cat.parent_b = pb

        cat.lovers = []
        for key in getattr(cat, "_lover_uids", []):
            other = key_to_cat.get(key)
            if other is not None and other is not cat and other not in cat.lovers:
                cat.lovers.append(other)

        cat.haters = []
        for key in getattr(cat, "_hater_uids", []):
            other = key_to_cat.get(key)
            if other is not None and other is not cat and other not in cat.haters:
                cat.haters.append(other)

    _break_pedigree_cycles(cats)

    # Build children bottom-up
    for cat in cats:
        cat.children = []
    for cat in cats:
        for parent in (cat.parent_a, cat.parent_b):
            if parent is not None and cat not in parent.children:
                parent.children.append(cat)

    # Compute generation depth (O(V) using explicit stack DFS)
    for c in cats:
        c.generation = -1

    def _calc_gen(start_cat):
        if start_cat.generation >= 0:
            return
        
        stack = [(start_cat, False)]
        while stack:
            c, children_processed = stack.pop()
            
            if children_processed:
                pa_g = c.parent_a.generation if c.parent_a is not None else -1
                pb_g = c.parent_b.generation if c.parent_b is not None else -1
                
                # If both parents are missing/broken in the graph, it's a stray (gen 0).
                if c.parent_a is None and c.parent_b is None:
                    c.generation = 0
                else:
                    g = max(pa_g, pb_g) + 1
                    c.generation = g if (pa_g >= 0 or pb_g >= 0) else 0
                continue
                
            stack.append((c, True))
            for p in (c.parent_a, c.parent_b):
                if p is not None and p.generation < 0:
                    stack.append((p, False))

    for c in cats:
        _calc_gen(c)

    return SaveData(
        cats=cats,
        errors=errors,
        unlocked_house_rooms=unlocked_house_rooms,
        furniture=furniture,
        pedigree_map=ped_map,
        pedigree_coi_memos=pedigree_coi_memos,
        accessible_cats=accessible_cats,
    )


def find_save_files(root_dir: str) -> list[str]:
    saves = []
    base  = Path(root_dir)
    if not base.is_dir():
        return saves
    for profile in base.iterdir():
        saves_dir = profile / "saves"
        if saves_dir.is_dir():
            saves.extend(str(p) for p in saves_dir.glob("*.sav"))
    saves.sort(key=lambda p: os.path.getmtime(p), reverse=True)
    return saves
