import type { GpakEntry } from './gpak';

const TEXT_ENDINGS = ['.gon', '.csv', '.txt', '.json'];
/** The game's largest text file, with every language in it, is about 13 MB. */
const LARGEST_TEXT = 32 * 1024 * 1024;

/** True for the text files that describe classes, abilities, mutations and so on, but not art or sound. */
export function isGameText({ name, size }: GpakEntry): boolean {
  const path = name.toLowerCase();
  return path.startsWith('data/') && size <= LARGEST_TEXT && TEXT_ENDINGS.some((ending) => path.endsWith(ending));
}
