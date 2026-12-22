import type { Sheet } from '../../core/export/sheet';
import { changeSetting, useSettingsStore } from '../../state/settingsStore';
import type { ScoreView } from '../../storage/scoreView';
import { Button } from '../shared/Button';
import { Menu } from '../shared/Menu';
import { ExportMenu } from '../table/ExportMenu';
import toolbar from '../toolbar/Toolbar.module.css';
import { ProfileMenu } from './ProfileMenu';
import { Select } from '../shared/Select';

const MODES: Record<ScoreView['mode'], [name: string, hint: string]> = {
  detailed: ['Detailed', 'Rates each cat by how much it adds to the others'],
  simple: ['Simple', 'Adds up a set number of points for each thing a cat has'],
};
const CELLS: Record<ScoreView['cells'], string> = { points: 'Points', values: 'What they are for', both: 'Both' };
const HEAT: Record<ScoreView['heat'], string> = { none: 'No colour', column: 'By column', row: 'By cat' };

function changeView(change: Partial<ScoreView>): void {
  changeSetting('scoreView', { ...useSettingsStore.getState().scoreView, ...change });
}

function ViewMenu({ view }: { view: ScoreView }) {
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
    <header className={toolbar.toolbar}>
      <h2>Scoring</h2>
      <span className={toolbar.count}>{count} cats</span>
      {(Object.keys(MODES) as ScoreView['mode'][]).map((mode) => (
        <Button key={mode} pressed={view.mode === mode} title={MODES[mode][1]} onClick={() => changeView({ mode })}>
          {MODES[mode][0]}
        </Button>
      ))}
      <ProfileMenu />
      <ViewMenu view={view} />
      <ExportMenu name="Scores" makeSheet={makeSheet} />
      <Button pressed={view.showsSetup} onClick={() => changeView({ showsSetup: !view.showsSetup })}>
        Setup
      </Button>
    </header>
  );
}
