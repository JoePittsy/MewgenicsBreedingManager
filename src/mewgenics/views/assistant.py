"""Ask Claude: a chat panel that answers questions about the loaded save.

Runs Claude Code through the Claude Agent SDK (``pip install claude-agent-sdk``)
with only the read-only tools in ``mewgenics.ai.tools``: no file, shell or web
access. Uses whatever account Claude Code is logged in with on this computer.
"""
from __future__ import annotations

import asyncio
import collections
import json
import logging
import shutil
import threading
from typing import Callable, Optional

from PySide6.QtCore import QThread, QUrl, Signal
from PySide6.QtGui import QCursor, QDesktopServices
from PySide6.QtWidgets import (
    QToolTip, QHBoxLayout, QLabel, QPlainTextEdit, QPushButton, QTextBrowser, QVBoxLayout, QWidget,
)

from error_logging import log_suppressed
from mewgenics import theme
from mewgenics.ai.tools import SYSTEM_PROMPT, TOOLS, SaveContext, ToolError, call_tool, json_schema
from mewgenics.utils.localization import _tr
from mewgenics.views.chat_render import NameLinker, cat_card_html, chat_css, markdown_to_html

logger = logging.getLogger("mewgenics.assistant")

SERVER_NAME = "mewgenics"
TOOL_NAMES = [f"mcp__{SERVER_NAME}__{n}" for n in TOOLS]

SETUP_TEXT = (
    "Ask Claude needs the Claude Agent SDK and a Claude login on this computer.\n\n"
    "1. In a terminal: pip install claude-agent-sdk\n"
    "2. Log in once: run claude and use /login (or set ANTHROPIC_API_KEY).\n"
    "3. Restart the app."
)


def sdk_available() -> bool:
    try:
        import claude_agent_sdk  # noqa: F401
    except ImportError:
        return False
    return True


def _build_mcp_server(get_ctx: Callable[[], Optional[SaveContext]]):
    from claude_agent_sdk import create_sdk_mcp_server, tool

    def make(name: str):
        _fn, doc, _params = TOOLS[name]

        @tool(name, doc, json_schema(name))
        async def handler(args):
            ctx = get_ctx()
            if ctx is None:
                return {"content": [{"type": "text", "text": "No save is loaded."}], "is_error": True}
            try:
                text = json.dumps(call_tool(ctx, name, args), default=str)
            except ToolError as exc:
                return {"content": [{"type": "text", "text": str(exc)}], "is_error": True}
            return {"content": [{"type": "text", "text": text}]}

        return handler

    return create_sdk_mcp_server(name=SERVER_NAME, tools=[make(n) for n in TOOLS])


class AssistantWorker(QThread):
    """Owns one Claude session on its own asyncio loop."""

    reply = Signal(str)       # a block of assistant text
    tool_used = Signal(str)   # tool name, for the status line
    turn_done = Signal(str)   # "" on success, else an error message
    failed = Signal(str)      # the session couldn't start or died

    def __init__(self, get_ctx: Callable[[], Optional[SaveContext]], cwd: str, parent=None):
        super().__init__(parent)
        self._get_ctx = get_ctx
        self._cwd = cwd
        self._stderr: collections.deque = collections.deque(maxlen=25)
        self._loop: Optional[asyncio.AbstractEventLoop] = None
        self._queue: Optional[asyncio.Queue] = None
        self._client = None
        self._lock = threading.Lock()
        self._pending: list = []  # prompts sent before the loop is running

    # Called from the UI thread.
    def ask(self, text: Optional[str]) -> None:
        with self._lock:
            if self._loop is None:
                self._pending.append(text)
                return
            self._loop.call_soon_threadsafe(self._queue.put_nowait, text)

    def stop_turn(self) -> None:
        if self._loop and self._client:
            asyncio.run_coroutine_threadsafe(self._client.interrupt(), self._loop)

    def shutdown(self) -> None:
        if self.isRunning():
            self.ask(None)
            self.wait(10000)

    def run(self) -> None:
        self._stderr.clear()
        try:
            asyncio.run(self._main())
        except Exception as exc:  # noqa: BLE001 - surface anything to the panel
            logger.exception("assistant session failed")
            self.failed.emit(self._explain(exc))

    def _on_stderr(self, line: str) -> None:
        line = line.rstrip()
        if line:
            self._stderr.append(line)
            logger.warning("claude: %s", line)

    def _explain(self, exc: Exception) -> str:
        """The error plus what Claude Code printed, so the cause is visible."""
        message = str(exc).split("\n")[0] or exc.__class__.__name__
        details = "\n".join(self._stderr) or (getattr(exc, "stderr", None) or "").strip()
        text = f"Claude couldn't start: {message}"
        if details:
            text += "\n\nClaude Code said:\n\n```\n" + details[-3000:] + "\n```"
        low = details.lower()
        if "login" in low or "api key" in low or "auth" in low:
            text += "\n\nRun claude in a terminal and use /login, then try again."
        elif "bash" in low:
            text += ("\n\nOn Windows, Claude Code needs Git for Windows (git-bash). Install it, "
                     "or set CLAUDE_CODE_GIT_BASH_PATH to your bash.exe, then restart the app.")
        return text

    async def _main(self) -> None:
        from claude_agent_sdk import (
            AssistantMessage, ClaudeAgentOptions, ClaudeSDKClient, CLINotFoundError,
            ResultMessage, TextBlock, ToolUseBlock,
        )
        with self._lock:
            self._queue = asyncio.Queue()
            for text in self._pending:
                self._queue.put_nowait(text)
            self._pending.clear()
            self._loop = asyncio.get_running_loop()
        options = ClaudeAgentOptions(
            tools=[],                       # no built-in file, shell or web tools
            allowed_tools=list(TOOL_NAMES),
            mcp_servers={SERVER_NAME: _build_mcp_server(self._get_ctx)},
            strict_mcp_config=True,
            permission_mode="dontAsk",      # anything not listed above is refused
            setting_sources=[],             # ignore the user's Claude Code settings
            system_prompt=SYSTEM_PROMPT,
            cwd=self._cwd,
            # Prefer the Claude Code you installed and log in with; else the SDK's own copy.
            cli_path=shutil.which("claude"),
            stderr=self._on_stderr,
        )
        try:
            async with ClaudeSDKClient(options=options) as client:
                self._client = client
                while True:
                    prompt = await self._queue.get()
                    if prompt is None:
                        return
                    await client.query(prompt)
                    error = ""
                    async for msg in client.receive_response():
                        if isinstance(msg, AssistantMessage):
                            for block in msg.content:
                                if isinstance(block, TextBlock) and block.text.strip():
                                    self.reply.emit(block.text)
                                elif isinstance(block, ToolUseBlock):
                                    self.tool_used.emit(block.name.rsplit("__", 1)[-1])
                        elif isinstance(msg, ResultMessage) and msg.is_error:
                            error = msg.result or msg.subtype or "Claude stopped with an error."
                    self.turn_done.emit(error)
        except CLINotFoundError:
            self.failed.emit(SETUP_TEXT)
        finally:
            self._client = None


class AssistantView(QWidget):
    """Chat transcript, input box, and Send / Stop / New chat."""

    def __init__(self, parent=None):
        super().__init__(parent)
        self._ctx: Optional[SaveContext] = None
        self._worker: Optional[AssistantWorker] = None
        self._busy = False
        self._log: list[tuple[str, str]] = []
        self._linker = NameLinker()
        self._cats_by_key: dict = {}
        self._navigate: Optional[Callable[[int], None]] = None

        vb = QVBoxLayout(self)
        vb.setContentsMargins(16, 12, 16, 12)
        vb.setSpacing(8)
        vb.addWidget(theme.set_role(QLabel(_tr("assistant.title", default="Ask Claude")), "title"))
        vb.addWidget(theme.set_role(QLabel(_tr(
            "assistant.hint",
            default="Ask about your cats: who to breed, keep, donate or send out. "
                    "Claude can read your loaded save but can't change anything.")), "hint"))

        self._transcript = theme.set_role(QTextBrowser(), "doc")
        self._transcript.setOpenLinks(False)
        self._transcript.document().setDefaultStyleSheet(chat_css())
        self._transcript.highlighted.connect(self._on_link_hover)
        self._transcript.anchorClicked.connect(self._on_link_click)
        vb.addWidget(self._transcript, 1)

        self._status = theme.set_role(QLabel(""), "muted")
        vb.addWidget(self._status)

        self._input = QPlainTextEdit()
        self._input.setPlaceholderText(_tr(
            "assistant.placeholder",
            default="For example: Who should Gelatina breed with? (Ctrl+Enter to send)"))
        self._input.setFixedHeight(72)
        vb.addWidget(self._input)

        row = QHBoxLayout()
        row.addStretch(1)
        self._btn_new = QPushButton(_tr("assistant.new", default="New chat"))
        self._btn_stop = QPushButton(_tr("assistant.stop", default="Stop"))
        self._btn_send = theme.set_role(QPushButton(_tr("assistant.send", default="Send")), "primary")
        for b in (self._btn_new, self._btn_stop, self._btn_send):
            row.addWidget(b)
        vb.addLayout(row)

        self._btn_send.clicked.connect(self._send)
        self._btn_stop.clicked.connect(self._stop)
        self._btn_new.clicked.connect(self.new_chat)
        self._input.installEventFilter(self)

        if not sdk_available():
            self._show_setup()
        self._update_buttons()

    # ── context from MainWindow ──────────────────────────────────────────
    def set_context(self, cats, accessible_keys, save_path: str = "") -> None:
        self._ctx = SaveContext(cats=list(cats or []), accessible_keys=set(accessible_keys or ()),
                                save_path=save_path or "")
        self._rebuild_linker()
        if self._log:
            self._render()  # re-link names against the reloaded save

    def set_navigate_to_cat_callback(self, callback: Callable[[int], None]) -> None:
        self._navigate = callback

    def _get_ctx(self) -> Optional[SaveContext]:
        return self._ctx

    # ── chat ─────────────────────────────────────────────────────────────
    def eventFilter(self, obj, event):
        from PySide6.QtCore import QEvent, Qt
        if obj is self._input and event.type() == QEvent.KeyPress:
            if event.key() in (Qt.Key_Return, Qt.Key_Enter) and event.modifiers() & Qt.ControlModifier:
                self._send()
                return True
        return super().eventFilter(obj, event)

    def _ensure_worker(self) -> bool:
        if self._worker is not None:
            return True
        if not sdk_available():
            self._show_setup()
            return False
        from mewgenics.utils.paths import APPDATA_CONFIG_DIR
        w = AssistantWorker(self._get_ctx, APPDATA_CONFIG_DIR, self)
        w.reply.connect(lambda text: self._add("claude", text))
        w.tool_used.connect(lambda name: self._status.setText(
            _tr("assistant.looking", default="Looking up: {name}").format(name=name.replace("_", " "))))
        w.turn_done.connect(self._on_turn_done)
        w.failed.connect(self._on_failed)
        w.start()
        self._worker = w
        return True

    def _send(self) -> None:
        text = self._input.toPlainText().strip()
        if not text or self._busy:
            return
        if self._ctx is None:
            self._status.setText(_tr("assistant.no_save", default="Load a save first."))
            return
        if not self._ensure_worker():
            return
        self._input.clear()
        self._add("you", text)
        self._busy = True
        self._status.setText(_tr("assistant.thinking", default="Thinking…"))
        self._update_buttons()
        self._worker.ask(text)

    def _stop(self) -> None:
        if self._worker and self._busy:
            self._worker.stop_turn()
            self._status.setText(_tr("assistant.stopping", default="Stopping…"))

    def new_chat(self) -> None:
        self._shutdown_worker()
        self._log.clear()
        self._render()
        self._busy = False
        self._status.setText("")
        self._update_buttons()

    def _on_turn_done(self, error: str) -> None:
        self._busy = False
        self._status.setText(error)
        self._update_buttons()

    def _on_failed(self, message: str) -> None:
        self._busy = False
        self._worker = None
        self._add("error", message)
        self._status.setText("")
        self._update_buttons()

    def _show_setup(self) -> None:
        self._log = [("error", SETUP_TEXT)]
        self._render()

    def _update_buttons(self) -> None:
        self._btn_send.setEnabled(not self._busy)
        self._btn_stop.setEnabled(self._busy)

    # ── transcript ───────────────────────────────────────────────────────
    def _add(self, who: str, text: str) -> None:
        self._log.append((who, text))
        self._render()

    def _render(self) -> None:
        import html as _html
        names = {"you": "You", "claude": "Claude", "error": "Note"}
        parts = []
        for n, (who, text) in enumerate(self._log):
            if who == "you" and n:
                parts.append("<hr>")
            label = _html.escape(_tr("assistant." + who, default=names[who]))
            parts.append(f'<p class="who">{label}</p>')
            if who == "you":
                parts.append("<p>" + _html.escape(text).replace("\n", "<br>") + "</p>")
            else:
                body = markdown_to_html(text, self._linker)
                parts.append(f'<div class="note">{body}</div>' if who == "error" else body)
        self._transcript.setHtml("\n".join(parts))
        bar = self._transcript.verticalScrollBar()
        bar.setValue(bar.maximum())

    # ── cat links ────────────────────────────────────────────────────────
    def _rebuild_linker(self) -> None:
        cats = self._ctx.cats if self._ctx else []
        # Living cats first, so a reused name links to the cat you still have.
        ordered = sorted(cats, key=lambda c: (c.status == "Gone", c.status != "In House", c.db_key))
        self._cats_by_key = {c.db_key: c for c in cats}
        self._linker = NameLinker((c.name, c.db_key) for c in ordered)

    def _cat_from_url(self, url: QUrl):
        if url.scheme() != "cat":
            return None
        try:
            return self._cats_by_key.get(int(url.path() or url.toString().split(":", 1)[1]))
        except ValueError:
            return None

    def _on_link_hover(self, url: QUrl) -> None:
        cat = self._cat_from_url(url)
        if cat is None:
            QToolTip.hideText()
            return
        from mewgenics.utils.cat_analysis import _donation_candidate_reason, _is_exceptional_breeder
        ctx = self._ctx
        card = cat_card_html(
            cat,
            can_adventure=bool(ctx and cat.status == "In House" and cat.db_key in ctx.accessible_keys),
            donation_reason=_donation_candidate_reason(cat) if cat.status == "In House" else None,
            exceptional=bool(_is_exceptional_breeder(cat)),
        )
        QToolTip.showText(QCursor.pos(), card, self._transcript)

    def _on_link_click(self, url: QUrl) -> None:
        cat = self._cat_from_url(url)
        if cat is not None:
            if self._navigate is not None:
                self._navigate(cat.db_key)
        elif url.scheme() in ("http", "https"):
            QDesktopServices.openUrl(url)

    def _shutdown_worker(self) -> None:
        if self._worker is not None:
            w, self._worker = self._worker, None
            for sig in (w.reply, w.tool_used, w.turn_done, w.failed):
                try:
                    sig.disconnect()
                except (RuntimeError, TypeError):
                    log_suppressed("disconnect assistant signal")
            w.shutdown()

    def closeEvent(self, event):
        self._shutdown_worker()
        super().closeEvent(event)
