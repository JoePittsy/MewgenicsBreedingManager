# Design

How the website looks and why. People keep it open beside the game, so it should feel like part of the game and still be
quick to read with hundreds of cats.

**Direction:** cut out of the game. Thick black outlines, uneven corners and paper scraps, taken from the game's own stat
icons, on a dark plum ground. The cats themselves are the decoration.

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
- **Faces before names.** Show a cat's face wherever it is named in a list, with `CatCell`, `CatLinks` or `CatFace`.

## On a phone

Screens narrower than 700px have a layout of their own. Style sheets use `@media (width < 700px)`, and components
`useIsPhone` from `state/screen.ts`. `useIsTouch` is for devices without a mouse, whatever their size.

- The four areas are along the bottom, where a thumb can reach them. The bar at the top only says how old the save is.
- Lists run from edge to edge. Each row is a few lines high and shows every stat. A column says where it goes with
  `phonePlace`, and those without a place are left out, unless the list is sorted by them.
- Details, scoring setup and trait choices cover the page. Going back closes the details.
- Menus and dialogs are sheets that come up from the bottom, with a button to close them.
- Keep one line of controls above a list where possible, and put the rest in a menu.
- Buttons are at least 38px high, and text in boxes is 16px, as iPhones zoom in on anything smaller.
- Nothing may be wider than the screen, apart from rows that are meant to be swiped.

## Colour

| Name | Use |
|---|---|
| `--n0` | Top bar |
| `--n1` | Page |
| `--n2` | Tables, cards and panels |
| `--n3` | Hover, open menus |
| `--n4`, `--n5` | Buttons, thin lines inside a card |
| `--ink`, `--line` | The black outline around cards, buttons, boxes and pictures |
| `--picture-ground` | Behind cats, so that black outlines and pale coats both show |
| `--paper`, `--uncommon` to `--cursed` | Behind items, and the shapes for how rare they are |
| `--metal` | The frame around pieces of a complete set |
| `--t0` to `--t3` | Text, from headings to the least important |
| `--accent` | The current page, the main button and what is selected |
| `--good`, `--warn`, `--bad` | State |
| `--seven` | A stat of 7 |
| `--minus` | The marks against a choice. Redder than `--bad`, to stand apart from yellow |

1. **Yellow means 7.** Nothing else is yellow, so the best cats stand out in any list. The exceptions are the `~` for a point
   that goes both ways and the pale triangle behind rare items, below.
2. **Colour means state.** Set it with `data-tone`: `seven`, `good`, `warn`, `bad`, `quiet` or `muted`. Middling values have no tone.
3. **Pink means "here" or "do this".** One main button to a group at most.
4. **Never colour alone.** Say it in words or numbers as well.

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

- Short, plain and about cats: "Keep, four 7s", "Taken", "Close family".
- Facts, not sentences: "0.3 good kittens a night now, 2.8 after". Never explain what the page already shows, repeat a number that
  is beside it, or tell players how to click.
- A hint has to say something the player can't see or guess, such as a rule of the game. Otherwise leave it out.
- One word for one thing: the cats that scores compare with are "the group", and a cat that loves another is "taken".
- Stats are shown with the game's icons. Their names appear on hover, to screen readers and in exports.
- No emoji, and no symbols as icons.
- More about an item shows beside the mouse, or below it after a tap (`WithTip`).
- How rare an item is shows as the shape behind it (`RarityShape`), as in the game: grey circle for uncommon, yellow triangle for rare,
  red diamond for very rare, green square for quests, blue square for side quests and purple splat for cursed. Screen readers get
  the word.
- What a cat wears and what is in the backpack are rows of pictures (`ItemIcons`), and what each does is only in there. An item
  without a picture, or without a connection, shows its name instead.
- The parts of an item's text never look alike (`ItemFacts`): what it adds is big and green, or red for a loss, what it does is plain
  text, and words for the item itself, such as Fragile, are small tags.
- Pieces of a set that gives its bonus have a metal frame, as in the game (`SetFrame`). A set that is not there yet is listed without
  colour, with how many pieces it still needs.
- Reasons for and against a choice are a list, not sentences. Each has big marks in front (`Marks`): green `+` for, red `-`
  against, yellow `~` both ways. One to three of them say how much it matters. The text is a few words and the cats' names.
- When there is nothing to show, say why and what to do next.
