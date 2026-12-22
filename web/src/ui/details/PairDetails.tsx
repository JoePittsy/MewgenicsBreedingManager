import { type Heirloom, inheritanceOf } from '../../core/breeding/inheritance';
import { whyNotPair } from '../../core/breeding/match';
import { assessPair } from '../../core/breeding/pair';
import { placeOf } from '../../core/cats/labels';
import { type Family, familyOf } from '../../core/family/family';
import { nightlyChance, twinChance } from '../../core/genetics/attraction';
import { birthRisk } from '../../core/genetics/birthRisk';
import { forecastStats } from '../../core/genetics/kittenStats';
import type { Cat } from '../../core/model/cat';
import { useBreedingConditions } from '../../state/breedingRoom';
import { useCats } from '../../state/visibleCats';
import { MarkMenu } from '../marks/MarkMenu';
import { RoomEffect, RoomSelect } from '../pairs/RoomSelect';
import { CatPicture } from '../shared/CatPicture';
import { describeInbreeding, percent, riskTone } from '../shared/format';
import styles from './Details.module.css';
import { Facts } from './Facts';
import { StatRows } from './StatRows';
import { Traits } from './Traits';

const MOST_ANCESTORS = 6;
const PICTURE_SIZE = 148;

function describeAncestors(family: Family, a: Cat, b: Cat): string {
  const { cats } = family.sharedAncestors(a, b);
  if (cats.length === 0) return 'They share no known ancestors.';
  const names = cats.slice(0, MOST_ANCESTORS).map(({ name }) => name);
  const others = cats.length - names.length;
  return `Shared ancestors: ${names.join(', ')}${others > 0 ? ` and ${others} more` : ''}.`;
}

function describeRooms(a: Cat, b: Cat): string | null {
  if (a.status !== 'house' || b.status !== 'house' || a.room === b.room) return null;
  return `They live apart, and cats only breed in the same room. ${a.name} is in ${placeOf(a)} and ${b.name} in ${placeOf(b)}.`;
}

function Couple({ a, b, nightly }: { a: Cat; b: Cat; nightly: number }) {
  const problem = whyNotPair(a, b);
  return (
    <header>
      <div className={styles.pictures}>
        <CatPicture cat={a} size={PICTURE_SIZE} isFramed />
        <CatPicture cat={b} size={PICTURE_SIZE} isFramed />
      </div>
      <h2>
        {a.name} and {b.name}
      </h2>
      <p className={styles.verdict} data-tone={problem ? 'bad' : 'good'}>
        {problem ? `${problem}.` : `They can have kittens: ${percent(nightly)} chance a night`}
      </p>
    </header>
  );
}

/** What kittens of two cats would be like. */
export function PairDetails({ a, b }: { a: Cat; b: Cat }) {
  const family = familyOf(useCats());
  const { stimulation, comfort } = useBreedingConditions();
  const { inbreeding, risk } = assessPair(a, b, { family, stimulation });
  const { disorder, defect } = birthRisk(inbreeding);
  const traits = inheritanceOf(a, b, stimulation, inbreeding);
  const apart = describeRooms(a, b);
  const nightly = nightlyChance(a, b, comfort);
  const kitten = forecastStats(a, b, stimulation).map(({ expected }) => expected);
  const list = (title: string, heirlooms: Heirloom[], isBad = false) => (
    <Traits title={title} traits={heirlooms} isBad={isBad} />
  );
  return (
    <>
      <Couple a={a} b={b} nightly={nightly} />
      <div className={styles.actions}>
        <MarkMenu cats={[a, b]} />
      </div>
      <StatRows
        rows={[
          { label: a.name, values: a.baseStats },
          { label: b.name, values: b.baseStats },
          { label: 'Kitten', values: kitten },
        ]}
      />
      <Facts
        facts={[
          ['Each night', percent(nightly)],
          ['Twins', percent(twinChance(a, b))],
          ['New disorder', percent(disorder)],
          ['New defect', percent(defect)],
          ['Inbred', describeInbreeding(inbreeding)],
        ]}
      />
      {apart !== null && <p className={styles.note}>{apart}</p>}
      <p>
        <span data-tone={riskTone(risk)}>{percent(risk)} risk of a new disorder or birth defect.</span>{' '}
        {describeAncestors(family, a, b)}
      </p>
      {list('Abilities a kitten may inherit', traits.abilities)}
      {list('Passives', traits.passives)}
      {list('Mutations', traits.mutations)}
      {list('Disorders', traits.disorders, true)}
      {list('Birth defects', traits.defects, true)}
      <div className={styles.room}>
        <RoomSelect />
        <RoomEffect />
      </div>
    </>
  );
}
