import { GENDER_NAMES, placeOf } from '../../core/cats/labels';
import type { Cat } from '../../core/model/cat';
import { STATS } from '../../core/model/stats';
import type { PlannedParent, PlannedStep } from '../../core/planning/sevens/planSevens';
import { useSaveStore } from '../../state/saveStore';
import { selectCats } from '../../state/viewStore';
import { CatPicture } from '../shared/CatPicture';
import { percent } from '../shared/format';
import { StatIcon } from '../shared/StatIcon';
import styles from './StepCard.module.css';

const PICTURE_SIZE = 104;

function useCat(parent: PlannedParent): Cat | undefined {
  return useSaveStore((state) => ('cat' in parent ? state.open?.catsByKey.get(parent.cat) : undefined));
}

/** A cat, or the kitten of an earlier step, which is still to be born. */
function Parent({ parent }: { parent: PlannedParent }) {
  const cat = useCat(parent);
  if (cat) return <CatPicture cat={cat} size={PICTURE_SIZE} isFramed />;
  return <span className={styles.unborn}>{'step' in parent && `Step ${parent.step + 1}`}</span>;
}

function ParentName({ parent }: { parent: PlannedParent }) {
  const cat = useCat(parent);
  if (!cat) return <b>{'step' in parent && `Your kitten from step ${parent.step + 1}`}</b>;
  return (
    <>
      <b>{cat.name}</b> ({GENDER_NAMES[cat.gender].toLowerCase()}, {placeOf(cat)})
    </>
  );
}

function describeKitten({ needs, sex }: PlannedStep): string {
  if (needs.length === STATS.length) return 'Until you have the perfect cat';
  if (sex === null) return 'Until a kitten has';
  return sex === 'other' ? "Until a kitten of the opposite sex to its partner's has" : `Until a ${sex} kitten has`;
}

/** The stats that a kitten must have at 7, and those that may be anything for now. */
function Needs({ step }: { step: PlannedStep }) {
  return (
    <dl className={styles.needs}>
      {STATS.map((stat) => {
        const isNeeded = step.needs.includes(stat);
        return (
          <div key={stat} data-needed={isNeeded || undefined}>
            <dt>
              <StatIcon stat={stat} />
            </dt>
            <dd data-tone={isNeeded ? 'seven' : 'quiet'}>{isNeeded ? 7 : 'any'}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** One pairing of the plan: who to put together, and which kitten to wait for. */
export function StepCard({ step, number }: { step: PlannedStep; number: number }) {
  const { parents, chance, risk, nightly } = step;
  const [first, second] = parents;
  const cats = parents.flatMap((parent) => ('cat' in parent ? [parent.cat] : []));
  const kittens = Math.round(1 / chance);
  return (
    <li className={styles.card} data-current={number === 1 || undefined}>
      <header>
        <h3>Step {number}</h3>
        {number === 1 && <span>Do this now</span>}
      </header>
      <button type="button" className={styles.parents} aria-label="Show details" onClick={() => selectCats(cats)}>
        <Parent parent={first} />
        <Parent parent={second} />
      </button>
      <p>
        <ParentName parent={first} /> with <ParentName parent={second} />
      </p>
      <hr />
      <p data-tone="quiet">{describeKitten(step)}</p>
      <Needs step={step} />
      <p data-tone="quiet">
        Usually takes {kittens} {kittens === 1 ? 'kitten' : 'kittens'}, with a {percent(nightly)} chance of one a night and{' '}
        {percent(risk)} risk of a defect.
      </p>
    </li>
  );
}
