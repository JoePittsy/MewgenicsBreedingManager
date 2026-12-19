# Design

Mewgenics Breeding Manager is a dense working tool: people keep it open beside the
game, scan tables of 100–4,000 cats and make breeding calls. The design gets out of
the way of the numbers.

**Direction: plain desktop software.** A neutral dark grey theme like common
developer tools: grey surfaces, light-grey text, one blue accent for things you can
act on, standard green/amber/red for state, and a yellow highlight for a stat of 7.

All tokens and the app-wide stylesheet live in `src/mewgenics/theme.py`. Nothing else
should define colours, fonts or stylesheets for ordinary widgets.

## Tokens

| Token | Hex | Use |
|---|---|---|
| `N0` | `#181818` | Shell: sidebar, menu bar, status bar |
| `N1` | `#1f1f1f` | App ground |
| `N2` | `#252526` | Content surface: tables, panels |
| `N3` | `#2d2d30` | Raised: headers, inputs, buttons |
| `N4` | `#333337` | Hover, alternate rows |
| `N5` | `#3f3f46` | Borders, dividers |
| `N6` | `#555555` | Strong borders, disabled fills, incompatible-row text |
| `T0` | `#e6e6e6` | Primary text |
| `T1` | `#cccccc` | Body text in dense tables |
| `T2` | `#9d9d9d` | Secondary text |
| `T3` | `#6e6e6e` | Muted / disabled text |
| `ACCENT` | `#3b82f6` | Primary actions, selection, current navigation item |
| `ACCENT_SOFT` | `#1f3a5f` | Selected row, checked toggle ground |
| `GOOD` / `GOOD_SOFT` | `#73c991` / `#1d3324` | Safe, ready, improves |
| `WARN` / `WARN_SOFT` | `#e2b04a` / `#3a311d` | Risky, needs attention |
| `BAD` / `BAD_SOFT` | `#f06b6b` / `#3d2424` | Unsafe, destructive, worse |
| `INFO` / `INFO_SOFT` | `#6cb6ff` / `#1c2b3d` | Neutral information (on adventure) |
| `SEAL` / `SEAL_SOFT` | `#f5cf5a` / `#3d3519` | Stats of 7+, exceptional breeders |

Stat values use `theme.stat_text_color(v)` (red → grey → green for 1–6) and
`theme.stat_background(v)`, which is `None` below 7.

## Type

The system UI font: **Segoe UI** on Windows, the platform default elsewhere.
Sizes: 11 (headers, captions), 12 (dense cells, chips), 13 (default), 15 (panel
titles), 18 (view titles). Weights: Regular, Medium for labels and headings,
SemiBold only for titles. Sentence case everywhere; no all-caps labels, no
letter-spacing.

## Roles

Style widgets by role, not by stylesheet: `theme.set_role(widget, "role")`.

- **Labels:** `title`, `heading`, `section`, `body`, `strong` (a bold value or result
  line), `hint`, `muted`, `good`, `warn`, `bad`, `chip`, `chip-good`, `chip-warn`, `chip-bad`,
  `thumb` (a small image-preview box with placeholder text).
- **Buttons:** default (neutral), `primary` (one per area, the main action),
  `danger` (destructive), `ghost` (low-emphasis; also on `QToolButton`), `active` (a filter that is on),
  `nav` (sidebar), `compact` (small in-row buttons such as table-cell actions or
  Up/Down; works on `QToolButton` too). Checkable buttons get an accent-soft
  ground when checked.
- **Inputs:** `inline` (a borderless line edit with an underline, for editing in a
  list), `invalid` (a line edit whose current text is rejected: `BAD` border).
- **Rich text:** `doc` on a `QTextBrowser` for guides and help pages; also call
  `browser.document().setDefaultStyleSheet(theme.doc_css())` so headings, links
  and tables use the palette.
- **Progress:** `status` on a `QProgressBar` that shows text (status bar); plain
  bars need no role.
- **Containers:** `sidebar`, `toolbar`, `panel`, `card` (a bordered group on the
  content surface; use a `QFrame`), `row` (a raised list row inside a card; use a
  `QFrame`), `splash` (the startup splash window).

Font size and UI zoom: `theme.app_stylesheet(scale, offset_px)` rebuilds the
stylesheet with every role's size scaled, and the main window re-applies it when
the user zooms or changes the font offset. Don't set `font-size` per widget.

`utils.styling._sec(text)` makes a section label.

## Rules

1. **Yellow means 7.** Only a stat of 7+ (and an exceptional breeder's name and sum)
   gets the yellow highlight. Nothing else uses it.
2. **Colour means state.** Good, warn and bad are used only for real states. Other
   stats are coloured text on the normal ground, never filled cells.
3. **One accent.** Blue means "you can act on this" or "this is selected". Do
   not use it for decoration or headings.
4. **No emoji or Unicode glyphs as icons** (⚠ ★ 📌 ⟳ ❤ ●). Use a word, or a proper
   icon if one is needed.
5. **No side-stripe borders, gradients, glows or drop shadows.** Separate areas with
   space and `N5` hairlines.
6. **Don't put grey text on a coloured ground.** On a state ground, use that state's
   text colour.
7. **Per-widget `setStyleSheet` is for genuinely dynamic values only:** a colour
   swatch, a heatmap cell, a value computed at runtime. Everything else uses a role.
   Even then, take the colours from `theme`.
8. **Buttons in a row match:** same height, same role family, one `primary` at most.
