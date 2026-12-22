import { ageOf } from '../../core/cats/age';
import { inbreedingLevel, personalityLevel } from '../../core/cats/traitLevels';
import type { Cat } from '../../core/model/cat';
import { useSaveStore } from '../../state/saveStore';
import { selectCat, useViewStore } from '../../state/viewStore';
import { Icon } from '../shared/Icon';
import { placeName } from '../shared/placeName';
import styles from './DetailsPanel.module.css';
import { Family } from './Family';
import { MarkButtons } from './MarkButtons';
import { StatGrid } from './StatGrid';
import { TagEditor } from './TagEditor';
import { Traits } from './Traits';

function describe(cat: Cat, today: number): string {
  const { gender, className } = cat;
  const age = ageOf(cat, today);
  const parts = [gender === 'unknown' ? '' : gender, age === null ? '' : `age ${age}`, className];
  const text = parts.filter(Boolean).join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Personality({ cat }: { cat: Cat }) {
  const facts = [
    ['Sexuality', cat.sexuality.charAt(0).toUpperCase() + cat.sexuality.slice(1)],
    ['Libido', personalityLevel(cat.libido)],
    ['Aggression', personalityLevel(cat.aggression)],
    ['Inbreeding', `${(cat.inbreeding * 100).toFixed(1)}%, ${inbreedingLevel(cat.inbreeding).toLowerCase()}`],
  ].filter(([, value]) => value !== '');
  return (
    <section>
      <h3>Personality and blood</h3>
      <dl className={styles.facts}>
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Everything known about the selected cat. */
export function DetailsPanel() {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  const today = useSaveStore((state) => state.open?.save.day ?? 0);
  const selectedKey = useViewStore((state) => state.selectedKey);
  const selected = selectedKey === null ? undefined : catsByKey?.get(selectedKey);
  if (!selected) return null;
  return (
    <aside className={styles.panel} aria-label={`Details of ${selected.name}`}>
      <header>
        <button type="button" className={styles.close} onClick={() => selectCat(null)}>
          <Icon name="cross" label="Close details" />
        </button>
        <h2>{selected.name}</h2>
        <p>{describe(selected, today)}</p>
        <p className={styles.quiet}>{placeName(selected)}</p>
      </header>
      <MarkButtons catId={selected.id} />
      <TagEditor key={selected.id} catId={selected.id} />
      <StatGrid cat={selected} />
      <Traits cat={selected} />
      <Personality cat={selected} />
      <Family cat={selected} />
    </aside>
  );
}
