import { ageOf } from '../../core/cats/age';
import { GENDER_LETTERS, roomName } from '../../core/cats/labels';
import { STATS, sumStats } from '../../core/model/stats';
import type { Action, Recommendation } from '../../core/recommendations/recommend';
import { useSaveStore } from '../../state/saveStore';
import { showInRoster } from '../../state/viewStore';
import { Button } from '../shared/Button';
import { statTone } from '../shared/tones';
import styles from './Recommendations.module.css';
import { NO_CLASSES, SECTION_TEXT } from './sectionText';

interface SectionProps {
  action: Action;
  items: readonly Recommendation[];
  hasClasses: boolean;
}

function CatLine({ item: { cat, why, fit }, showsClass }: { item: Recommendation; showsClass: boolean }) {
  const today = useSaveStore((state) => state.open?.save.day ?? 0);
  return (
    <tr>
      <td>
        <button type="button" onClick={() => showInRoster([cat.key])}>
          {cat.name}
        </button>
      </td>
      <td>{GENDER_LETTERS[cat.gender]}</td>
      <td>{ageOf(cat, today)}</td>
      <td>{roomName(cat.room)}</td>
      {cat.baseStats.map((value, i) => (
        <td key={STATS[i]} data-tone={statTone(value)}>
          {value}
        </td>
      ))}
      <td>{sumStats(cat.baseStats)}</td>
      {showsClass && <td>{fit?.info.name}</td>}
      <td>{why}</td>
    </tr>
  );
}

export function RecommendationSection({ action, items, hasClasses }: SectionProps) {
  const { title, hint, empty } = SECTION_TEXT[action];
  const isAdventure = action === 'adventure';
  const headings = ['Name', 'Sex', 'Age', 'Room', ...STATS, 'Sum', ...(isAdventure ? ['Class'] : []), 'Why'];
  return (
    <section>
      <header className={styles.head}>
        <h2>
          {title} ({items.length})
        </h2>
        <Button disabled={items.length === 0} onClick={() => showInRoster(items.map(({ cat }) => cat.key))}>
          Show in list
        </Button>
      </header>
      <p className={styles.hint}>{hint}</p>
      {items.length === 0 && <p>{isAdventure && !hasClasses ? NO_CLASSES : empty}</p>}
      {items.length > 0 && (
        <table className={styles.table}>
          <thead>
            <tr>
              {headings.map((heading) => (
                <th key={heading}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <CatLine key={item.cat.key} item={item} showsClass={isAdventure} />
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
