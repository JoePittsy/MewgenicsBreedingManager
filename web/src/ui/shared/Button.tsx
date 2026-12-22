import type { ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconName;
  look?: 'primary' | 'plain';
  /** For buttons that switch something on and off. */
  pressed?: boolean;
}

export function Button({ icon, look = 'plain', pressed, children, ...rest }: ButtonProps) {
  return (
    <button type="button" className={`${styles.button} ${styles[look]}`} aria-pressed={pressed} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}
