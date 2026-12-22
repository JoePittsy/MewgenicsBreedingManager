import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import styles from './Menu.module.css';

interface MenuProps {
  label: ReactNode;
  /** `quiet` is for menus that are part of a line of text. */
  look?: 'plain' | 'primary' | 'quiet';
  children: ReactNode;
}

/** In pixels, with some space beside it. */
const PANEL_WIDTH = 316;

/** A button that opens a small panel below it. Clicking elsewhere, or Escape, closes it. */
export function Menu({ label, look = 'plain', children }: MenuProps) {
  const details = useRef<HTMLDetailsElement>(null);
  const [side, setSide] = useState<'left' | 'right'>('left');
  useEffect(() => {
    const close = (event: Event) => {
      const isInside = event.target instanceof Node && details.current?.contains(event.target);
      const isEscape = event instanceof KeyboardEvent && event.key === 'Escape';
      if (details.current && (isEscape || (event.type === 'pointerdown' && !isInside))) details.current.open = false;
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);
  const chooseSide = ({ currentTarget }: MouseEvent) => {
    setSide(currentTarget.getBoundingClientRect().right < PANEL_WIDTH ? 'right' : 'left');
  };
  return (
    <details ref={details} className={styles.menu} data-look={look} data-side={side}>
      <summary onClick={chooseSide}>{label}</summary>
      <div className={styles.panel}>{children}</div>
    </details>
  );
}
