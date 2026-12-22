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
    ['exceptionalTotal', 'Exceptional from a stat total of'],
    ['donationTotal', 'Donate up to a stat total of'],
    ['donationTopStat', 'Or when the best stat is at most'],
  ],
  score: [
    ['exceptionalScore', 'Exceptional from a score of'],
    ['donationScore', 'Donate up to a score of'],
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
      Of your {cats.length} cats, {exceptional} are exceptional and {spare} are donation candidates.
    </p>
  );
}

function LimitsDialog({ onClose }: { onClose(): void }) {
  const limits = useSettingsStore((state) => state.thresholds);
  const { name } = useProfile();
  const change = (part: Partial<Thresholds>) => changeSetting('thresholds', { ...limits, ...part });
  return (
    <Dialog
      title="Limits for exceptional cats and donations"
      onClose={onClose}
      actions={<Button onClick={() => changeSetting('thresholds', DEFAULT_THRESHOLDS)}>Use the usual limits</Button>}
    >
      <div className={styles.fields}>
        <Select label="Judge cats by" options={SOURCES} value={limits.source} onChange={(source) => change({ source })} />
        {FIELDS[limits.source].map(([key, label]) => (
          <NumberField key={key} label={label} step={1} value={limits[key]} onChange={(value) => change({ [key]: value })} />
        ))}
      </div>
      {limits.source === 'score' && (
        <p>Uses the scoring profile {name}. Cats that are away have no score, so those go by their stats.</p>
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
