import type { Goals } from '../core/planning/goals';
import type { RoomSetup } from '../core/planning/rooms/setup';
import type { ScoringProfile } from '../core/scoring/setup';
import { readAll } from './database';
import { asList, asObject } from './json';
import { MARKS, type Mark, type Notes } from './notes';
import { readGoals } from './readGoals';
import { readProfile } from './readProfile';
import { readRoomSetup } from './readRoomSetup';
import type { Tag } from './settings';

const APP = 'mewgenics-breeding-manager';
const DEFAULT_COLOR = '#777777';

export interface Backup {
  /** Notes for each playthrough, by campaign id. */
  notes: Record<string, Notes>;
  tags: readonly Tag[];
  profiles: readonly ScoringProfile[];
  /** Backups from before there were planners have no goals or room setup. */
  goals?: Goals;
  roomSetup?: RoomSetup;
}

export async function writeBackup(settings: Omit<Backup, 'notes'>): Promise<string> {
  return JSON.stringify({ app: APP, version: 1, notes: await readAll<Notes>('notes'), ...settings }, null, 1);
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
    return {
      notes: Object.fromEntries(notes),
      tags: asList(file.tags).flatMap(readTag),
      profiles: asList(file.profiles).map(readProfile),
      ...(file.goals !== undefined && { goals: readGoals(file.goals) }),
      ...(file.roomSetup !== undefined && { roomSetup: readRoomSetup(file.roomSetup) }),
    };
  }
  if (Array.isArray(file.tag_definitions)) return { notes: {}, tags: file.tag_definitions.flatMap(readTag), profiles: [] };
  throw new Error('That file is not a backup or a desktop settings file');
}
