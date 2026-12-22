import { type Heirloom, inheritanceOf } from '../../core/breeding/inheritance';
import { whyNotPair } from '../../core/breeding/match';
import { assessPair, type Conditions, type Pair } from '../../core/breeding/pair';
import { type Family, familyOf } from '../../core/family/family';
import { nightlyChance, twinChance } from '../../core/genetics/attraction';
import { birthRisk } from '../../core/genetics/birthRisk';
import { inbreedingLevel } from '../../core/cats/traitLevels';
import type { Cat } from '../../core/model/cat';
import { useBreedingConditions } from '../../state/breedingRoom';
import { useCats } from '../../state/visibleCats';
import { RoomSelect } from '../pairs/RoomSelect';
import { CatPicture } from '../shared/CatPicture';
import { Chips } from '../shared/Chips';
import { percent, riskTone } from '../shared/format';
import styles from './DetailsPanel.module.css';
import { PairStats } from './PairStats';
import { Traits } from './Traits';

const MOST_ANCESTORS = 6;
const PICTURE_SIZE = 56;

function describeAncestors(family: Family, a: Cat, b: Cat): string {
  const { cats } = family.sharedAncestors(a, b);
  if (cats.length === 0) return 'They share no known ancestors.';
  const names = cats.slice(0, MOST_ANCESTORS).map(({ name }) => name);
  const others = cats.length - names.length;
  return `They share ${names.join(', ')}${others > 0 ? ` and ${others} more` : ''}.`;
}

function listFacts({ a, b, inbreeding }: Pair, comfort: number): string[] {
  const { disorder, defect } = birthRisk(inbreeding);
  return [
    `Kittens per night: ${percent(nightlyChance(a, b, comfort))}`,
    `Twins: ${percent(twinChance(a, b))}`,
    `Inbred: ${percent(inbreeding)} (${inbreedingLevel(inbreeding)})`,
    `New disorder: ${percent(disorder)}`,
    `New birth defect: ${percent(defect)}`,
  ];
}

interface PairSummaryProps {
  pair: Pair;
  family: Family;
  conditions: Conditions;
}

function PairSummary({ pair, family, conditions }: PairSummaryProps) {
  const { a, b, risk } = pair;
  const problem = whyNotPair(a, b);
  return (
    <div>
      <header className={styles.parents}>
        <CatPicture cat={a} size={PICTURE_SIZE} />
        <CatPicture cat={b} size={PICTURE_SIZE} />
        <h2>
          {a.name} and {b.name}
        </h2>
      </header>
      <p className={styles.facts}>
        <span data-tone={problem ? 'bad' : 'good'}>{problem ?? 'They can have kittens'}.</span>{' '}
        <span data-tone={riskTone(risk)}>{percent(risk)} risk of a new disorder or birth defect.</span>{' '}
        {describeAncestors(family, a, b)}
      </p>
      <PairStats a={a} b={b} stimulation={conditions.stimulation} />
      <Chips title="Kittens" names={listFacts(pair, conditions.comfort)} />
    </div>
  );
}

/** What kittens of two cats would be like. */
export function PairDetails({ a, b }: { a: Cat; b: Cat }) {
  const cats = useCats();
  const conditions = useBreedingConditions();
  const family = familyOf(cats);
  const pair = assessPair(a, b, { family, stimulation: conditions.stimulation });
  const traits = inheritanceOf(a, b, conditions.stimulation, pair.inbreeding);
  const list = (title: string, heirlooms: Heirloom[], isBad = false) => (
    <Traits title={title} traits={heirlooms} isBad={isBad} />
  );
  return (
    <>
      <PairSummary pair={pair} family={family} conditions={conditions} />
      <div className={styles.traits}>
        <div className={styles.facts}>
          <RoomSelect />
        </div>
        {list('Abilities a kitten may inherit', traits.abilities)}
        {list('Passives', traits.passives)}
      </div>
      <div className={styles.traits}>
        {list('Mutations', traits.mutations)}
        {list('Disorders', traits.disorders, true)}
        {list('Birth defects', traits.defects, true)}
      </div>
    </>
  );
}
