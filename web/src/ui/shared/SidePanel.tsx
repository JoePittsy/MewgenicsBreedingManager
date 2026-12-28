import type { ReactNode } from 'react';
import { useIsPhone } from '../../state/screen';
import { Button } from './Button';
import styles from './SidePanel.module.css';

interface SidePanelProps {
  /** Only matters on a phone, where the panel covers the page. */
  isOpen: boolean;
  /** What the button that leads back to the page says. */
  closeLabel: string;
  onClose(): void;
  children: ReactNode;
}

/** Holds a panel with settings, which is beside the page if there is room, and otherwise opens over it. */
export function SidePanel({ isOpen, closeLabel, onClose, children }: SidePanelProps) {
  const isPhone = useIsPhone();
  if (!isPhone) return children;
  if (!isOpen) return null;
  return (
    <div className={styles.cover}>
      {children}
      <footer className={styles.foot}>
        <Button look="primary" onClick={onClose}>
          {closeLabel}
        </Button>
      </footer>
    </div>
  );
}
