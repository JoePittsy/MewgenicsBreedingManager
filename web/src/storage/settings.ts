import { DEFAULT_THRESHOLDS, type Thresholds } from '../core/cats/grading';
import type { RoomId } from '../core/model/rooms';
import { DEFAULT_GOALS, type Goals } from '../core/planning/goals';
import { DEFAULT_ROOM_SETUP, type RoomSetup } from '../core/planning/rooms/setup';
import { DEFAULT_PROFILE, type ScoringProfile } from '../core/scoring/setup';
import { readAll, writeEntry } from './database';
import { asList } from './json';
import { readGoals } from './readGoals';
import { readProfile } from './readProfile';
import { readRoomSetup } from './readRoomSetup';
import { DEFAULT_SCORE_VIEW, type ScoreView } from './scoreView';

export interface Tag {
  id: string;
  name: string;
  /** `#rrggbb`. */
  color: string;
}

/** How the player gets a save onto this device. */
export type LoadWay = 'mod' | 'folder' | 'steam' | 'file';

/** Choices that apply to every playthrough. */
export interface Settings {
  tags: readonly Tag[];
  /** Columns to show in the main list, besides the name and the stats. */
  columns: readonly string[];
  /** Show stats as they are now instead of at birth. */
  showTotalStats: boolean;
  /** Leave the cats' faces out of the main list, to fit more on screen. */
  smallRows: boolean;
  /** Room to work out kittens for, or null for the one with the most stimulation. */
  breedingRoom: RoomId | null;
  /** Limits for exceptional cats and donation candidates. */
  thresholds: Thresholds;
  /** Always at least one. */
  profiles: readonly ScoringProfile[];
  /** The profile in use. */
  profileId: string;
  scoreView: ScoreView;
  /** What the player breeds for. The planners share these. */
  goals: Goals;
  /** What the Room optimizer uses each room for. */
  roomSetup: RoomSetup;
  /** Playthroughs whose desktop app notes were already offered. */
  desktopNotesSeen: readonly string[];
  /** The way that was chosen last, or null for the best one. */
  loadWay: LoadWay | null;
}

export const DEFAULT_SETTINGS: Settings = {
  tags: [],
  columns: ['room', 'abilities'],
  showTotalStats: false,
  smallRows: false,
  breedingRoom: null,
  thresholds: DEFAULT_THRESHOLDS,
  profiles: [DEFAULT_PROFILE],
  profileId: DEFAULT_PROFILE.id,
  scoreView: DEFAULT_SCORE_VIEW,
  goals: DEFAULT_GOALS,
  roomSetup: DEFAULT_ROOM_SETUP,
  desktopNotesSeen: [],
  loadWay: null,
};

export async function loadSettings(): Promise<Settings> {
  const stored: Partial<Settings> = await readAll('settings');
  const profiles = asList(stored.profiles).map(readProfile);
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    // These have many parts, and some may have been added since they were stored.
    thresholds: { ...DEFAULT_THRESHOLDS, ...stored.thresholds },
    scoreView: { ...DEFAULT_SCORE_VIEW, ...stored.scoreView },
    goals: readGoals(stored.goals),
    roomSetup: readRoomSetup(stored.roomSetup),
    profiles: profiles.length > 0 ? profiles : DEFAULT_SETTINGS.profiles,
  };
}

export function storeSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
  return writeEntry('settings', key, value);
}
