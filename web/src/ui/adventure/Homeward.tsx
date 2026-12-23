import type { HomewardAdvice } from '../../core/adventure/homeward';
import { isCleared } from '../../core/adventure/progress';
import { areaName } from '../../core/gameData/areas';
import { capitalised } from '../../core/text';
import { listNames } from '../shared/format';
import styles from './Adventure.module.css';
import { classOf, unfinished } from './names';
import { ReasonList } from './ReasonList';
import { describeRisk, listReasons, type Outing } from './riskReasons';

function titleOf({ isYes, ways }: HomewardAdvice, area: string, isTime: boolean): string {
  if (!isTime) return `${isYes ? 'Carry on' : 'Go home'} after ${areaName(area)}`;
  if (!isYes) return 'Go home';
  const [next, other] = ways;
  return next && !other ? `Carry on to ${areaName(next.id)}` : 'Carry on';
}

/** Whether to carry on or go home, now or once the boss is beaten. */
export function Homeward({ advice, ...outing }: Outing & { advice: HomewardAdvice }) {
  const { isYes, isClear, goals } = advice;
  const isTime = isCleared(outing.adventure);
  const notes = [!isTime && 'as things stand', !isClear && 'it’s close'].filter(Boolean);
  const reasons = listReasons(advice, ({ kind, ...reason }) => {
    if (kind === 'gear') return ['Worn gear will break', ''];
    if (kind !== 'new') return describeRisk({ kind, ...reason }, isYes, outing);
    const [goal, other] = goals;
    return [goal && !other ? unfinished(goal.id) : 'Paths unfinished', listNames(reason.cats.map(classOf))];
  });
  return (
    <section className={styles.route}>
      <h2>{titleOf(advice, outing.adventure.area, isTime)}</h2>
      {notes.length > 0 && <p className={styles.via}>{capitalised(notes.join(', but '))}</p>}
      <ReasonList reasons={reasons} />
    </section>
  );
}
