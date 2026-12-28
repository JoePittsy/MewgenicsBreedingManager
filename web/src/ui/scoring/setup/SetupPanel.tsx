import { type ReactNode, useState } from 'react';
import type { ScoreView } from '../../../storage/scoreView';
import { TabbedPanel } from '../../shared/TabbedPanel';
import { CatsTab } from './CatsTab';
import { FilterTab } from './FilterTab';
import { PointsTab } from './PointsTab';
import { RatingsTab } from './RatingsTab';
import { RulesTab } from './RulesTab';
import { TraitPointsTab } from './TraitPointsTab';
import { WeightsTab } from './WeightsTab';

const TABS: Record<ScoreView['mode'], Record<string, () => ReactNode>> = {
  detailed: { Points: WeightsTab, Traits: RatingsTab, Group: CatsTab, Rules: RulesTab, Filter: FilterTab },
  simple: { Points: PointsTab, Traits: TraitPointsTab, Cats: CatsTab },
};

/** Everything that decides the scores. The table beside it follows along. */
export function SetupPanel({ mode }: { mode: ScoreView['mode'] }) {
  const tabs = TABS[mode];
  const [current, setCurrent] = useState('Points');
  const Content = tabs[current] ?? WeightsTab;
  const names = Object.fromEntries(Object.keys(tabs).map((name) => [name, name]));
  return (
    <TabbedPanel label="Scoring setup" tabs={names} current={current} onChange={setCurrent}>
      <Content />
    </TabbedPanel>
  );
}
