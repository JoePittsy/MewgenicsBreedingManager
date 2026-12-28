import type { Trait } from '../../core/cats/traits';
import { percent } from '../shared/format';
import { WithTip } from '../shared/Tip';
import styles from './Abilities.module.css';
import { AbilityPicture } from './AbilityPicture';
import { AbilityTip } from './AbilityTip';

interface AbilitiesProps {
  title: string;
  /** `chance` is how likely a kitten is to inherit it. */
  abilities: readonly (Trait & { chance?: number })[];
}

/** A titled row of abilities or passives as pictures, with more about each on pointing at it. Shows nothing when there are none. */
export function Abilities({ title, abilities }: AbilitiesProps) {
  if (abilities.length === 0) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul className={styles.abilities}>
        {abilities.map(({ chance, ...ability }) => (
          <li key={ability.name}>
            <WithTip tip={<AbilityTip {...ability} />}>
              <span className={styles.ability}>
                <AbilityPicture file={ability.wiki?.picture} />
                <span>
                  <b>{ability.name}</b>
                  {chance !== undefined && <span>{percent(chance)}</span>}
                </span>
              </span>
            </WithTip>
          </li>
        ))}
      </ul>
    </section>
  );
}
