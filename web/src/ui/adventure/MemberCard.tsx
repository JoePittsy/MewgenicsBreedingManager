import { describeEffect, describeInjuries, describeItems } from '../../core/adventure/belongings';
import type { Health, MemberCondition } from '../../core/adventure/condition';
import { className } from '../../core/gameData/classes';
import { selectCats } from '../../state/viewStore';
import { Chips } from '../shared/Chips';
import { CatPicture } from '../shared/CatPicture';
import { StatLine } from '../shared/StatLine';
import { statTone, type Tone } from '../shared/tones';
import { Traits } from '../details/Traits';
import { ItemIcons } from './ItemIcons';
import styles from './MemberCard.module.css';
import { SetList } from './SetList';

const PICTURE_SIZE = 92;
const HEALTH_TONES: Record<Health, Tone> = { fine: 'good', hurt: 'warn', critical: 'bad' };

type HealthLineProps = Pick<MemberCondition, 'health' | 'maxHealth' | 'state'>;

function HealthLine({ health, maxHealth, state }: HealthLineProps) {
  return (
    <div className={styles.health} data-tone={HEALTH_TONES[state]}>
      <b>
        {health} of {maxHealth} health
      </b>
      <span aria-hidden>
        <span style={{ width: `${(100 * health) / maxHealth}%` }} />
      </span>
    </div>
  );
}

/** One cat of the party: how it is, and what it has on. */
export function MemberCard({ cat, member, stats, sets, ...condition }: MemberCondition) {
  const { level, injuries, items, carriedEffects } = member;
  return (
    <li className={styles.card}>
      <button type="button" aria-label={cat.name} onClick={() => selectCats([cat.key])}>
        <CatPicture cat={cat} size={PICTURE_SIZE} isFramed />
        <span>
          <strong>{cat.name}</strong>
          <span>
            Level {level} {className(cat.className)}
          </span>
        </span>
      </button>
      <HealthLine {...condition} />
      <StatLine cells={stats.map((value) => ({ text: String(value), tone: statTone(value) }))} />
      <Traits title="Injuries" traits={describeInjuries(injuries)} isBad />
      <ItemIcons title="Wearing" items={describeItems(items)} sets={sets} />
      <SetList sets={sets} />
      {carriedEffects.length > 0 && <Chips title="Going into the next fight" names={carriedEffects.map(describeEffect)} />}
    </li>
  );
}
