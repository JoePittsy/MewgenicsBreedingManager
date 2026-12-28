import { whyNotTonight } from '../../core/breeding/tonight';
import { GENDER_NAMES, placeOf } from '../../core/cats/labels';
import type { Cat } from '../../core/model/cat';
import { STATS } from '../../core/model/stats';
import { parentsIn, type PlannedParent, type PlannedStep } from '../../core/planning/sevens/planSevens';
import { useRoomSummaries } from '../../state/breedingRoom';
import { useSaveStore } from '../../state/saveStore';
import { selectCats } from '../../state/viewStore';
import { CatPicture } from '../shared/CatPicture';
import { percent } from '../shared/format';
import { StatLine } from '../shared/StatLine';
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
  if (!cat) return <b>{'step' in parent && `Kitten from step ${parent.step + 1}`}</b>;
  return (
    <>
      <b>{cat.name}</b> ({GENDER_NAMES[cat.gender].toLowerCase()}, {placeOf(cat)})
    </>
  );
}

function describeKitten({ needs, sex }: PlannedStep): string {
  if (needs.length === STATS.length) return 'Until you have the perfect cat';
  if (sex === null) return 'Until a kitten has';
  return sex === 'other' ? 'Until a kitten of the opposite sex has' : `Until a ${sex} kitten has`;
}

/** The stats that a kitten must have at 7, and those that may be anything for now. */
function Needs({ needs }: PlannedStep) {
  const cells = STATS.map((stat) =>
    needs.includes(stat) ? { text: '7', tone: 'seven' as const } : { text: 'any', tone: 'quiet' as const, isFaded: true },
  );
  return <StatLine cells={cells} />;
}

/** What to sort out before the first step can lead to anything. */
function Obstacle({ parents: [first, second] }: PlannedStep) {
  const [a, b] = [useCat(first), useCat(second)];
  const rooms = useRoomSummaries();
  const problem = a && b ? whyNotTonight(a, b, rooms) : null;
  return problem !== null && <p data-tone="warn">Not tonight: {problem}</p>;
}

function Odds({ odds }: { odds: readonly (readonly [name: string, value: string])[] }) {
  return (
    <dl className={styles.odds}>
      {odds.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

interface StepCardProps {
  step: PlannedStep;
  number: number;
  /** One level below the title of the plan that it is part of. */
  titleAs: 'h2' | 'h3';
}

/** One pairing of the plan: who to put together, and which kitten to wait for. */
export function StepCard({ step, number, titleAs: Title }: StepCardProps) {
  const { parents, chance, risk, nightly } = step;
  const [first, second] = parents;
  const odds = [
    ['Kittens needed', `about ${Math.round(1 / chance)}`],
    ['Kitten chance', `${percent(nightly)} if alone`],
    ['Defect risk', percent(risk)],
  ] as const;
  return (
    <li className={styles.card} data-current={number === 1 || undefined}>
      <header>
        <Title>Step {number}</Title>
        {number === 1 && <span>Now</span>}
      </header>
      <button type="button" className={styles.parents} aria-label="Show details" onClick={() => selectCats(parentsIn(step))}>
        <Parent parent={first} />
        <Parent parent={second} />
      </button>
      <p className={styles.names}>
        <ParentName parent={first} /> with <ParentName parent={second} />
      </p>
      <hr />
      <p data-tone="quiet">{describeKitten(step)}</p>
      <Needs {...step} />
      <Odds odds={odds} />
      {number === 1 && <Obstacle {...step} />}
    </li>
  );
}
