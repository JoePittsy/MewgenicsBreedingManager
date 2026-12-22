import { type ReactNode, useState } from 'react';
import type { ScoreView } from '../../../storage/scoreView';
import { CatsTab } from './CatsTab';
import { FilterTab } from './FilterTab';
import { PointsTab } from './PointsTab';
import { RatingsTab } from './RatingsTab';
import { RulesTab } from './RulesTab';
import styles from './Setup.module.css';
import { TraitPointsTab } from './TraitPointsTab';
import { WeightsTab } from './WeightsTab';

type Tab = readonly [name: string, Content: () => ReactNode];

const TABS: Record<ScoreView['mode'], readonly [Tab, ...Tab[]]> = {
  detailed: [
    ['Points', WeightsTab],
    ['Traits', RatingsTab],
    ['Cats', CatsTab],
    ['Rules', RulesTab],
    ['Filter', FilterTab],
  ],
  simple: [
    ['Points', PointsTab],
    ['Traits', TraitPointsTab],
    ['Cats', CatsTab],
  ],
};

/** Everything that decides the scores. The table beside it follows along. */
export function SetupPanel({ mode }: { mode: ScoreView['mode'] }) {
  const tabs = TABS[mode];
  const [current, setCurrent] = useState(tabs[0][0]);
  const [, Content] = tabs.find(([name]) => name === current) ?? tabs[0];
  return (
    <aside className={styles.panel} aria-label="Scoring setup">
      <div className={styles.tabs} role="tablist">
        {tabs.map(([name]) => (
          <button key={name} type="button" role="tab" aria-selected={name === current} onClick={() => setCurrent(name)}>
            {name}
          </button>
        ))}
      </div>
      <div className={styles.content} role="tabpanel" aria-label={current}>
        <Content />
      </div>
    </aside>
  );
}
