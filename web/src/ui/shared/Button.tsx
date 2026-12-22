import type { ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `primary` is the main action of an area, so each area has at most one. */
  look?: 'primary' | 'danger' | 'plain';
  /** For buttons that switch something on and off. */
  pressed?: boolean;
}

export function Button({ look = 'plain', pressed, ...rest }: ButtonProps) {
  return <button type="button" className={`${styles.button} ${styles[look]}`} aria-pressed={pressed} {...rest} />;
}
