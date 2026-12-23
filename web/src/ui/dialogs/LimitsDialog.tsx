import { useState } from 'react';
import { DEFAULT_THRESHOLDS, type Thresholds } from '../../core/cats/grading';
import { useGrader } from '../../state/grader';
import { useProfile } from '../../state/scoringProfiles';
import { changeSetting, useSettingsStore } from '../../state/settingsStore';
import { useCats } from '../../state/visibleCats';
import { Button } from '../shared/Button';
import { NumberField } from '../shared/NumberField';
import { Select } from '../shared/Select';
import { Dialog } from './Dialog';
import styles from './Dialog.module.css';

type LimitKey = Exclude<keyof Thresholds, 'source'>;

const SOURCES: Record<Thresholds['source'], string> = { stats: 'Stats at birth', score: 'Detailed score' };

const FIELDS: Record<Thresholds['source'], readonly (readonly [LimitKey, string])[]> = {
  stats: [
    ['exceptionalTotal', 'Exceptional: stat total of at least'],
    ['donationTotal', 'Donate: stat total of at most'],
    ['donationTopStat', 'Donate: best stat of at most'],
  ],
  score: [
    ['exceptionalScore', 'Exceptional: score of at least'],
    ['donationScore', 'Donate: score of at most'],
  ],
};

/** Says how many cats the limits pick out, so the player can see what a change does. */
function Outcome() {
  const grader = useGrader();
  const cats = useCats().filter((cat) => cat.status !== 'gone');
  const exceptional = cats.filter(grader.isExceptional).length;
  const spare = cats.filter((cat) => grader.donationReasons(cat).length > 0).length;
  return (
    <p role="status">
      {exceptional} exceptional and {spare} to donate, out of {cats.length}
    </p>
  );
}

function LimitsDialog({ onClose }: { onClose(): void }) {
  const limits = useSettingsStore((state) => state.thresholds);
  const { name } = useProfile();
  const change = (part: Partial<Thresholds>) => changeSetting('thresholds', { ...limits, ...part });
  return (
    <Dialog
      title="Exceptional and donation limits"
      onClose={onClose}
      actions={<Button onClick={() => changeSetting('thresholds', DEFAULT_THRESHOLDS)}>Reset</Button>}
    >
      <div className={styles.fields}>
        <Select label="Judge cats by" options={SOURCES} value={limits.source} onChange={(source) => change({ source })} />
        {FIELDS[limits.source].map(([key, label]) => (
          <NumberField key={key} label={label} step={1} value={limits[key]} onChange={(value) => change({ [key]: value })} />
        ))}
      </div>
      {limits.source === 'score' && (
        <p>Scores from {name}. Cats that are away go by their stats.</p>
      )}
      <Outcome />
    </Dialog>
  );
}

export function LimitsButton() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setIsOpen(true)}>Set limits</Button>
      {isOpen && <LimitsDialog onClose={() => setIsOpen(false)} />}
    </>
  );
}
