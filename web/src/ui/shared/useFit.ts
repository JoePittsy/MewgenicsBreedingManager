import { type RefObject, useLayoutEffect, useState } from 'react';

/** How many things of a given width, including the gap between them, fit on one line of an element. */
export function useFit(element: RefObject<HTMLElement | null>, width: number): number {
  const [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const { current } = element;
    if (!current) return;
    const measure = () => setFit(Math.max(Math.floor(current.clientWidth / width), 1));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(current);
    return () => observer.disconnect();
  }, [element, width]);
  return fit;
}
