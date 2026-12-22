import { type RefObject, useEffectEvent, useLayoutEffect } from 'react';
import type { Cat } from '../../core/model/cat';
import { useViewStore } from '../../state/viewStore';
import { HEADER_HEIGHT } from './sizes';

function scrollToRow(scroller: HTMLElement, index: number, rowHeight: number): void {
  const top = index * rowHeight;
  const bottom = top + rowHeight + HEADER_HEIGHT;
  if (top < scroller.scrollTop) scroller.scrollTop = top;
  else if (bottom > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = bottom - scroller.clientHeight;
}

/**
 * Scrolls to the cat that was selected last, whether it was reached with the arrow keys, chosen on another page, or
 * covered up as its details opened. Leaves the list alone when only the order or the cats in it change.
 */
export function useKeepInView(scroller: RefObject<HTMLElement | null>, items: readonly { cat: Cat }[], rowHeight: number) {
  const lastClicked = useViewStore((state) => state.lastClicked);
  const show = useEffectEvent((key: number | null) => {
    const index = items.findIndex(({ cat }) => cat.key === key);
    if (scroller.current && index >= 0) scrollToRow(scroller.current, index, rowHeight);
  });
  useLayoutEffect(() => show(lastClicked), [lastClicked]);
}
