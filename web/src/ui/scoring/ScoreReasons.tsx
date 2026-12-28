import type { Cat } from '../../core/model/cat';
import { useScores } from '../../state/scores';
import { formatPoints } from './points';
import styles from './Scoring.module.css';

/** Where a cat's score comes from, with what matters most first. Cats that are away or gone have none. */
export function FocusedScore({ cat }: { cat: Cat }) {
  const score = useScores().find((item) => item.cat === cat);
  if (!score) return null;
  const reasons = Object.values(score.findings)
    .flatMap((finding) => finding.reasons)
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  return (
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
  );
}
