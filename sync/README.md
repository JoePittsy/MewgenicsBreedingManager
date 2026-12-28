# Live sync

Sends each new save from the game to the website, on any device, as soon as the game writes it. The website can also move cats
in the running game, and open a cat's stats there.

| Part | What it is |
|---|---|
| `mod/` | A DLL that a Mewgenics mod loader runs inside the game. It only ever reads the save, and only moves or shows cats when a paired device asks. |
| `relay/` | A Cloudflare Worker that passes messages between the two. It can't read them. |
| `../web/src/live/` | The website's side. |
| `relay-address.txt` | Where the relay runs. The mod and the website are both built with it. The website hides pairing while it is empty. |
| `test-vectors.json` | Messages that the mod and the website must both be able to open. |

## Installing the mod

1. Install a mod loader that runs DLLs: [Mewjector](https://www.nexusmods.com/mewgenics/mods/218) or the
   [Mewgenics Mod Framework](https://www.nexusmods.com/mewgenics/mods/183). They can't be used together.
2. Put `mewgenics_manager.dll` itself in the `Mods` folder beside `Mewgenics.exe`, not in a folder of its own. A mod manager that
   tells the loader where DLLs are, such as [Mewtator](https://www.nexusmods.com/mewgenics/mods/1), needs the whole folder
   instead.
3. Start the game and press F9.

The other files, from `mod/package/`, are for mod managers and for the game itself: from version 1.2, it only loads mods whose
`modinfo.gon` names its version.

The mod keeps its pairing and a log of the current session in `%LOCALAPPDATA%\Mewgenics Manager`.

## Putting the relay online

It fits in Cloudflare's free plan. With Node.js 22.19 or later:

```bash
cd sync/relay && npm ci
npm run deploy
```

The first time, this signs in to Cloudflare in the browser and asks for a `workers.dev` name. It ends by printing the relay's
address. Put that in `sync/relay-address.txt` with `wss://` instead of `https://` and no slash at the end, then push. The
website and the mod both take the address from there when they are built.

## Working on it

```bash
cd sync/relay && npm ci
npm run check   # Types and tests, against a relay on this computer
npm run dev     # A relay to try things with

cd sync/mod
cargo test
cargo build --release   # On Windows. Elsewhere, add --target x86_64-pc-windows-gnu
```

`MEWGENICS_SYNC_RELAY=ws://127.0.0.1:8787` makes the mod use a relay on this computer, and `VITE_RELAY` does the same when
building the website. On Windows, `npm run test:mod` in `relay/` pairs with the built DLL inside `fake_game`.
`.github/workflows/sync.yml` runs all of this, and has the DLL to download. After changing how messages are locked, run
`node sync/make-vectors.mjs`.

## Releasing the mod

1. Put the new version in `mod/Cargo.toml` and `mod/package/description.json`, and bring `mod/release-notes.md` up to date.
2. Push, then push a tag with that version, such as `mod-v0.4.0`.

`sync.yml` builds and tests the mod, then publishes it as the latest release, which the website and the README link to. Never use a
tag that starts with `v`, as that releases the old desktop app.

## Pairing

1. The mod picks a six-digit PIN and opens `/pair/<PIN>/pc`. It shows the PIN once the relay has accepted it.
2. The player types the PIN on the website, which opens `/pair/<PIN>/device` and sends a new public key.
3. The mod answers with its own public key, followed by its room and room key, sealed.
4. The website answers with an empty sealed message, so the mod knows that it worked.

A PIN works once, for five minutes, and the relay limits how fast one address can guess.

Both sides make the key for steps 3 and 4 from an ECDH exchange on P-256, with HKDF-SHA-256. The salt is the PIN. The info is
`mewgenics-sync pairing 1`, the website's public key and the mod's public key, one after another.

**What this protects:** the relay stores and forwards messages that it can't open. Pairing does trust the relay to pass on the
public keys unchanged, so use one that you run yourself.

## Rooms

Each PC has one room, `/room/<32 hex digits>/pc`, and each paired device connects to `/room/<same>/device`.

- The PC's saves go to every device. The relay keeps the newest one for 30 days, so a device can catch up when the PC is off.
- Messages from a device go to the PC, and the relay keeps none of them.
- The relay tells devices `online` or `offline` as the PC comes and goes. It can take a while to notice that a PC went to sleep, so
  devices also ask the game itself, as below.
- The text `forget` from the PC deletes its save. The relay tells the devices `unpaired`, and for 30 days any device that
  comes back later.
- The text `ping` is answered with `pong`, which keeps a quiet connection open.

## Sealed messages

One byte for the kind, 12 random bytes, then the AES-256-GCM result. The kind is also the additional data, so it can't be
changed. A kind only ever travels one way.

| Kind | Direction | Contents |
|---|---|---|
| 0 | PC to device | The room (16 bytes) and its key (32 bytes) |
| 1 | Device to PC | Nothing |
| 2 | PC to device | A save: when it was saved (8 bytes, milliseconds), the length of its file name (2 bytes), the name, and the file, gzipped. Numbers are little-endian |
| 3 | Device to PC | Orders, as text. First the request's id and when it was made in milliseconds, then on each line a cat's key and the room to put it in, or only its key to open its stats |
| 4 | PC to device | How that went, as text. First the request's id and a result, then on each line a cat's key, an outcome, and the room if there was one |

## Moving and showing cats

A request looks like this, with rooms as the save names them, and its answer like the text below it:

```
2f1c… 1798000000123
51 Attic
52 Floor1_Large
53
```

```
2f1c… done
51 moved Attic
52 gone Floor1_Large
53 shown
```

| Result | Meaning |
|---|---|
| `done` | Every cat had its turn: `moved`, `shown`, `gone` if the cat or the room isn't in the house, or `refused` by the game |
| `away` | The house wasn't open for 4 seconds, or the player held a cat or had a menu open. Cats that had their turn before that are listed |
| `late` | The request was made more than 10 minutes ago, so somebody could be sending an old one again |
| `unsupported` | The mod doesn't know this version of the game |

A request without cats that was made at `0` asks whether the game is there. The mod answers `late` and doesn't touch the game.

The mod carries out each request once. The answer goes to every device, because the game itself only saves the move later.

`mod/src/house.rs` does what the game does when a player drops a cat in a room or right-clicks one, and `mod/src/hook.rs` gets it a turn on the
game's own thread. The addresses in them are for game version 1.1.21239, and the mod leaves any other version alone. After a
game update, `../tools/house_watch/` helps to find the new ones. `cargo test` and `fake_game` use a stand-in for the house.

## Close codes

| Code | Meaning |
|---|---|
| 4404 | No PC is waiting with this PIN |
| 4408 | The PIN ran out |
| 4409 | The PIN is in use, or the PC connected again elsewhere |
| 4413 | The save is too big |
| 4429 | Too many tries |
