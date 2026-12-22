import { type ReactNode, useEffect, useRef } from 'react';
import styles from './Menu.module.css';

interface MenuProps {
  label: string;
  children: ReactNode;
}

/** A button that opens a small panel below it. Clicking elsewhere, or Escape, closes it. */
export function Menu({ label, children }: MenuProps) {
  const details = useRef<HTMLDetailsElement>(null);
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
  return (
    <details ref={details} className={styles.menu}>
      <summary>{label}</summary>
      <div className={styles.panel}>{children}</div>
    </details>
  );
}
