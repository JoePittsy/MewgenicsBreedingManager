"""Extract the small text data files from Mewgenics' resources.gpak.

Copies class, ability, passive, mutation, furniture and text-string files
(.gon/.csv/.txt/.json under data/) into a zip, plus a manifest of every file
in the archive. The output is a few MB instead of the 5 GB archive.

Usage (Python 3.9+, standard library only):
    python extract_gpak_data.py                      # auto-find the gpak
    python extract_gpak_data.py "D:\\path\\to\\resources.gpak"
    python extract_gpak_data.py <gpak> -o out.zip
"""
from __future__ import annotations

import argparse
import glob
import os
import struct
import sys
import zipfile

TEXT_EXTS = {".gon", ".csv", ".tsv", ".txt", ".json", ".xml", ".ini", ".yaml", ".yml", ".po", ".lang"}
# Text/strings files can live outside data/ after game updates; keep any path
# containing one of these, wherever it is.
PATH_HINTS = ("mutation", "text/", "strings", "locali", "lang/", "loc/", "ability", "abilities",
              "passive", "class", "disorder", "defect")
MAX_FILE_BYTES = 32 * 1024 * 1024  # data/text/combined.csv (all game text) is ~13 MB


def find_gpak() -> str | None:
    env = os.environ.get("MEWGENICS_GPAK_PATH", "").strip()
    candidates = [env] if env else []
    for root in (os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)"),
                 os.environ.get("ProgramFiles", r"C:\Program Files")):
        candidates.append(os.path.join(root, "Steam", "steamapps", "common", "Mewgenics", "resources.gpak"))
    # Other Steam libraries on any drive letter (e.g. D:\SteamLibrary).
    for drive in "CDEFGH":
        candidates += glob.glob(rf"{drive}:\*\steamapps\common\Mewgenics\resources.gpak")
    candidates.append(os.path.join(os.getcwd(), "resources.gpak"))
    return next((p for p in candidates if p and os.path.isfile(p)), None)


def read_directory(f) -> list[tuple[str, int, int]]:
    """Return [(name, offset, size)] from the gpak header."""
    (count,) = struct.unpack("<I", f.read(4))
    entries = []
    for _ in range(count):
        (name_len,) = struct.unpack("<H", f.read(2))
        name = f.read(name_len).decode("utf-8", errors="replace")
        (size,) = struct.unpack("<I", f.read(4))
        entries.append((name, size))
    offset = f.tell()
    out = []
    for name, size in entries:
        out.append((name, offset, size))
        offset += size
    return out


def wanted(name: str, size: int) -> bool:
    n = name.replace("\\", "/").lower()
    if size > MAX_FILE_BYTES or os.path.splitext(n)[1] not in TEXT_EXTS:
        return False
    return n.startswith("data/") or any(h in n for h in PATH_HINTS)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("gpak", nargs="?", help="path to resources.gpak (auto-detected if omitted)")
    ap.add_argument("-o", "--output", default="mewgenics_gamedata.zip", help="output zip (default: %(default)s)")
    args = ap.parse_args()

    gpak = args.gpak or find_gpak()
    if not gpak or not os.path.isfile(gpak):
        print("Couldn't find resources.gpak. Pass its path, e.g.:\n"
              '  python extract_gpak_data.py "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Mewgenics\\resources.gpak"')
        return 1

    print(f"Reading {gpak}")
    with open(gpak, "rb") as f:
        entries = read_directory(f)
        picked = [e for e in entries if wanted(e[0], e[2])]
        with zipfile.ZipFile(args.output, "w", zipfile.ZIP_DEFLATED) as z:
            manifest = "\n".join(f"{size}\t{name}" for name, _, size in entries)
            z.writestr("_manifest.tsv", "size\tname\n" + manifest + "\n")
            for name, offset, size in picked:
                f.seek(offset)
                z.writestr(name.replace("\\", "/"), f.read(size))

    total = sum(e[2] for e in picked)
    print(f"{len(entries)} files in archive; extracted {len(picked)} data files ({total / 1e6:.1f} MB raw)")
    picked_lower = {e[0].replace("\\", "/").lower() for e in picked}
    for key in ("data/classes/classes.gon", "data/text/combined.csv"):
        print(f"  {'found  ' if key in picked_lower else 'MISSING'} {key}")
    # Every archive entry mentioning mutations, extracted or not, so a moved
    # or renamed strings file shows up here.
    mut = [(n, s) for n, _, s in entries if "mutation" in n.lower()]
    print(f"  {len(mut)} archive entries mention 'mutation':")
    for n, s in mut[:40]:
        flag = "extracted" if n.replace("\\", "/").lower() in picked_lower else "skipped  "
        print(f"    {flag} {s:>9,}  {n}")
    if len(mut) > 40:
        print(f"    ... and {len(mut) - 40} more (see _manifest.tsv in the zip)")
    print(f"Wrote {os.path.abspath(args.output)} ({os.path.getsize(args.output) / 1e6:.1f} MB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
