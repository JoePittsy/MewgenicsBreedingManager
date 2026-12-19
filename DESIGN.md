# Design

Mewgenics Breeding Manager is a dense working tool: people keep it open beside the
game, scan tables of 100–4,000 cats and make breeding calls. The design gets out of
the way of the numbers.

**Direction: a breeder's studbook read at night.** Warm ink-dark paper, bone text,
one terracotta accent for things you can act on, and gold reserved for the thing
breeders actually hunt for: a stat of 7.

All tokens and the app-wide stylesheet live in `src/mewgenics/theme.py`. Nothing else
should define colours, fonts or stylesheets for ordinary widgets.

## Tokens

| Token | Hex | Use |
|---|---|---|
| `N0` | `#100e0b` | Shell: sidebar, menu bar, status bar |
| `N1` | `#16140f` | App ground |
| `N2` | `#1c1914` | Content surface: tables, panels |
| `N3` | `#24201a` | Raised: headers, inputs, buttons |
| `N4` | `#2c2821` | Hover, alternate rows |
| `N5` | `#38332a` | Borders, dividers |
| `N6` | `#4b4539` | Strong borders, disabled fills, incompatible-row text |
| `T0` | `#efe8d9` | Primary text |
| `T1` | `#cfc6b4` | Body text in dense tables |
| `T2` | `#a0968a` | Secondary text |
| `T3` | `#756d61` | Muted / disabled text |
| `ACCENT` | `#d9784b` | Primary actions, selection, current navigation item |
| `ACCENT_SOFT` | `#3d2519` | Selected row, checked toggle ground |
| `GOOD` / `GOOD_SOFT` | `#93b86f` / `#243020` | Safe, ready, improves |
| `WARN` / `WARN_SOFT` | `#dcab48` / `#3a2f17` | Risky, needs attention |
| `BAD` / `BAD_SOFT` | `#d9695d` / `#3b1f1b` | Unsafe, destructive, worse |
| `INFO` / `INFO_SOFT` | `#82a9c8` / `#1d2a35` | Neutral information (on adventure) |
| `SEAL` / `SEAL_SOFT` | `#ecc35c` / `#3a2f14` | The 7 seal, exceptional breeders |

Stat values use `theme.stat_text_color(v)` (a quiet red → sage ramp for 1–6) and
`theme.stat_background(v)`, which is `None` below 7.

## Type

One family: **IBM Plex Sans** (bundled, OFL), with tabular figures for numbers.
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

1. **The 7 seal is the one signature move.** Only a stat of 7+ (and an exceptional
   breeder's name and sum) gets gold. Nothing else uses gold.
2. **Colour means state.** Good, warn and bad are used only for real states. Other
   stats are coloured text on the normal ground, never filled cells.
3. **One accent.** Terracotta means "you can act on this" or "this is selected". Do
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
