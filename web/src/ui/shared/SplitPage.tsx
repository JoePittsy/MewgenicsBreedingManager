import type { ReactNode } from 'react';
import { useViewStore } from '../../state/viewStore';
import styles from './SplitPage.module.css';

interface SplitPageProps {
  children: ReactNode;
  side: ReactNode;
  /** What the side is, for screen readers. */
  sideLabel: string;
  /** Whether something on the page is still being worked out. */
  isBusy?: boolean;
}

/** A page with a panel at the side. A cat's details take the panel's place, so that the page keeps its size. */
export function SplitPage({ children, side, sideLabel, isBusy = false }: SplitPageProps) {
  const hasDetails = useViewStore(({ selected }) => selected.size > 0);
  return (
    <div className={styles.layout} aria-busy={isBusy}>
      <div className={styles.main}>{children}</div>
      <aside className={styles.side} aria-label={sideLabel} hidden={hasDetails}>
        {side}
      </aside>
    </div>
  );
}
