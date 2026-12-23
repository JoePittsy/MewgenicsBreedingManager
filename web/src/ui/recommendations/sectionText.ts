import type { Action } from '../../core/recommendations/recommend';

interface SectionText {
  title: string;
  /** Shown when no cat has this action. */
  empty: string;
}

export const SECTION_TEXT: Record<Action, SectionText> = {
  keep: { title: 'Keep', empty: 'Nobody to keep' },
  adventure: { title: 'Adventure', empty: 'Nobody can go right now' },
  donate: { title: 'Donate', empty: 'Nobody to donate' },
  none: { title: 'No action', empty: 'Nobody left over' },
};
