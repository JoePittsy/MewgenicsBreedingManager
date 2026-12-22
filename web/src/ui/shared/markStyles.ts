import type { Mark } from '../../storage/notes';
import type { IconName } from './iconPaths';

interface MarkStyle {
  name: string;
  icon: IconName;
  /** Key that switches the mark on and off for the selected cat. */
  shortcut: string;
}

export const MARK_STYLES: Record<Mark, MarkStyle> = {
  pinned: { name: 'Pinned', icon: 'pin', shortcut: 'p' },
  mustBreed: { name: 'Must breed', icon: 'star', shortcut: 'm' },
  blocked: { name: 'Do not breed', icon: 'ban', shortcut: 'b' },
};
