import type { ReactNode } from 'react';
import styles from './TabbedPanel.module.css';

interface TabbedPanelProps<T extends string> {
  label: string;
  /** What to call each tab. */
  tabs: Readonly<Record<T, string>>;
  current: T;
  onChange(tab: T): void;
  /** What is on the current tab. */
  children: ReactNode;
}

/** Settings beside the thing they change, split over tabs. */
export function TabbedPanel<T extends string>({ label, tabs, current, onChange, children }: TabbedPanelProps<T>) {
  return (
    <aside className={styles.panel} aria-label={label}>
      <div className={styles.tabs} role="tablist">
        {(Object.entries(tabs) as [T, string][]).map(([id, name]) => (
          <button key={id} type="button" role="tab" aria-selected={id === current} onClick={() => onChange(id)}>
            {name}
          </button>
        ))}
      </div>
      <div className={styles.content} role="tabpanel" aria-label={tabs[current]}>
        {children}
      </div>
    </aside>
  );
}
