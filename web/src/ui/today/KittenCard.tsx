import { GENDER_NAMES, placeOf } from '../../core/cats/labels';
import type { Cat } from '../../core/model/cat';
import { useRecommendations } from '../../state/recommendations';
import { selectCats } from '../../state/viewStore';
import { findRecommendation, VERDICTS } from '../recommendations/verdicts';
import { CatPicture } from '../shared/CatPicture';
import { inWords } from '../shared/format';
import { StatLine } from '../shared/StatLine';
import { statTone, type Tone } from '../shared/tones';
import styles from './KittenCard.module.css';

const PICTURE_SIZE = 92;
const TOP_STAT = 7;

function describe(cat: Cat, groups: ReturnType<typeof useRecommendations>): readonly [text: string, tone: Tone] {
  const action = findRecommendation(groups, cat)?.action ?? 'none';
  const sevens = cat.baseStats.filter((value) => value >= TOP_STAT).length;
  if (action === 'keep' && sevens > 0) return [`Keep, ${inWords(sevens)} ${sevens === 1 ? '7' : '7s'}`, 'good'];
  return VERDICTS[action] ?? ['Average so far', 'quiet'];
}

/** A new kitten: how it looks, its stats, and whether it is worth keeping. */
export function KittenCard({ cat }: { cat: Cat }) {
  const [verdict, tone] = describe(cat, useRecommendations());
  return (
    <li>
      <button type="button" className={styles.card} aria-label={cat.name} onClick={() => selectCats([cat.key])}>
        <span className={styles.who}>
          <CatPicture cat={cat} size={PICTURE_SIZE} isFramed />
          <span>
            <strong>{cat.name}</strong>
            <span className={styles.facts}>
              {GENDER_NAMES[cat.gender]}, {placeOf(cat)}
            </span>
            <b data-tone={tone}>{verdict}</b>
          </span>
        </span>
        <StatLine cells={cat.baseStats.map((value) => ({ text: String(value), tone: statTone(value) }))} />
      </button>
    </li>
  );
}
