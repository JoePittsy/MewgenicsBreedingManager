import styles from './Adventure.module.css';
import { type Mark, Marks } from './Marks';

export interface ListedReason {
  mark: Mark;
  /** How many marks, from 1 to 3. */
  size: number;
  title: string;
  /** The cats, classes or things that it is down to. */
  detail: string;
}

/** What speaks for some advice and against it, in a few words each. */
export function ReasonList({ reasons }: { reasons: readonly ListedReason[] }) {
  if (reasons.length === 0) return null;
  return (
    <ul className={styles.reasons}>
      {reasons.map(({ mark, size, title, detail }) => (
        <li key={`${title} ${mark}`}>
          <Marks mark={mark} count={size} />
          <span>
            <b>{title}</b> {detail}
          </span>
        </li>
      ))}
    </ul>
  );
}
