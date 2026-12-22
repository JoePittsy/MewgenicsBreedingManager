import { ACTIONS, type Action } from '../../core/recommendations/recommend';
import type { Cat } from '../../core/model/cat';
import { useRecommendations } from '../../state/recommendations';
import type { Tone } from '../shared/tones';
import styles from './Details.module.css';

const VERDICTS: Partial<Record<Action, [text: string, tone: Tone]>> = {
  keep: ['Keep for breeding', 'good'],
  adventure: ['Send on an adventure', 'warn'],
  donate: ['Donate', 'bad'],
};

/** What to do with a cat, if anything. */
export function Verdict({ cat }: { cat: Cat }) {
  const groups = useRecommendations();
  const action = ACTIONS.find((id) => groups[id].some((item) => item.cat === cat));
  const verdict = action && VERDICTS[action];
  if (!verdict) return null;
  const [text, tone] = verdict;
  return (
    <>
      <p className={styles.verdict} data-tone={tone}>
        {text}
      </p>
      <p className={styles.why}>{groups[action].find((item) => item.cat === cat)?.why}</p>
    </>
  );
}
