import { type ChildProcess, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { followPc } from '../../../web/src/live/pairing/followPc';
import { pairWithPc, type Room } from '../../../web/src/live/pairing/pairWithPc';
import { startRelay } from './worker';

// Runs the DLL on Windows, inside `fake_game`, and follows it with the website's own code.
const BUILT = resolve('../mod/target/release');
const PLAYER = 'Glaiel Games/Mewgenics/123/saves';
const within = { timeout: 10_000, interval: 50 };

const home = mkdtempSync(join(tmpdir(), 'mewgenics-sync-'));
const saveFile = join(home, PLAYER, 'steamcampaign01.sav');
const pairedFile = join(home, 'Mewgenics Live Sync/paired-devices.txt');
let relay: Awaited<ReturnType<typeof startRelay>>;
let game: ChildProcess;
let screen = '';

const tell = (command: string) => game.stdin?.write(`${command}\n`);

/** The smallest file that looks like a finished save, with `mark` as its last byte. */
function writeSave(mark: number): Uint8Array {
  const bytes = new Uint8Array(1024);
  const view = new DataView(bytes.buffer);
  bytes.set(Buffer.from('SQLite format 3\0'));
  view.setUint16(16, 512);
  view.setUint32(28, 2);
  bytes[1023] = mark;
  writeFileSync(saveFile, bytes);
  return bytes;
}

async function startGame(): Promise<void> {
  const env = { ...process.env, APPDATA: home, LOCALAPPDATA: home, MEWGENICS_SYNC_RELAY: relay.address };
  game = spawn(join(BUILT, 'examples/fake_game.exe'), [join(BUILT, 'mewgenics_sync.dll')], { env });
  game.stderr?.on('data', (text: Buffer) => console.log(`The game: ${text}`));
  game.stdout?.on('data', (text: Buffer) => (screen = text.toString().trim().split(/\r?\n/).at(-1) ?? ''));
  await vi.waitFor(() => expect(screen).toBe('closed'), within);
}

function follow(room: Room) {
  const seen = { saves: [] as Uint8Array[], isPlaying: false, isUnpaired: false };
  const watcher = {
    onSave: ({ bytes }: { bytes: Uint8Array }) => void seen.saves.push(bytes),
    onPresence: (isPlaying: boolean) => void (seen.isPlaying = isPlaying),
    onUnpaired: () => void (seen.isUnpaired = true),
  };
  void followPc(relay.address, room, watcher, new AbortController().signal);
  return seen;
}

beforeAll(async () => {
  mkdirSync(join(home, PLAYER), { recursive: true });
  relay = await startRelay();
  await startGame();
}, 30_000);

afterAll(async () => {
  tell('quit');
  console.log(`The mod's window: ${screen}\nThe mod's log:\n${readFileSync(join(home, 'Mewgenics Live Sync/log.txt'), 'utf8')}`);
  await relay.stop();
  rmSync(home, { recursive: true, force: true, maxRetries: 5 });
});

it('pairs, sends every save, survives a restart, and unpairs', { timeout: 60_000 }, async () => {
  const first = writeSave(1);
  tell('key');
  await vi.waitFor(() => expect(screen).toMatch(/^\d{3} \d{3} \|/), within);
  const room = await pairWithPc(relay.address, screen.slice(0, 7));
  await vi.waitFor(() => expect(screen).toMatch(/^Paired/), within);

  const seen = follow(room);
  await vi.waitFor(() => expect(seen.saves.at(-1)).toEqual(first), within);
  const second = writeSave(2);
  await vi.waitFor(() => expect(seen.saves.at(-1)).toEqual(second), within);
  expect(new Uint8Array(readFileSync(saveFile))).toEqual(second);

  tell('quit');
  await vi.waitFor(() => expect(seen.isPlaying).toBe(false), within);
  await startGame();
  await vi.waitFor(() => expect(seen.isPlaying).toBe(true), within);

  tell('unpair');
  tell('yes');
  await vi.waitFor(() => expect(seen.isUnpaired).toBe(true), within);
  const wasAway = follow(room);
  await vi.waitFor(() => expect(wasAway.isUnpaired).toBe(true), within);
  expect(existsSync(pairedFile)).toBe(false);
});
