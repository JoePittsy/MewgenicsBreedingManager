import type { Cat } from '../../core/model/cat';
import { useRecommendations } from '../../state/recommendations';
import { findRecommendation, VERDICTS } from '../recommendations/verdicts';
import styles from './Details.module.css';

/** What to do with a cat, if anything. */
export function Verdict({ cat }: { cat: Cat }) {
  const recommendation = findRecommendation(useRecommendations(), cat);
  const verdict = recommendation && VERDICTS[recommendation.action];
  if (!verdict) return null;
  const [text, tone] = verdict;
  return (
    <>
      <p className={styles.verdict} data-tone={tone}>
        {text}
      </p>
      <p className={styles.why}>{recommendation.why}</p>
    </>
  );
}
