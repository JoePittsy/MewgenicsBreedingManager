import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unzipSync } from 'fflate';

const ARCHIVE = new URL('../../../tools/saves/saves.zip', import.meta.url);
const EXPECTED = new URL('./expected/', import.meta.url);

const archive = unzipSync(readFileSync(ARCHIVE), { filter: (file) => file.name.endsWith('.sav') });

export const SAMPLE_NAMES = readdirSync(EXPECTED).map((file) => file.replace('.json.gz', ''));

export function readSample(name: string): Uint8Array {
  const bytes = archive[name];
  if (!bytes) throw new Error(`No sample save called ${name}`);
  return bytes;
}

/** What the desktop app reads from the same save. See `generate.py`. */
export function readExpected(name: string): ExpectedSave {
  return JSON.parse(gunzipSync(readFileSync(new URL(`${name}.json.gz`, EXPECTED))).toString('utf8')) as ExpectedSave;
}

export interface ExpectedSave {
  cats: (Record<string, unknown> & { inbreeding: number; lovers: number[]; haters: number[] })[];
  unreadable: number[];
  furniture: { key: number; name: string; room: string }[];
  unlockedRooms: string[];
  /** Stats of each room, by the names used in the game's files. */
  rooms: Record<string, Record<string, number>>;
  /** By cat: the room the desktop app's optimizer would put it in. */
  layout: Record<number, string>;
  /** By cat: each possible partner's key, score, risk in percent, and shared ancestors in all and recently. */
  pairs: Record<number, [number, number, number, number, number][]>;
  /** Key, action and reason. */
  recommendations: [number, string, string][];
  /** By cat. Uses the setup in `scoringSetup.ts`. */
  scores: {
    /** Points in each of `DESKTOP_COLUMNS`, then the total, then which rules match. */
    detailed: Record<number, [...number[], boolean[]]>;
    simple: Record<number, number>;
  };
}
