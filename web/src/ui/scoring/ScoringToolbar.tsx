import type { Sheet } from '../../core/export/sheet';
import { changeSetting, useSettingsStore } from '../../state/settingsStore';
import type { ScoreView } from '../../storage/scoreView';
import { Button } from '../shared/Button';
import { Menu } from '../shared/Menu';
import { Segments } from '../shared/Segments';
import { Select } from '../shared/Select';
import { ExportMenu } from '../table/ExportMenu';
import toolbar from '../toolbar/Toolbar.module.css';
import { ProfileMenu } from './ProfileMenu';

const MODES: readonly { id: ScoreView['mode']; name: string; hint: string }[] = [
  { id: 'detailed', name: 'Detailed', hint: 'Rates each cat by how much it adds to the others' },
  { id: 'simple', name: 'Simple', hint: 'Adds up a set number of points for each thing a cat has' },
];
const CELLS: Record<ScoreView['cells'], string> = { points: 'Points', values: 'What they are for', both: 'Both' };
const HEAT: Record<ScoreView['heat'], string> = { none: 'No colour', column: 'By column', row: 'By cat' };

function changeView(change: Partial<ScoreView>): void {
  changeSetting('scoreView', { ...useSettingsStore.getState().scoreView, ...change });
}

function ViewMenu({ view }: { view: ScoreView }) {
  const smallRows = useSettingsStore((state) => state.smallRows);
  return (
    <Menu label="View">
      <Select label="Show" options={CELLS} value={view.cells} onChange={(cells) => changeView({ cells })} />
      <Select label="Colour" options={HEAT} value={view.heat} onChange={(heat) => changeView({ heat })} />
      <label>
        <input
          type="checkbox"
          checked={view.showsStats}
          onChange={({ target }) => changeView({ showsStats: target.checked })}
        />
        Show stats
      </label>
      <label>
        <input type="checkbox" checked={smallRows} onChange={({ target }) => changeSetting('smallRows', target.checked)} />
        Small rows without pictures
      </label>
    </Menu>
  );
}

interface ScoringToolbarProps {
  count: number;
  makeSheet(): Sheet;
}

export function ScoringToolbar({ count, makeSheet }: ScoringToolbarProps) {
  const view = useSettingsStore((state) => state.scoreView);
  return (
    <div className={toolbar.toolbar}>
      <Segments label="Kind of scoring" options={MODES} value={view.mode} onChange={(mode) => changeView({ mode })} />
      <ProfileMenu />
      <Button pressed={view.showsSetup} onClick={() => changeView({ showsSetup: !view.showsSetup })}>
        Setup
      </Button>
      <span className={toolbar.count} role="status">
        {count} cats
      </span>
      <ViewMenu view={view} />
      <ExportMenu name="Scores" makeSheet={makeSheet} />
    </div>
  );
}
