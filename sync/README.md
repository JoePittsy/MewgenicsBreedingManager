# Live sync

Sends each new save from the game to the website, on any device, as soon as the game writes it.

| Part | What it is |
|---|---|
| `mod/` | A DLL that a Mewgenics mod loader runs inside the game. It only ever reads the save. |
| `relay/` | A Cloudflare Worker that passes messages between the two. It can't read them. |
| `../web/src/live/` | The website's side. |
| `relay-address.txt` | Where the relay runs. The mod and the website are both built with it. The website hides pairing while it is empty. |
| `test-vectors.json` | Messages that the mod and the website must both be able to open. |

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
- Messages from a device go to the PC. Nothing uses this yet. It is there for moving cats.
- The relay tells devices `online` or `offline` as the PC comes and goes.
- The text `forget` from the PC deletes the room and disconnects its devices.
- The text `ping` is answered with `pong`, which keeps a quiet connection open.

## Sealed messages

One byte for the kind, 12 random bytes, then the AES-256-GCM result. The kind is also the additional data, so it can't be
changed. A kind only ever travels one way.

| Kind | Direction | Contents |
|---|---|---|
| 0 | PC to device | The room (16 bytes) and its key (32 bytes) |
| 1 | Device to PC | Nothing |
| 2 | PC to device | A save: when it was saved (8 bytes, milliseconds), the length of its file name (2 bytes), the name, and the file, gzipped. Numbers are little-endian |

## Close codes

| Code | Meaning |
|---|---|
| 4404 | No PC is waiting with this PIN |
| 4408 | The PIN ran out |
| 4409 | The PIN is in use, or the PC connected again elsewhere |
| 4410 | The PC has unpaired its devices |
| 4413 | The save is too big |
| 4429 | Too many tries |
