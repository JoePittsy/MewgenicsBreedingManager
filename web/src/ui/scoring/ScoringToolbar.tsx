import type { Sheet } from '../../core/export/sheet';
import { changeScoreView } from '../../state/scoreView';
import { useIsPhone } from '../../state/screen';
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

function ViewMenu({ view }: { view: ScoreView }) {
  const smallRows = useSettingsStore((state) => state.smallRows);
  return (
    <Menu label="View">
      <Select label="Show" options={CELLS} value={view.cells} onChange={(cells) => changeScoreView({ cells })} />
      <Select label="Colour" options={HEAT} value={view.heat} onChange={(heat) => changeScoreView({ heat })} />
      <label>
        <input
          type="checkbox"
          checked={view.showsStats}
          onChange={({ target }) => changeScoreView({ showsStats: target.checked })}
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
  showsSetup: boolean;
  onToggleSetup(): void;
  makeSheet(): Sheet;
}

export function ScoringToolbar({ count, showsSetup, onToggleSetup, makeSheet }: ScoringToolbarProps) {
  const view = useSettingsStore((state) => state.scoreView);
  const isPhone = useIsPhone(); // Its rows have no room for what the view menu is about.
  return (
    <div className={toolbar.toolbar}>
      <Segments label="Kind of scoring" options={MODES} value={view.mode} onChange={(mode) => changeScoreView({ mode })} />
      <ProfileMenu />
      <Button pressed={showsSetup} onClick={onToggleSetup}>
        Setup
      </Button>
      <span className={toolbar.count} role="status">
        {count} cats
      </span>
      {!isPhone && <ViewMenu view={view} />}
      <ExportMenu name="Scores" makeSheet={makeSheet} />
    </div>
  );
}
