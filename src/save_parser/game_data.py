"""GPAK resource reading and game-data parsing (mutations, classes,
furniture, SWF symbol names, text tables, name tags) plus the ``GameData``
container and the class stat lookup tables."""

from __future__ import annotations

import csv
import html
import io
import re
import struct
import zlib
from dataclasses import dataclass, field

from .furniture import FurnitureDefinition


_STAT_LABELS = {
    "str": "STR",
    "con": "CON",
    "int": "INT",
    "dex": "DEX",
    "spd": "SPD",
    "lck": "LCK",
    "cha": "CHA",
    "shield": "Shield",
    "divine_shield": "Holy Shield",
}


@dataclass(slots=True)
class GameData:
    """Resource-backed lookup tables used by parser helpers."""

    visual_mutation_data: dict[str, dict[int, tuple[str, str, str, bool]]] = field(default_factory=dict)
    furniture_data: dict[str, "FurnitureDefinition"] = field(default_factory=dict)
    game_tag_data: list[dict[str, str]] = field(default_factory=list)
    swf_symbol_data: dict[str, list[str]] = field(default_factory=dict)
    class_stat_mods: dict[str, dict[str, int]] = field(default_factory=dict)
    class_levelup_stats: dict[str, list[str]] = field(default_factory=dict)

    @classmethod
    def from_gpak(cls, gpak_path: str | None) -> "GameData":
        if not gpak_path:
            return cls()
        try:
            with open(gpak_path, "rb") as f:
                count = struct.unpack("<I", f.read(4))[0]
                entries = []
                for _ in range(count):
                    name_len = struct.unpack("<H", f.read(2))[0]
                    name = f.read(name_len).decode("utf-8", errors="replace")
                    size = struct.unpack("<I", f.read(4))[0]
                    entries.append((name, size))
                dir_end = f.tell()

                file_offsets: dict[str, tuple[int, int]] = {}
                offset = dir_end
                for name, size in entries:
                    file_offsets[name] = (offset, size)
                    offset += size

                game_strings = _load_gpak_text_strings(f, file_offsets)
                mutation_strings = _load_gpak_csv_strings(
                    f,
                    file_offsets,
                    "data/text/mutations.csv",
                    key_column="KEY",
                    value_column="en",
                )
                furniture_strings = _load_gpak_csv_strings(
                    f,
                    file_offsets,
                    "data/text/furniture.csv",
                    key_column="KEY",
                    value_column="en",
                )
                result: dict[str, dict[int, tuple[str, str, str, bool]]] = {}
                furniture_data: dict[str, FurnitureDefinition] = {}
                game_tag_data: list[dict[str, str]] = []
                swf_symbol_data: dict[str, list[str]] = {}
                for fname, (foff, fsz) in file_offsets.items():
                    lowered = fname.lower()
                    if fname.startswith("data/mutations/") and fname.endswith(".gon"):
                        category = fname.split("/")[-1].replace(".gon", "")
                        f.seek(foff)
                        content = f.read(fsz).decode("utf-8", errors="replace")
                        result[category] = _parse_mutation_gon(content, game_strings, category, mutation_strings)
                    elif fname == "data/furniture_effects.gon":
                        f.seek(foff)
                        content = f.read(fsz).decode("utf-8", errors="replace")
                        furniture_data = _parse_furniture_gon(content, furniture_strings)
                    elif _looks_like_game_tag_resource(lowered):
                        f.seek(foff)
                        content = f.read(fsz).decode("utf-8", errors="replace")
                        game_tag_data.extend(_parse_game_tag_resource(fname, content))
                    elif lowered.endswith(".swf") and any(token in lowered for token in ("icon", "portrait")):
                        f.seek(foff)
                        raw = f.read(fsz)
                        symbol_names = _parse_swf_symbol_names(raw)
                        if symbol_names:
                            swf_symbol_data[fname] = symbol_names
                class_stat_mods = _load_class_stat_mods(f, file_offsets)
                class_levelup_stats = _load_class_levelup_stats(f, file_offsets)
                return cls(
                    result, furniture_data, game_tag_data, swf_symbol_data, class_stat_mods,
                    class_levelup_stats=class_levelup_stats,
                )
        except Exception:
            return cls()


# Class stat modifiers: {class_name: {STAT_NAME: delta}}
# Populated at runtime via set_class_stat_mods() from the main module.
_CLASS_STAT_MODS: dict[str, dict[str, int]] = {}

# Stat abbreviation mapping for class gon files.
_GON_STAT_KEY_TO_NAME = {
    "str": "STR", "con": "CON", "int": "INT",
    "dex": "DEX", "spd": "SPD", "lck": "LCK", "cha": "CHA",
}


# Stats each class grows on level-up: {class_name: ["STR", "CON", "SPD"]}.
# Populated at runtime via set_class_levelup_stats().
_CLASS_LEVELUP_STATS: dict[str, list[str]] = {}

_CLASS_GON_FILES = ("data/classes/classes.gon", "data/classes/advanced_classes.gon")


def set_class_levelup_stats(data: dict[str, list[str]]):
    """Update the class level-up stat lookup data (called after gpak loading)."""
    _CLASS_LEVELUP_STATS.clear()
    _CLASS_LEVELUP_STATS.update(data)


def get_class_levelup_stats(class_name: str) -> list[str]:
    """Return the stats a class grows on level-up, or [] if unknown."""
    return list(_CLASS_LEVELUP_STATS.get(class_name, []))


def all_class_levelup_stats() -> dict[str, list[str]]:
    """Return a copy of the full {class_name: levelup stats} table."""
    return {k: list(v) for k, v in _CLASS_LEVELUP_STATS.items()}


def set_class_stat_mods(data: dict[str, dict[str, int]]):
    """Update the class stat modifier lookup data (called after gpak loading)."""
    _CLASS_STAT_MODS.clear()
    _CLASS_STAT_MODS.update(data)


def get_class_stat_mods(class_name: str) -> dict[str, int]:
    """Return {STAT_NAME: delta} for a class, or empty dict if unknown."""
    return _CLASS_STAT_MODS.get(class_name, {})


def _parse_class_stat_mods_gon(content: str) -> dict[str, dict[str, int]]:
    """Parse a class GON file and extract stat_mods for each class."""
    result: dict[str, dict[str, int]] = {}
    for class_name, block in _iter_gon_blocks(content):
        stat_mods_match = re.search(r"stat_mods\s*\{", block)
        if not stat_mods_match:
            continue
        brace_start = stat_mods_match.end() - 1
        depth = 0
        pos = brace_start
        while pos < len(block):
            if block[pos] == "{":
                depth += 1
            elif block[pos] == "}":
                depth -= 1
                if depth == 0:
                    break
            pos += 1
        sub_block = block[brace_start + 1:pos]
        mods: dict[str, int] = {}
        for line in sub_block.splitlines():
            line = line.split("//")[0].strip()
            parts = line.split()
            if len(parts) >= 2 and parts[0] in _GON_STAT_KEY_TO_NAME:
                try:
                    mods[_GON_STAT_KEY_TO_NAME[parts[0]]] = int(parts[1])
                except ValueError:
                    continue
        if mods:
            result[class_name] = mods
    return result


def _parse_class_levelup_stats_gon(content: str) -> dict[str, list[str]]:
    """Parse ``levelup_stats [str con spd]`` for each class in a class GON file."""
    result: dict[str, list[str]] = {}
    for class_name, block in _iter_gon_blocks(content):
        match = re.search(r"(?m)^\s*levelup_stats\s*\[([^\]]*)\]", block)
        if not match:
            continue
        stats = [
            _GON_STAT_KEY_TO_NAME[tok]
            for tok in match.group(1).lower().split()
            if tok in _GON_STAT_KEY_TO_NAME
        ]
        if stats:
            result[class_name] = stats
    return result


def _load_class_levelup_stats(file_obj, file_offsets: dict[str, tuple[int, int]]) -> dict[str, list[str]]:
    """Load class level-up stats from class GON files in the gpak."""
    merged: dict[str, list[str]] = {}
    for fname in _CLASS_GON_FILES:
        if fname not in file_offsets:
            continue
        foff, fsz = file_offsets[fname]
        file_obj.seek(foff)
        content = file_obj.read(fsz).decode("utf-8", errors="replace")
        merged.update(_parse_class_levelup_stats_gon(content))
    return merged


def _load_class_stat_mods(file_obj, file_offsets: dict[str, tuple[int, int]]) -> dict[str, dict[str, int]]:
    """Load class stat modifiers from class GON files in the gpak."""
    merged: dict[str, dict[str, int]] = {}
    for fname in _CLASS_GON_FILES:
        if fname not in file_offsets:
            continue
        foff, fsz = file_offsets[fname]
        file_obj.seek(foff)
        content = file_obj.read(fsz).decode("utf-8", errors="replace")
        merged.update(_parse_class_stat_mods_gon(content))
    return merged


def _load_gpak_text_strings(file_obj, file_offsets: dict[str, tuple[int, int]]) -> dict[str, str]:
    """Read every CSV text table from a resources.gpak file into one dict.

    Game CSVs are multi-column ``KEY,en,pl,ru,zh_CN`` files — the previous
    implementation used ``line.split(',', 1)`` which stored every localized
    column as one concatenated value, so mutation descriptions rendered as
    ``"Blue Fur,Fur Azul,Синий Мех,藍毛"`` with every language glued
    together. That then confused downstream consumers that tried to recover
    the English text by splitting on commas, which cropped any English
    description that legitimately contained a comma (e.g. "+2 STR, -1 DEX").

    The fix: parse each CSV with :class:`csv.DictReader`, read only the
    ``en`` column (falling back to the first non-KEY, non-notes column when
    ``en`` is missing). Legacy single-value files that have no header row
    fall back to the old split-on-first-comma behaviour so 2-column key/value
    tables still work.
    """
    game_strings: dict[str, str] = {}
    for fname, (offset, size) in file_offsets.items():
        if not fname.endswith(".csv"):
            continue
        file_obj.seek(offset)
        text = file_obj.read(size).decode("utf-8-sig", errors="replace")

        # Try structured CSV parsing first.
        parsed_any = False
        try:
            reader = csv.DictReader(io.StringIO(text))
            fieldnames = reader.fieldnames or []
            if fieldnames and "KEY" in fieldnames:
                value_columns = [c for c in fieldnames if c not in ("KEY", "notes")]
                preferred = "en" if "en" in value_columns else (value_columns[0] if value_columns else None)
                for row in reader:
                    key = (row.get("KEY") or "").strip()
                    if not key:
                        continue
                    value = ""
                    if preferred:
                        value = (row.get(preferred) or "").strip()
                    if not value:
                        for column in value_columns:
                            candidate = (row.get(column) or "").strip()
                            if candidate:
                                value = candidate
                                break
                    if value:
                        game_strings[key] = _extract_primary_language_text(html.unescape(value))
                        parsed_any = True
        except Exception:
            parsed_any = False

        if parsed_any:
            continue

        # Legacy fallback — headerless 2-column "key,value" file.
        for line in text.splitlines():
            parts = line.split(",", 1)
            if len(parts) != 2:
                continue
            key, value = parts[0].strip(), parts[1].strip()
            if key and value:
                game_strings[key] = _extract_primary_language_text(html.unescape(value))
    return game_strings


def _load_gpak_csv_strings(
    file_obj,
    file_offsets: dict[str, tuple[int, int]],
    target_name: str,
    key_column: str = "KEY",
    value_column: str = "en",
) -> dict[str, str]:
    """Read one CSV file from the game pack and return a key->column mapping."""
    entry = file_offsets.get(target_name)
    if entry is None:
        return {}

    offset, size = entry
    file_obj.seek(offset)
    text = file_obj.read(size).decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        return {}

    values: dict[str, str] = {}
    for row in reader:
        key = (row.get(key_column) or "").strip()
        if not key:
            continue
        value = (row.get(value_column) or "").strip()
        if not value:
            # Fall back to the first non-key, non-notes column with a value.
            # (The previous implementation had mis-indented break/if that
            # abandoned the outer row iteration after the first fallback hit.)
            for column in reader.fieldnames:
                if column in {key_column, "notes"}:
                    continue
                candidate = (row.get(column) or "").strip()
                if candidate:
                    value = candidate
                    break
        if value:
            values[key] = _extract_primary_language_text(html.unescape(value))
    return values


def _swf_rect_size(data: bytes, offset: int) -> int:
    """Return the size in bytes of the SWF RECT header at offset."""
    if offset >= len(data):
        return 0
    nbits = data[offset] >> 3
    bit_length = 5 + (4 * nbits)
    return (bit_length + 7) // 8


def _parse_swf_symbol_names(raw: bytes) -> list[str]:
    """Extract SymbolClass names from a SWF file."""
    if len(raw) < 12 or raw[:3] not in {b"FWS", b"CWS"}:
        return []

    data = raw
    if raw[:3] == b"CWS":
        try:
            data = raw[:8] + zlib.decompress(raw[8:])
        except Exception:
            return []

    try:
        pos = 8 + _swf_rect_size(data, 8) + 4
    except Exception:
        return []
    if pos >= len(data):
        return []

    names: list[str] = []
    seen: set[str] = set()
    while pos + 2 <= len(data):
        record = struct.unpack_from("<H", data, pos)[0]
        pos += 2
        code = record >> 6
        length = record & 0x3F
        if length == 0x3F:
            if pos + 4 > len(data):
                break
            length = struct.unpack_from("<I", data, pos)[0]
            pos += 4
        if pos + length > len(data):
            break

        payload = data[pos:pos + length]
        pos += length

        if code == 76 and len(payload) >= 2:  # SymbolClass
            count = struct.unpack_from("<H", payload, 0)[0]
            off = 2
            for _ in range(count):
                if off + 2 > len(payload):
                    break
                off += 2  # symbol ID
                end = payload.find(b"\x00", off)
                if end == -1:
                    break
                name = payload[off:end].decode("utf-8", errors="replace").strip()
                off = end + 1
                if not name or name in seen:
                    continue
                seen.add(name)
                names.append(name)
        elif code == 0:
            break

    return names


def _resolve_game_string(value: str, game_strings: dict[str, str]) -> str:
    """Resolve chained game-string references of the form [KEY]."""
    current = value.strip()
    seen: set[str] = set()
    while current.startswith("[") and current.endswith("]"):
        key = current[1:-1].strip()
        if not key or key in seen:
            break
        seen.add(key)
        next_value = game_strings.get(key)
        if next_value is None:
            break
        current = next_value.strip()
    return _extract_primary_language_text(current)


def _extract_primary_language_text(value: str) -> str:
    """Return the primary-language segment from packed localized strings."""
    text = str(value or "").replace("\u00a0", " ").strip()
    if not text:
        return ""

    # Common packed format where languages are concatenated with triple bars.
    if "|||" in text:
        first = text.split("|||", 1)[0].strip()
        return first or text

    lang_token = r"(?:en(?:[-_](?:us|gb))?|english|ru|russian|pl|polish|zh(?:[-_]cn)?|chinese|ja|japanese|ko|korean)"
    token_prefix = re.compile(rf"^\s*(?:\[{lang_token}\]|{lang_token})\s*[:=\-]\s*", flags=re.IGNORECASE)
    token_anywhere = re.compile(rf"(?:^|\s*[|/;]\s*)(?:\[{lang_token}\]|{lang_token})\s*[:=\-]\s*", flags=re.IGNORECASE)

    if token_anywhere.search(text):
        chunks = [chunk.strip() for chunk in re.split(r"\s*[|/;]\s*", text) if chunk.strip()]
        parsed: list[tuple[str, str]] = []
        for chunk in chunks:
            match = re.match(
                rf"^\s*(?:\[(?P<btag>{lang_token})\]|(?P<tag>{lang_token}))\s*[:=\-]\s*(?P<body>.+)$",
                chunk,
                flags=re.IGNORECASE,
            )
            if not match:
                continue
            tag = (match.group("btag") or match.group("tag") or "").strip().lower()
            body = (match.group("body") or "").strip()
            if body:
                parsed.append((tag, body))
        if parsed:
            for tag, body in parsed:
                if tag.startswith("en") or tag == "english":
                    return body
            return parsed[0][1]

    if token_prefix.match(text):
        cleaned = token_prefix.sub("", text, count=1).strip()
        return cleaned or text

    return text


def _parse_mutation_gon(
    content: str,
    game_strings: dict[str, str],
    category: str,
    mutation_strings: dict[str, str] | None = None,
) -> dict[int, tuple[str, str, str]]:
    """Parse a mutation GON file into {slot_id: (display_name, stat_desc, gon_stats)}.

    ``gon_stats`` is always extracted from the GON block header (e.g.
    ``+1 CON, -1 SPD``) and may differ from ``stat_desc`` which comes
    from the localized CSV strings.  Stat bonus computation should
    prefer ``gon_stats`` so that mutations whose CSV description uses
    non-stat phrasing (e.g. "Start with +1 Bonus Attack") still
    contribute the correct stat delta.
    """
    result: dict[int, tuple[str, str, str]] = {}
    mutation_strings = mutation_strings or {}
    csv_prefix = f"MUTATION_{category.upper()}_"

    def _extract_block(start_pos: int) -> tuple[str, int]:
        depth, end = 1, start_pos
        while end < len(content) and depth > 0:
            if content[end] == "{":
                depth += 1
            elif content[end] == "}":
                depth -= 1
            end += 1
        return content[start_pos:end - 1], end

    def _gon_stat_string(block: str) -> str:
        """Always extract stat deltas from the GON block header."""
        header = block.split("{")[0]
        stats: list[str] = []
        for key, label in _STAT_LABELS.items():
            stat_match = re.search(rf"(?<!\w){re.escape(key)}\s+(-?\d+)", header)
            if stat_match:
                value = int(stat_match.group(1))
                stats.append(f"{'+' if value > 0 else ''}{value} {label}")
        return ", ".join(stats)

    def _block_to_entry(slot_id: int, block: str):
        name_match = re.search(r"//\s*(.+)", block)
        raw_name = name_match.group(1).strip().title() if name_match else f"Mutation {slot_id}"
        raw_name = re.sub(r"\s*\(.*", "", raw_name).strip() or raw_name
        gon_stats = _gon_stat_string(block)
        is_birth_defect = bool(re.search(r"\btag\s+birth_defect\b", block))
        csv_key = f"{csv_prefix}{slot_id}_DESC"
        if csv_key in mutation_strings:
            stat_desc = _resolve_game_string(mutation_strings[csv_key], game_strings).strip().rstrip(".")
        elif csv_key in game_strings:
            stat_desc = _resolve_game_string(game_strings[csv_key], game_strings).strip().rstrip(".")
        else:
            stat_desc = gon_stats
        result[slot_id] = (raw_name, stat_desc, gon_stats, is_birth_defect)

    idx = 0
    while idx < len(content):
        # Match any numeric ID (including low IDs like 2); skip non-defect low
        # IDs below — but include them when they carry `tag birth_defect`.
        match = re.search(r"(?<!\w)(\d+)\s*\{", content[idx:])
        if not match:
            break
        slot_id = int(match.group(1))
        block, idx = _extract_block(idx + match.end())
        if slot_id < 300 and not re.search(r"\btag\s+birth_defect\b", block):
            continue
        _block_to_entry(slot_id, block)

    m2_match = re.search(r"(?<!\w)-2\s*\{", content)
    if m2_match:
        block, _ = _extract_block(m2_match.end())
        csv_key_m2 = f"{csv_prefix}M2_DESC"
        if csv_key_m2 in mutation_strings:
            name_match = re.search(r"//\s*(.+)", block)
            raw_name = name_match.group(1).strip().title() if name_match else "Missing Part"
            raw_name = re.sub(r"\s*\(.*", "", raw_name).strip() or raw_name
            stat_desc = _resolve_game_string(mutation_strings[csv_key_m2], game_strings).strip().rstrip(".")
            result[0xFFFFFFFE] = (raw_name, stat_desc, _gon_stat_string(block), True)
        elif csv_key_m2 in game_strings:
            name_match = re.search(r"//\s*(.+)", block)
            raw_name = name_match.group(1).strip().title() if name_match else "Missing Part"
            raw_name = re.sub(r"\s*\(.*", "", raw_name).strip() or raw_name
            stat_desc = _resolve_game_string(game_strings[csv_key_m2], game_strings).strip().rstrip(".")
            result[0xFFFFFFFE] = (raw_name, stat_desc, _gon_stat_string(block), True)
        else:
            _block_to_entry(0xFFFFFFFE, block)

    return result


def _iter_gon_blocks(content: str):
    """Yield (block_name, block_body) for top-level brace blocks in a GON file."""
    idx = 0
    pattern = re.compile(r"(?m)^([A-Za-z0-9_]+)\s*\{")
    while idx < len(content):
        match = pattern.search(content, idx)
        if not match:
            return
        name = match.group(1)
        brace_start = content.find("{", match.start())
        if brace_start < 0:
            return
        depth = 0
        pos = brace_start
        while pos < len(content):
            ch = content[pos]
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    yield name, content[brace_start + 1:pos]
                    idx = pos + 1
                    break
            pos += 1
        else:
            return


def _coerce_furniture_value(value: str) -> object:
    text = value.strip()
    if text.lower() in {"true", "false"}:
        return text.lower() == "true"
    try:
        if "." in text:
            return float(text)
        return int(text)
    except Exception:
        return text


def _parse_furniture_gon(content: str, furniture_strings: dict[str, str]) -> dict[str, FurnitureDefinition]:
    """Parse furniture definitions from the game's furniture_effects.gon file."""
    definitions: dict[str, FurnitureDefinition] = {}

    for item_name, block in _iter_gon_blocks(content):
        properties: dict[str, object] = {}
        effects: dict[str, float] = {}
        name_key = ""
        desc_key = ""

        for raw_line in block.splitlines():
            line = raw_line.split("//", 1)[0].strip()
            if not line:
                continue
            parts = line.split()
            if len(parts) < 2:
                continue
            key = parts[0]
            value = " ".join(parts[1:]).strip()
            coerced = _coerce_furniture_value(value)
            properties[key] = coerced
            if key == "name":
                name_key = value
            elif key == "desc":
                desc_key = value
            elif isinstance(coerced, (int, float)):
                effects[key] = float(coerced)

        display_name = html.unescape(furniture_strings.get(name_key, "")).strip()
        if not display_name:
            display_name = item_name.replace("_", " ").strip().title()
        description = html.unescape(furniture_strings.get(desc_key, "")).strip()
        definitions[item_name] = FurnitureDefinition(
            item_name=item_name,
            display_name=display_name,
            description=description,
            effects=effects,
            properties=properties,
        )

    return definitions


def _looks_like_game_tag_resource(filename: str) -> bool:
    lowered = filename.lower()
    return any(token in lowered for token in ("tag", "badge", "name_tag", "name-tag"))


def _coerce_game_tag_definition_value(value: object) -> str:
    return str(value or "").strip()


def _parse_game_tag_csv(content: str, source_name: str) -> list[dict[str, str]]:
    records: list[dict[str, str]] = []
    reader = csv.DictReader(io.StringIO(content))
    if not reader.fieldnames:
        return records

    field_names = [str(field or "").strip() for field in reader.fieldnames]
    interesting = any(
        any(token in field.lower() for token in ("tag", "name", "icon", "color", "image", "badge", "tooltip", "desc"))
        for field in field_names
    )
    if not interesting:
        return records

    for row in reader:
        record: dict[str, str] = {"source": source_name}
        for key, value in row.items():
            k = str(key or "").strip().lower()
            v = _coerce_game_tag_definition_value(value)
            if not v:
                continue
            if k in {"id", "key", "tag", "tag_id", "name_tag"} and "id" not in record:
                record["id"] = v
                continue
            if k in {"name", "title", "label", "display_name", "text"} and "name" not in record:
                record["name"] = v
                continue
            if k in {"color", "colour", "hex", "tint"} and "color" not in record:
                record["color"] = v
                continue
            if k in {"image", "image_path", "icon", "texture", "sprite"} and "image_path" not in record:
                record["image_path"] = v
                continue
            if k in {"tooltip", "description", "desc", "details"} and "tooltip" not in record:
                record["tooltip"] = v
                continue
        if "id" not in record and "name" in record:
            record["id"] = record["name"]
        if "id" in record or "name" in record or "image_path" in record:
            records.append(record)
    return records


def _parse_game_tag_gon(content: str, source_name: str) -> list[dict[str, str]]:
    records: list[dict[str, str]] = []

    for block_name, block in _iter_gon_blocks(content):
        block_key = block_name.strip()
        lowered = block_key.lower()
        if not any(token in lowered for token in ("tag", "badge", "name_tag", "name-tag")):
            lines = block.lower()
            if not any(token in lines for token in (" tag ", "color ", "icon ", "image ", "badge ")):
                continue

        record: dict[str, str] = {"source": source_name}
        for raw_line in block.splitlines():
            line = raw_line.split("//", 1)[0].strip()
            if not line:
                continue
            parts = line.split(None, 1)
            if len(parts) != 2:
                continue
            key = parts[0].strip().lower()
            value = parts[1].strip().strip('"')
            if not value:
                continue
            if key in {"id", "key", "tag", "tag_id", "name_tag"} and "id" not in record:
                record["id"] = value
            elif key in {"name", "title", "label", "display_name", "text"} and "name" not in record:
                record["name"] = value
            elif key in {"color", "colour", "hex", "tint"} and "color" not in record:
                record["color"] = value
            elif key in {"image", "image_path", "icon", "texture", "sprite"} and "image_path" not in record:
                record["image_path"] = value
            elif key in {"tooltip", "description", "desc", "details"} and "tooltip" not in record:
                record["tooltip"] = value
        if "id" not in record and block_key:
            record["id"] = block_key
        if "id" in record or "name" in record or "image_path" in record:
            records.append(record)

    return records


def _parse_game_tag_resource(source_name: str, content: str) -> list[dict[str, str]]:
    lower = source_name.lower()
    if lower.endswith(".csv"):
        return _parse_game_tag_csv(content, source_name)
    if lower.endswith(".gon"):
        return _parse_game_tag_gon(content, source_name)
    return []
