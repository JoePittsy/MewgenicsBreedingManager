import { readAll } from './database';
import { MARKS, type Mark, type Notes } from './notes';
import type { Tag } from './settings';

const APP = 'mewgenics-breeding-manager';
const DEFAULT_COLOR = '#777777';

export interface Backup {
  /** Notes for each playthrough, by campaign id. */
  notes: Record<string, Notes>;
  tags: readonly Tag[];
}

export async function writeBackup(tags: readonly Tag[]): Promise<string> {
  return JSON.stringify({ app: APP, version: 1, notes: await readAll<Notes>('notes'), tags }, null, 1);
}

type Json = Record<string, unknown>;

function asObject(value: unknown): Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {};
}

function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function readTag(value: unknown): Tag[] {
  const { id, name, color } = asObject(value);
  if (typeof id !== 'string' || id === '') return [];
  const isColor = typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color);
  return [{ id, name: typeof name === 'string' && name ? name : id, color: isColor ? color : DEFAULT_COLOR }];
}

function readNotes(value: unknown): Notes {
  return Object.fromEntries(
    Object.entries(asObject(value)).map(([catId, note]) => {
      const { marks, tags } = asObject(note);
      const known = asList(marks).filter((mark): mark is Mark => MARKS.includes(mark as Mark));
      return [catId, { marks: known, tags: asList(tags).map(String) }];
    }),
  );
}

/** Reads a backup, or the tags in the desktop app's `settings.json`. Throws if it is neither. */
export function readBackup(text: string): Backup {
  const file = asObject(JSON.parse(text));
  if (file.app === APP) {
    const notes = Object.entries(asObject(file.notes)).map(([campaign, value]) => [campaign, readNotes(value)] as const);
    return { notes: Object.fromEntries(notes), tags: asList(file.tags).flatMap(readTag) };
  }
  if (Array.isArray(file.tag_definitions)) return { notes: {}, tags: file.tag_definitions.flatMap(readTag) };
  throw new Error('That file is not a backup or a desktop settings file');
}
