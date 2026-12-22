import type { ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `primary` is the main action of an area, so each area has at most one. */
  look?: 'primary' | 'danger' | 'plain';
  /** For buttons that switch something on and off. */
  pressed?: boolean;
  /** For rows and side panels. */
  isSmall?: boolean;
}

export function Button({ look = 'plain', pressed, isSmall = false, ...rest }: ButtonProps) {
  const className = [styles.button, styles[look], isSmall && styles.small].filter(Boolean).join(' ');
  return <button type="button" className={className} aria-pressed={pressed} {...rest} />;
}
