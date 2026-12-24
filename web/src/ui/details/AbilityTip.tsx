import { splitEffect } from '../../core/cats/effectText';
import type { Trait } from '../../core/cats/traits';
import styles from './Abilities.module.css';
import { AbilityPicture } from './AbilityPicture';

function describeCost(mana: string): string {
  return `${mana === 'All' ? 'all' : mana} mana`;
}

/** What an ability does: what it adds in large print, then the rest. */
export function AbilityTip({ name, effect, wiki }: Trait) {
  const { bonuses, rest } = splitEffect(effect);
  const facts = [wiki?.className, wiki?.mana && describeCost(wiki.mana)].filter(Boolean);
  return (
    <span className={styles.tip}>
      <AbilityPicture file={wiki?.picture} />
      <strong>{name}</strong>
      {facts.length > 0 && <span data-tone="quiet">{facts.join(', ')}</span>}
      {bonuses.length > 0 && (
        <span className={styles.bonuses}>
          {bonuses.map((bonus) => (
            <b key={bonus} data-tone={bonus.startsWith('-') ? 'bad' : 'good'}>
              {bonus}
            </b>
          ))}
        </span>
      )}
      {rest && <span>{rest}</span>}
      {wiki && <span data-tone="muted">Mewgenics wiki</span>}
    </span>
  );
}
