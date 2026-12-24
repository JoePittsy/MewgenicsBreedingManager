import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './Button.module.css';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `primary` is the main action of an area, so each area has at most one. */
  look?: 'primary' | 'danger' | 'plain' | undefined;
  /** For buttons that switch something on and off. */
  pressed?: boolean;
  /** For rows and side panels. */
  isSmall?: boolean;
}

export function Button({ look = 'plain', pressed, isSmall = false, ...rest }: ButtonProps) {
  const className = [styles.button, styles[look], isSmall && styles.small].filter(Boolean).join(' ');
  return <button type="button" className={className} aria-pressed={pressed} {...rest} />;
}

/** Looks like a button, but leads to another site. */
export function LinkButton({ href, look = 'plain', children }: { href: string; look?: 'primary' | 'plain'; children: ReactNode }) {
  return (
    <a className={`${styles.button} ${styles[look]} ${styles.link}`} href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}
