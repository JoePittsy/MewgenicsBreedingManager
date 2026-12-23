import { splitItemText } from '../../core/adventure/itemText';
import styles from './ItemFacts.module.css';

/** Whether a change is a bad one. Missing is the only thing that gets worse as it goes up. */
const isLoss = (bonus: string) => bonus.startsWith('-') || bonus.endsWith('Miss Chance');

/** The text of an item or a set: what it adds in large print, then what it does, then tags for how it behaves. */
export function ItemFacts({ text }: { text: string }) {
  const { bonuses, effects, properties } = splitItemText(text);
  return (
    <>
      {bonuses.length > 0 && (
        <span className={styles.bonuses}>
          {bonuses.map((bonus) => (
            <b key={bonus} data-tone={isLoss(bonus) ? 'bad' : 'good'}>
              {bonus}
            </b>
          ))}
        </span>
      )}
      {effects.map((effect) => (
        <span key={effect} className={styles.effect}>
          {effect}
        </span>
      ))}
      {properties.length > 0 && (
        <span className={styles.properties}>
          {properties.map((property) => (
            <span key={property}>{property}</span>
          ))}
        </span>
      )}
    </>
  );
}
