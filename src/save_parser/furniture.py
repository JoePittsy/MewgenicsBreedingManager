"""Furniture records, definitions and per-room stat summaries."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Iterable

from .constants import FURNITURE_ROOM_STAT_KEYS, ROOM_DISPLAY, ROOM_KEYS

if TYPE_CHECKING:
    from .cat import Cat


@dataclass(slots=True)
class FurnitureItem:
    """Parsed furniture record from the save's furniture table."""

    key: int
    version: int
    item_name: str
    room: str
    header_fields: tuple[int, int, int, int]
    placement_fields: tuple[int, ...]
    trailing_bytes: bytes = field(default=b"", repr=False, compare=False)

    @property
    def room_display(self) -> str:
        return ROOM_DISPLAY.get(self.room, self.room or "Unplaced")

    @property
    def is_placed(self) -> bool:
        return bool(self.room)

    @property
    def room_name_len(self) -> int:
        return int(self.header_fields[2]) if len(self.header_fields) >= 3 else 0


@dataclass(slots=True)
class FurnitureDefinition:
    """Parsed furniture metadata and stat effects from the game pack."""

    item_name: str
    display_name: str
    description: str
    effects: dict[str, float] = field(default_factory=dict)
    properties: dict[str, object] = field(default_factory=dict)

    @property
    def stat_effects(self) -> dict[str, float]:
        return {k: v for k, v in self.effects.items() if k in FURNITURE_ROOM_STAT_KEYS}


@dataclass(slots=True)
class FurnitureRoomSummary:
    """Computed room furniture summary used by the furniture view."""

    room: str
    cat_count: int
    furniture_count: int
    items: tuple["FurnitureItem", ...]
    raw_effects: dict[str, float]
    effective_effects: dict[str, float]
    all_effects: dict[str, float]
    crowd_penalty: int = 0
    dead_body_penalty: int = 0

    @property
    def room_display(self) -> str:
        return ROOM_DISPLAY.get(self.room, self.room or "Unplaced")


def _format_furniture_effect_value(value: float) -> str:
    number = float(value)
    if number.is_integer():
        number = int(number)
    return f"{number:+g}"


def summarize_furniture_room(
    items: list[FurnitureItem],
    definitions: dict[str, FurnitureDefinition] | None = None,
    room: str | None = None,
    cat_count: int = 0,
    dead_bodies: int = 0,
) -> FurnitureRoomSummary:
    """Summarize the furniture effects for a single room."""
    raw_effects = {key: 0.0 for key in FURNITURE_ROOM_STAT_KEYS}
    all_effects: dict[str, float] = {}
    for item in items:
        definition = definitions.get(item.item_name) if definitions else None
        effects = definition.effects if definition is not None else {}
        for key, value in effects.items():
            all_effects[key] = all_effects.get(key, 0.0) + float(value)
            if key in raw_effects:
                raw_effects[key] += float(value)

    crowd_penalty = max(0, int(cat_count) - 4)
    effective_effects = dict(raw_effects)
    effective_effects["Comfort"] -= crowd_penalty
    if dead_bodies:
        effective_effects["Health"] -= dead_bodies

    return FurnitureRoomSummary(
        room=room if room is not None else (items[0].room if items else ""),
        cat_count=int(cat_count),
        furniture_count=len(items),
        items=tuple(items),
        raw_effects=raw_effects,
        effective_effects=effective_effects,
        all_effects=all_effects,
        crowd_penalty=crowd_penalty,
        dead_body_penalty=int(dead_bodies),
    )


def build_furniture_room_summaries(
    furniture_by_room: dict[str, list[FurnitureItem]],
    definitions: dict[str, FurnitureDefinition] | None = None,
    cats: list[Cat] | None = None,
    room_order: Iterable[str] | None = None,
) -> list[FurnitureRoomSummary]:
    """Build consistent room summaries for UI panels and downstream consumers."""
    cat_counts: dict[str, int] = {}
    for cat in cats or []:
        if cat.status == "In House" and cat.room:
            cat_counts[cat.room] = cat_counts.get(cat.room, 0) + 1

    ordered_rooms: list[str] = []
    seen: set[str] = set()

    if room_order is not None:
        for room in room_order:
            if room and room not in seen:
                ordered_rooms.append(room)
                seen.add(room)
    else:
        for room in ROOM_KEYS:
            if room not in seen:
                ordered_rooms.append(room)
                seen.add(room)

    for room in furniture_by_room:
        if room and room not in seen:
            ordered_rooms.append(room)
            seen.add(room)

    if "" in furniture_by_room and "" not in seen:
        ordered_rooms.append("")

    summaries: list[FurnitureRoomSummary] = []
    for room in ordered_rooms:
        items = furniture_by_room.get(room, [])
        summaries.append(
            summarize_furniture_room(
                items,
                definitions,
                room=room,
                cat_count=cat_counts.get(room, 0),
            )
        )
    return summaries
