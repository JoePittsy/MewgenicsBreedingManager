"""Records what the desktop app reads from each sample save, for the web tests to match.

Run from the repository root after changing the Python parser or updating the game data. The zip
comes from the site's game-files.html page:
    python web/tests/golden/generate.py path/to/mewgenics-game-text.zip
"""
import gzip
import json
import multiprocessing
import os
import struct
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUTPUT = Path(__file__).resolve().parent / "expected"
sys.path[:0] = [str(ROOT / "src"), str(Path(__file__).resolve().parent)]

from save_parser import (  # noqa: E402
    GameData, build_furniture_room_summaries, get_parents, kinship_coi, parse_save, set_class_levelup_stats,
    set_class_stat_mods, set_visual_mut_data, shared_ancestor_counts,
)

import breeding  # noqa: E402

# The app's own settings are read and written under the home folder, so point it at an empty one.
os.environ["HOME"] = os.environ["LOCALAPPDATA"] = os.environ["APPDATA"] = tempfile.mkdtemp()
import desktop_rooms  # noqa: E402
import desktop_scores  # noqa: E402
from mewgenics.utils.cat_analysis import _donation_candidate_reason, _is_exceptional_breeder  # noqa: E402
from mewgenics.utils.class_suggest import available_classes  # noqa: E402
from mewgenics.utils.recommendations import recommend_actions  # noqa: E402

# The web version uses the game's exact rules for how attracted two cats are, so leave that out of the scores.
# From 0.4 up, attraction has no effect on them.
attraction = breeding.game_compatibility
breeding.game_compatibility = lambda a, b, comfort=0.0: 0.4

STATUS = {"In House": "house", "Adventure": "adventure", "Gone": "gone"}


def load_game_data(zip_path, folder):
    """The desktop app only reads the game's own archive, so pack the zip back into that format."""
    with zipfile.ZipFile(zip_path) as archive:
        files = [(name.encode(), archive.read(name)) for name in archive.namelist() if name.startswith("data/")]
    names = b"".join(struct.pack("<H", len(name)) + name + struct.pack("<I", len(data)) for name, data in files)
    path = Path(folder) / "resources.gpak"
    path.write_bytes(struct.pack("<I", len(files)) + names + b"".join(data for _, data in files))
    game_data = GameData.from_gpak(str(path))
    for mutations in game_data.visual_mutation_data.values():
        # The desktop app reads the id -2, a missing part, as 2 as well. That one is an ordinary part.
        mutations.pop(2, None)
    set_visual_mut_data(game_data.visual_mutation_data)
    set_class_stat_mods(game_data.class_stat_mods)
    set_class_levelup_stats(game_data.class_levelup_stats)
    return game_data.furniture_data


def describe_mutations(cat, is_defect):
    """The body parts and id of each one. The web version tidies up the names, so they are left out."""
    parts = {}
    for entry in cat.visual_mutation_entries:
        if entry["is_defect"] == is_defect:
            parts.setdefault((entry["group_key"], entry["mutation_id"]), []).append(entry["slot_label"])
    return [f"{' / '.join(labels)} {mutation_id}" for (_, mutation_id), labels in parts.items()]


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
        "mutations": describe_mutations(cat, is_defect=False),
        "defects": describe_mutations(cat, is_defect=True),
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


def describe_recommendations(save):
    """Marks some cats so that every rule is used. The web tests mark the same ones."""
    for cat in save.cats:
        cat.must_breed = cat.db_key % 11 == 0
        cat.is_blacklisted = cat.db_key % 7 == 0
    recommendations = recommend_actions(
        save.cats, save.accessible_cats, available_classes(save.cats),
        is_exceptional=_is_exceptional_breeder, donation_reason=_donation_candidate_reason,
    )
    return [[r.cat.db_key, r.action, r.reason_text] for r in recommendations]


def describe_pairs(save):
    """For a few of the cats, each partner with the pair's score, risk, and shared ancestors in all and recently."""
    living = [cat for cat in save.cats if cat.status != "Gone"]
    haters = {cat.db_key: {other.db_key for other in cat.haters} for cat in living}
    parents = {cat.db_key: {parent.db_key for parent in get_parents(cat)} for cat in living}
    rows = {}
    for cat in living[::max(1, len(living) // 6)]:
        rows[cat.db_key] = [
            [other.db_key, round(pair.quality, 6), round(pair.risk, 6), *shared_ancestor_counts(cat, other)]
            for other in living if other is not cat
            and (pair := breeding.score_pair(cat, other, hater_key_map=haters, parent_key_map=parents)).compatible
        ]
    return rows


def summarise_rooms(save, definitions):
    by_room = {}
    for item in save.furniture:
        by_room.setdefault(item.room, []).append(item)
    return {summary.room: summary for summary in build_furniture_room_summaries(by_room, definitions, save.cats)}


def describe_layout(save, summaries):
    guess, breeding.game_compatibility = breeding.game_compatibility, attraction
    try:
        return desktop_rooms.describe_layout(save, summaries)
    finally:
        breeding.game_compatibility = guess


def describe_save(path, furniture):
    save = parse_save(str(path))
    memo = {}
    summaries = summarise_rooms(save, furniture)
    return {
        "cats": [describe_cat(cat, save.accessible_cats, memo) for cat in save.cats],
        "unreadable": [key for key, _reason in save.errors],
        "furniture": [{"key": f.key, "name": f.item_name, "room": f.room} for f in save.furniture],
        "unlockedRooms": save.unlocked_house_rooms,
        "rooms": {room: summary.effective_effects for room, summary in summaries.items()},
        "layout": describe_layout(save, summaries),
        "pairs": describe_pairs(save),
        "recommendations": describe_recommendations(save),
        "scores": desktop_scores.describe_scores(save),
    }


def record(path, furniture):
    text = json.dumps(describe_save(path, furniture), ensure_ascii=False, separators=(",", ":"))
    # A fixed timestamp keeps the file identical when nothing has changed.
    (OUTPUT / f"{path.name}.json.gz").write_bytes(gzip.compress(text.encode(), mtime=0))
    print(path.name)


def main():
    OUTPUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        furniture = load_game_data(sys.argv[1], folder)
        zipfile.ZipFile(ROOT / "tools/saves/saves.zip").extractall(folder)
        saves = sorted(Path(folder).glob("*.sav"), key=lambda path: -path.stat().st_size)
        # Forked processes keep the game data that was just loaded.
        with multiprocessing.get_context("fork").Pool() as pool:
            pool.starmap(record, [(path, furniture) for path in saves], chunksize=1)


if __name__ == "__main__":
    main()
