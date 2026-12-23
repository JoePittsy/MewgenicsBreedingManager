import type { HardPathKind } from '../../core/adventure/hardPath';
import type { Verdict } from '../../core/adventure/weighing';
import styles from './Adventure.module.css';
import { ReasonList } from './ReasonList';
import { describeRisk, listReasons, type Outing } from './riskReasons';

/** Whether to take the hard path when the area splits in two. */
export function HardPath({ advice, ...outing }: Outing & { advice: Verdict<HardPathKind> }) {
  const reasons = listReasons(advice, ({ kind, ...reason }) =>
    kind === 'reward' ? ['Extra level, better items', ''] : describeRisk({ kind, ...reason }, advice.isYes, outing),
  );
  return (
    <section className={styles.route}>
      <h2>{advice.isYes ? 'Take' : 'Skip'} the hard path</h2>
      {!advice.isClear && <p className={styles.via}>It’s close</p>}
      <ReasonList reasons={reasons} />
    </section>
  );
}
