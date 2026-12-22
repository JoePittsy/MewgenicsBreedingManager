import { type RefObject, useLayoutEffect, useState } from 'react';

/** Rows drawn beyond each edge, so that quick scrolling does not show gaps. */
const SPARE_ROWS = 10;
/** The drawn range moves in steps this big, so most scrolling needs no redraw at all. */
const STEP = 5;

export interface VirtualRows {
  first: number;
  /** One past the last row to draw. */
  end: number;
}

/** Works out which rows of a long list are on screen, so that only those are drawn. */
export function useVirtualRows(scroller: RefObject<HTMLElement | null>, count: number, rowHeight: number): VirtualRows {
  const [top, setTop] = useState(0);
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const onScroll = () => setTop(Math.floor(element.scrollTop / rowHeight / STEP) * STEP);
    const observer = new ResizeObserver(() => setHeight(element.clientHeight));
    observer.observe(element);
    element.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener('scroll', onScroll);
    };
  }, [scroller, rowHeight]);

  const visible = Math.ceil(height / rowHeight);
  const first = Math.max(0, Math.min(top, count - visible) - SPARE_ROWS);
  return { first, end: Math.min(count, first + visible + SPARE_ROWS * 2 + STEP) };
}
