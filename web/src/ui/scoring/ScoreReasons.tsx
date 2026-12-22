import type { CatScore } from '../../core/scoring/catScore';
import { formatPoints } from './points';
import styles from './Scoring.module.css';

/** Where a cat's score comes from, with what matters most first. */
export function ScoreReasons({ score }: { score: CatScore }) {
  const reasons = Object.values(score.findings)
    .flatMap((finding) => finding.reasons)
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  return (
    <div>
      <section>
        <h3>Score of {score.total.toFixed(1)}</h3>
        <ul className={styles.reasons}>
          {reasons.map(({ points, text }) => (
            <li key={text}>
              <b data-tone={points > 0 ? 'good' : 'bad'}>{formatPoints(points)}</b>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
