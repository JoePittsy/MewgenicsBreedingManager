import { selectCats, useViewStore } from './viewStore';

/** Handles a click on a cat. `listed` holds the keys of the cats on show, in order. */
export function clickCat(key: number, listed: readonly number[], keys: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }): void {
  const { selected, lastClicked } = useViewStore.getState();
  if (keys.shiftKey && lastClicked !== null) {
    const [from, to] = [listed.indexOf(lastClicked), listed.indexOf(key)].sort((a, b) => a - b) as [number, number];
    useViewStore.setState({ selected: new Set(listed.slice(Math.max(from, 0), to + 1)) });
  } else if (keys.ctrlKey || keys.metaKey) {
    const next = new Set(selected);
    if (!next.delete(key)) next.add(key);
    useViewStore.setState({ selected: next, lastClicked: key });
  } else {
    selectCats([key]);
  }
}
