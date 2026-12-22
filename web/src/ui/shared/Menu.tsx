import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { useIsPhone } from '../../state/screen';
import { Button } from './Button';
import styles from './Menu.module.css';

interface MenuProps {
  label: ReactNode;
  /** `quiet` is for menus that are part of a line of text. */
  look?: 'plain' | 'primary' | 'quiet';
  /** The menu closes when this changes, for something in it that finishes later. */
  closesOn?: unknown;
  children: ReactNode;
}

/** In pixels, with some space beside it. */
const PANEL_WIDTH = 316;

/** A button that opens a small panel below it, or a sheet on a phone. Clicking elsewhere, or Escape, closes it. */
export function Menu({ label, look = 'plain', closesOn, children }: MenuProps) {
  const details = useRef<HTMLDetailsElement>(null);
  const [side, setSide] = useState<'left' | 'right'>('left');
  const isPhone = useIsPhone();
  const close = () => {
    if (details.current) details.current.open = false;
  };
  useEffect(close, [closesOn]);
  useEffect(() => {
    const closeFor = (event: Event) => {
      const isInside = event.target instanceof Node && details.current?.contains(event.target);
      const isEscape = event instanceof KeyboardEvent && event.key === 'Escape';
      if (isEscape || (event.type === 'pointerdown' && !isInside)) close();
    };
    document.addEventListener('pointerdown', closeFor);
    document.addEventListener('keydown', closeFor);
    return () => {
      document.removeEventListener('pointerdown', closeFor);
      document.removeEventListener('keydown', closeFor);
    };
  }, []);
  const chooseSide = ({ currentTarget }: MouseEvent) => {
    setSide(currentTarget.getBoundingClientRect().right < PANEL_WIDTH ? 'right' : 'left');
  };
  return (
    <details ref={details} className={styles.menu} data-look={look} data-side={side}>
      <summary onClick={chooseSide}>{label}</summary>
      <div className={styles.panel}>
        {children}
        {isPhone && <Button onClick={close}>Done</Button>}
      </div>
    </details>
  );
}
