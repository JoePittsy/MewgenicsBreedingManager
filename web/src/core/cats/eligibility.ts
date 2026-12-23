import type { Cat } from '../model/cat';

/** Why the game won't let a cat go on an adventure, or null when it can go. */
export function whyNoAdventure({ status, isRetired, isKitten }: Cat): string | null {
  if (status !== 'house') return 'Not in the house';
  if (isRetired) return 'Retired';
  return isKitten ? 'Still a kitten' : null;
}

export const canAdventure = (cat: Cat) => whyNoAdventure(cat) === null;
