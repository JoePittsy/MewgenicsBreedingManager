# Design

How the website looks and why. People keep it open beside the game, so it should feel like part of the game and still be
quick to read with hundreds of cats.

**Direction:** cut out of the game. Thick black outlines, uneven corners and paper scraps, taken from the game's own stat
icons. Everything is black ink on white and grey paper, with rays of light behind it, as on the game's level-up screen. The
cats themselves are the decoration.

Everything is defined once: colours, sizes and lines in `web/src/ui/theme.css`, state colours in `web/src/ui/tones.css` and
the fonts in `web/src/ui/fonts.css`. Components use those names and never a colour of their own.

## Layout

- **Four areas:** Today, Cats, Breeding and House, always in the top bar. Each has a few tabs. Anything new goes into one of them.
- **One place for details:** clicking a cat anywhere opens it in the panel on the right. Two cats open as a pair. A page
  never has a second panel beside it, so `SplitPage` gives up its own while details are open.
- **Start with the answer.** A page opens on what the player should do or know, such as "A better house in 42 moves".
  Settings come after it, or behind a button.
- **One way to load a save at a time.** `LoadSave` is the only place for them, on the first page and in the menu at the top. The mod
  comes first and the player's last choice is remembered. A new way goes in there, never beside it.
- **Advice agrees.** What one page tells the player to do must fit what the others say. The room plan leaves out the cats to donate
  or send away (`useLeaving`), keeps the next pair together, and cats that the perfect cat needs are never given away.
- **Room for the list.** In a short or zoomed window the whole site scrolls, rather than a list shrinking to nothing (`.workspace`).
- **Faces before names.** Show a cat's face wherever it is named in a list, with `CatCell`, `CatLinks` or `CatFace`.

## On a phone

Screens narrower than 700px have a layout of their own. Style sheets use `@media (width < 700px)`, and components
`useIsPhone` from `state/screen.ts`. `useIsTouch` is for devices without a mouse, whatever their size.

- The four areas are along the bottom, where a thumb can reach them. The bar at the top only says how old the save is.
- Lists run from edge to edge. Each row is a few lines high and shows every stat. A column says where it goes with
  `phonePlace`, and those without a place are left out, unless the list is sorted by them.
- What is at the side of a page goes below it. If it is what the player came for, such as the moves, put it first (`useIsNarrow`).
- Details, scoring setup and trait choices cover the page. Going back closes the details.
- Menus and dialogs are sheets that come up from the bottom, with a button to close them.
- Keep one line of controls above a list where possible, and put the rest in a menu.
- Buttons are at least 38px high, and text in boxes is 16px, as iPhones zoom in on anything smaller.
- Nothing may be wider than the screen, apart from rows that are meant to be swiped.

## Colour

| Name | Use |
|---|---|
| `--n0` | Top bar |
| `--n1`, `--ray` | Page, together as `--pinwheel` |
| `--n2` | Tables, cards and panels |
| `--n3` | Hover, open menus |
| `--n4`, `--n5` | Buttons under the mouse, thin lines inside a card |
| `--paper` | Buttons, scraps of paper |
| `--ink`, `--line` | The black outline around cards, buttons, boxes and pictures |
| `--picture-ground` | Behind cats, so that black outlines and pale coats both show |
| `--t0` to `--t3` | Text, from headings to the least important. All of them can be read on `--n0` to `--n2` |
| `--accent` | The current page, the main button and what is selected. Too pale for text, so use `--accent-text` |
| `--good`, `--warn`, `--bad` | State |
| `--seven` | A stat of 7 |

1. **Yellow means 7.** Nothing else is yellow, so the best cats stand out in any list.
2. **Colour means state.** Set it with `data-tone`: `seven`, `good`, `warn`, `bad`, `quiet` or `muted`. Middling values have no tone.
3. **Pink means "here" or "do this".** One main button to a group at most.
4. **Never colour alone.** Say it in words or numbers as well.
5. **The keyboard's place is an ink ring,** as pink is too pale to see on paper. Nothing may cut it off.
6. **Colour the number, not its cell.** How much it matters is a bar below it (`bar` in `table/column.ts`).

## Type

- **Londrina Solid** (`--display`) for headings, tabs and the odd big number. Never for sentences or tables.
- **Atkinson Hyperlegible Next** for everything else. It is made to be easy to tell apart at small sizes.
- Nothing is smaller than 13px. Numbers in tables line up.
- Sentence case everywhere.

Both fonts come with the site, so it needs no other servers and works offline.

## Shapes

- Outlines are 2px and `--ink`. Lines inside a card are thinner and `--n4`.
- Corners are uneven, as if cut by hand: `--radius-cut` for buttons, `12px 9px 13px 10px` for cards and pictures.
- The current area and every 7 sit on a slightly crooked scrap of paper. Keep that for those two.
- No gradients or glows. Only what floats over the page has a shadow.
- Buttons and boxes to type in are 40px high, or 32px inside a panel. Both are taller on a phone.

## Words

- Short, plain and about cats: "Keep, four 7s", "Loves another", "Close family".
- Facts, not sentences: "0.3 good kittens a night now, 2.8 after". Never explain what the page already shows, repeat a number that
  is beside it, or tell players how to click.
- A hint has to say something the player can't see or guess, such as a rule of the game. Otherwise leave it out.
- Names have to make sense to someone who has never seen the site or the old app. What a setting does stands under its name, as a
  phone can't show what only appears on hover.
- A chance says what it takes for granted, such as "48% if alone". If something stands in the way tonight, say what: "Not tonight:
  Attic is too crowded".
- One word for one thing: the cats that scores compare with are "the group", and "defect risk" is that on every page.
- Stats are shown with the game's icons. Their names appear on hover, to screen readers and in exports.
- A row that leads somewhere is a button as a whole, with the taped paper arrow of the game's events at its end (`Task`,
  `PaperArrow`). Its title says what for, so it needs no "See who".
- The main tabs have the game's drawings beside their names, or above them on a phone (`AreaIcon`).
- No emoji, and no symbols as icons. An arrow under a table's heading shows which way it is sorted.
- Settings start closed, beside what they change, so that a page opens on its answer. In a long list of choices, those that are
  left as they are stay quiet (`isQuiet`).
- A cat's abilities and passives are pictures with their names (`Abilities`). What each does is in a card beside the mouse, or below
  it after a tap (`WithTip`). Without a picture, or without a connection, the name stands alone.
- The parts of that card never look alike (`AbilityTip`): what an ability adds is big and green, or red for a loss, and what it does
  is plain text.
- Buttons that need the game are grey while it doesn't answer, with "Game not connected" beside them. They aren't there at all for a
  save that doesn't come from a paired PC.
- When there is nothing to show, say why and what to do next.
