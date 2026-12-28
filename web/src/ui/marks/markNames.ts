import type { Mark } from '../../storage/notes';

export const MARK_NAMES: Record<Mark, string> = { mustBreed: 'Must breed', blocked: "Don't breed", pinned: 'Pinned' };

/** Keys that switch a mark on and off in the list. */
export const MARK_KEYS: Record<string, Mark> = { m: 'mustBreed', b: 'blocked', p: 'pinned' };
