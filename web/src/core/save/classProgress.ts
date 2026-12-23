import { CLASSES } from '../gameData/classes';

const NO_CLASS = 'Colorless';
const LATIN = new TextDecoder('latin1');

/** Text as it is in a save: its length in 8 bytes, then the text itself. */
const stored = (text: string) => `${String.fromCharCode(text.length)}${'\0'.repeat(7)}${text}`;

/**
 * Finds the classes that the player has finished each of these areas with.
 *
 * The save has a table with a row for each area and class, once they have been finished together. It comes after several
 * lists of unknown length, so its rows are searched for.
 */
export function readClassesFinished(block: Uint8Array | undefined, areas: readonly string[]): Record<string, string[]> {
  const text = LATIN.decode(block);
  const finished = (area: string) => CLASSES.filter(({ id }) => text.includes(stored(area) + stored(id)));
  return Object.fromEntries(areas.map((area) => [area, finished(area).map(({ id }) => (id === NO_CLASS ? '' : id))]));
}
