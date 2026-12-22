"""Standalone MCP server: lets Claude Code (or any MCP client) read your save.

Run it through Claude Code, from the repository folder:

    claude mcp add mewgenics -- python src/mewgenics/ai/mcp_server.py

Add ``--save PATH`` to pin a save; by default it uses your most recently
written save and re-reads it whenever the game writes it. Every tool is
read-only. Stdout carries the MCP protocol, so all logging goes to stderr.
"""
from __future__ import annotations

import argparse
import json
import logging
import os
import sys
import threading

if __package__ in (None, ""):
    # Allow ``python src/mewgenics/ai/mcp_server.py`` as well as ``-m``.
    # Replace the script's own folder (it holds tools.py) with src/.
    sys.path[0] = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

logging.basicConfig(stream=sys.stderr, level=logging.WARNING)
logger = logging.getLogger("mewgenics.mcp")


def newest_save() -> str | None:
    from mewgenics.utils.paths import APPDATA_SAVE_DIR
    from save_parser.save_file import find_save_files
    saves = find_save_files(APPDATA_SAVE_DIR)
    return saves[0] if saves else None


def load_context(save_path: str):
    """Parse a save headlessly with the same sidecars the app applies."""
    from save_parser import apply_pedigree_inbreeding, parse_save
    from mewgenics.utils.calibration import _apply_calibration, _load_gender_overrides
    from mewgenics.utils.cat_persistence import (
        _load_blacklist, _load_must_breed, _load_not_adventured, _load_pinned, _load_tags,
    )
    from mewgenics.utils.save_snapshot import snapshot
    from mewgenics.ai.tools import SaveContext

    with snapshot(save_path) as snap:
        save = parse_save(snap)
    cats = save[0]
    for load in (_load_blacklist, _load_must_breed, _load_pinned, _load_tags,
                 _load_not_adventured, _load_gender_overrides, _apply_calibration):
        load(save_path, cats)
    apply_pedigree_inbreeding(cats)  # as the roster does; the parser leaves sexuality there
    return SaveContext(cats=cats, accessible_keys=set(save.accessible_cats), save_path=save_path)


class _Live:
    """Holds the context and reloads it when the save file changes."""

    def __init__(self, pinned: str | None):
        self._pinned = pinned
        self._lock = threading.Lock()
        self._ctx = None
        self._stamp = None

    def get(self):
        path = self._pinned or newest_save()
        if not path or not os.path.exists(path):
            raise RuntimeError("No Mewgenics save found. Start the server with --save PATH.")
        stamp = (path, os.path.getmtime(path))
        with self._lock:
            if stamp != self._stamp:
                self._ctx = load_context(path)
                self._stamp = stamp
            return self._ctx


def build_server(live: _Live):
    from mcp.server.mcpserver import MCPServer
    from mewgenics.ai.tools import SYSTEM_PROMPT, TOOLS, ToolError, call_tool

    server = MCPServer(name="mewgenics", instructions=SYSTEM_PROMPT)

    def register(name: str, doc: str, params: dict):
        # Typed signature so the MCP schema shows real parameters.
        from mewgenics.ai.tools import REQUIRED
        import inspect

        sig_params = [
            inspect.Parameter(p, inspect.Parameter.KEYWORD_ONLY, annotation=typ,
                              default=inspect.Parameter.empty if default is REQUIRED else default)
            for p, (typ, _desc, default) in params.items()
        ]

        def handler(**kwargs) -> str:
            try:
                return json.dumps(call_tool(live.get(), name, kwargs), default=str)
            except ToolError as exc:
                return json.dumps({"error": str(exc)})

        handler.__signature__ = inspect.Signature(sig_params, return_annotation=str)
        handler.__name__ = name
        handler.__doc__ = doc
        server.tool(name=name, description=doc)(handler)

    for name, (_fn, doc, params) in TOOLS.items():
        register(name, doc, params)
    return server


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--save", help="Save file to read (default: your newest save)")
    args = parser.parse_args(argv)

    # Importing the app package prints nothing to stdout, but make sure of it:
    # anything on stdout before the protocol starts corrupts the stream.
    real_stdout = sys.stdout
    sys.stdout = sys.stderr
    try:
        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        import mewgenics  # noqa: F401 - runs one-time setup (game data, thresholds)
        live = _Live(args.save)
        server = build_server(live)
    finally:
        sys.stdout = real_stdout
    server.run("stdio")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
