import {
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import styles from './Tip.module.css';

/** On the screen, in pixels. */
interface Point {
  x: number;
  y: number;
  /** Where to end instead of `y`, for a tip that only fits above. */
  above?: number;
}

/** Space between the tip and what it belongs to, and between it and the edge of the screen. */
const GAP = 14;
const EDGE = 8;

/** Puts a tip below and to the right of a point, or wherever else it fits. */
function place(tip: HTMLElement, { x, y, above = y }: Point): void {
  const { offsetWidth: width, offsetHeight: height } = tip;
  const left = Math.min(x + GAP, innerWidth - width - EDGE);
  const below = y + GAP;
  const top = below + height + EDGE > innerHeight ? above - GAP - height : below;
  tip.style.translate = `${Math.max(left, EDGE)}px ${Math.max(top, EDGE)}px`;
}

const isMouse = ({ nativeEvent }: { nativeEvent: Event }) =>
  nativeEvent instanceof globalThis.PointerEvent && nativeEvent.pointerType === 'mouse';

interface TipPanelProps {
  id: string;
  point: Point;
  onClose: () => void;
  children: ReactNode;
}

/** Closes with Escape, and by swiping or tapping somewhere else. */
function TipPanel({ id, point, onClose, children }: TipPanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const { current } = panel;
    if (!current) return;
    place(current, point);
    const observer = new ResizeObserver(() => place(current, point));
    observer.observe(current);
    return () => observer.disconnect();
  }, [point]);
  useEffect(() => {
    const closeForKey = ({ key }: KeyboardEvent) => key === 'Escape' && onClose();
    const closeForTap = ({ target }: Event) => {
      if (!(target instanceof Element && target.closest(`[aria-describedby="${id}"]`))) onClose();
    };
    document.addEventListener('keydown', closeForKey);
    document.addEventListener('pointerdown', closeForTap);
    document.addEventListener('touchmove', onClose);
    return () => {
      document.removeEventListener('keydown', closeForKey);
      document.removeEventListener('pointerdown', closeForTap);
      document.removeEventListener('touchmove', onClose);
    };
  }, [id, onClose]);
  return createPortal(
    <div ref={panel} id={id} role="tooltip" className={styles.tip}>
      {children}
    </div>,
    document.body,
  );
}

interface WithTipProps {
  tip: ReactNode;
  children: ReactNode;
}

/** Shows more about something: beside the mouse while it is over it, and below it when it is tapped or has the focus. */
export function WithTip({ tip, children }: WithTipProps) {
  const [point, setPoint] = useState<Point | null>(null);
  const id = useId();
  const close = useCallback(() => setPoint(null), []);
  const openBelow = ({ currentTarget }: FocusEvent | MouseEvent) => {
    const { left, top, bottom } = currentTarget.getBoundingClientRect();
    setPoint({ x: left - GAP, y: bottom - GAP / 2, above: top + GAP / 2 });
  };
  const follow = (event: PointerEvent) => isMouse(event) && setPoint({ x: event.clientX, y: event.clientY });
  const toggle = (event: MouseEvent) => {
    if (isMouse(event)) return;
    if (point) close();
    else openBelow(event);
  };
  return (
    <button
      type="button"
      className={styles.target}
      aria-describedby={point ? id : undefined}
      onPointerEnter={follow}
      onPointerMove={follow}
      onPointerLeave={(event) => isMouse(event) && close()}
      onFocus={(event) => event.currentTarget.matches(':focus-visible') && openBelow(event)}
      onBlur={close}
      onClick={toggle}
    >
      {children}
      {point && (
        <TipPanel id={id} point={point} onClose={close}>
          {tip}
        </TipPanel>
      )}
    </button>
  );
}
