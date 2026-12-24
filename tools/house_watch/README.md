# House watch

Finds out which code of the game moves a cat to another room, for the **Move them** and **Select in game** buttons on the website. It is a tool for
working on the mod in `sync/mod`, not something for players.

It puts a breakpoint on every function of the game. Each goes off once and is then gone. After a while in the house, everything
that always runs has gone off, so what is left are the things that only happen when a cat is dragged. It changes nothing in
the game's data, calls none of its code and never touches the save.

## Using it

1. Copy your save folder somewhere safe.
2. Put `house_watch.dll` in the `Mods` folder beside `Mewgenics.exe`, and start the game.
3. Follow the text at the top left. **F8** goes to the next step.
4. Remove the DLL again.

It leaves `house-watch.zip` in `%LOCALAPPDATA%\Mewgenics Live Sync`. That file holds pieces of the game's code and of the
house, so **never put it in this repository** or anywhere else public.

## What is in the file

| File | One line for each | Contents |
|---|---|---|
| `about.txt` | | When the game was built, where it was in memory, how many functions first ran in each step |
| `hits.txt` | function that ran | Step, time, thread, function, caller, eight arguments, four decimals, and 64 bytes at each of the first four arguments |
| `classes.txt` | class | Where its table is, its name and its functions |
| `code.txt` | function | Where it is and its bytes: the functions that ran, their callers, and what those call |
| `texts.txt` | text | Where it is and what it says, for texts that this code mentions |
| `objects-N.bin` | | Every object of those classes after step N: address, table, length (8 bytes each), then its bytes, inverted |

Places in the game count from its start, in hexadecimal.

## Working on it

```bash
cargo build --release --lib --example fake_house   # On Windows, or with --target x86_64-pc-windows-gnu
cargo test                                         # Goes through the steps in a stand-in for the game
```

`HOUSE_WATCH_BUILT` tells the test where the built files are, if not in `target/release`.
