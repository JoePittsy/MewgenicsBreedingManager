"""Records what the desktop app reads from each sample save, for the web tests to match.

Run from the repository root after changing the Python parser:
    python web/tests/golden/generate.py
"""
import gzip
import json
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUTPUT = Path(__file__).resolve().parent / "expected"
sys.path.insert(0, str(ROOT / "src"))

from save_parser import kinship_coi, parse_save  # noqa: E402

STATUS = {"In House": "house", "Adventure": "adventure", "Gone": "gone"}


def key_of(cat):
    return cat.db_key if cat is not None else None


def describe_cat(cat, accessible, memo):
    status = STATUS[cat.status]
    return {
        "key": cat.db_key,
        "id": cat.unique_id,
        "name": cat.name,
        "gender": {"?": "unknown"}.get(cat.gender, cat.gender),
        "sexuality": cat.sexuality,
        "baseStats": list(cat.base_stats.values()),
        "totalStats": list(cat.total_stats.values()),
        "hasAdventured": cat.has_adventured,
        "age": cat.age,
        "deathDay": cat.death_day,
        "aggression": cat.aggression,
        "libido": cat.libido,
        "className": cat.cat_class,
        "abilities": cat.abilities,
        "passives": cat.passive_abilities,
        "passiveTiers": [cat.passive_tiers.get(name, 1) for name in cat.passive_abilities],
        "disorders": cat.disorders,
        "mutations": cat.mutations,
        "defects": cat.defects,
        "status": status,
        "room": cat.room if status == "house" else "",
        "parents": [key_of(cat.parent_a), key_of(cat.parent_b)],
        "children": [child.db_key for child in cat.children],
        "lovers": [other.db_key for other in cat.lovers],
        "haters": [other.db_key for other in cat.haters],
        "generation": cat.generation,
        "inbreeding": kinship_coi(cat.parent_a, cat.parent_b, memo),
        "canAdventure": status != "gone" and not cat.has_adventured and cat.db_key in accessible,
    }


def describe_save(path):
    save = parse_save(str(path))
    memo = {}
    return {
        "cats": [describe_cat(cat, save.accessible_cats, memo) for cat in save.cats],
        "unreadable": [key for key, _reason in save.errors],
        "furniture": [{"key": f.key, "name": f.item_name, "room": f.room} for f in save.furniture],
        "unlockedRooms": save.unlocked_house_rooms,
    }


def main():
    OUTPUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        zipfile.ZipFile(ROOT / "tools/saves/saves.zip").extractall(folder)
        for path in sorted(Path(folder).glob("*.sav")):
            text = json.dumps(describe_save(path), ensure_ascii=False, separators=(",", ":"))
            # A fixed timestamp keeps the file identical when nothing has changed.
            (OUTPUT / f"{path.name}.json.gz").write_bytes(gzip.compress(text.encode(), mtime=0))
            print(path.name)


if __name__ == "__main__":
    main()
