import { selectCats, useViewStore } from './viewStore';

interface HeldKeys {
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}

/**
 * Selects a cat that was clicked. Ctrl adds or removes one cat, and Shift selects every cat from the last click
 * to this one. `listed` holds the keys of the cats on show, in order.
 */
export function clickCat(key: number, listed: readonly number[], held: HeldKeys): void {
  const { selected, lastClicked } = useViewStore.getState();
  const start = lastClicked === null ? -1 : listed.indexOf(lastClicked);
  if (held.shiftKey && start >= 0) {
    const end = listed.indexOf(key);
    useViewStore.setState({ selected: new Set(listed.slice(Math.min(start, end), Math.max(start, end) + 1)) });
  } else if (held.ctrlKey || held.metaKey) {
    const next = new Set(selected);
    if (!next.delete(key)) next.add(key);
    useViewStore.setState({ selected: next, lastClicked: key });
  } else {
    selectCats([key]);
  }
}
