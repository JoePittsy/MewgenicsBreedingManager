import type { Cat } from '../../core/model/cat';
import type { ClassInfo } from '../../core/model/gameData';
import type { CatNote } from '../../storage/notes';
import type { Tag } from '../../storage/settings';

/** Everything a table cell may need to know. */
export interface RowContext {
  today: number;
  tags: ReadonlyMap<string, Tag>;
  catsByKey: ReadonlyMap<number, Cat>;
  /** Classes the player can use. Empty without the game's data. */
  classes: readonly ClassInfo[];
  showTotalStats: boolean;
}

export interface Row {
  cat: Cat;
  note: CatNote;
}

export function nameOf(key: number | null, { catsByKey }: RowContext): string {
  return (key !== null && catsByKey.get(key)?.name) || '';
}

export function shownStats(cat: Cat, { showTotalStats }: RowContext): readonly number[] {
  return showTotalStats ? cat.totalStats : cat.baseStats;
}
