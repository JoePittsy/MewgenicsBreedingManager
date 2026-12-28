import type { ReactNode } from 'react';
import { ageOf } from '../../core/cats/age';
import { GENDER_NAMES, placeOf } from '../../core/cats/labels';
import { personalityLevel } from '../../core/cats/traitLevels';
import { traitsOf } from '../../core/cats/traits';
import { className } from '../../core/gameData/classes';
import type { Cat } from '../../core/model/cat';
import { useKnownTags } from '../../state/knownTags';
import { useNotesStore } from '../../state/notesStore';
import { findPartners } from '../../state/pairsStore';
import { useSaveStore } from '../../state/saveStore';
import { showFamilyTree } from '../../state/viewStore';
import { EMPTY_NOTE } from '../../storage/notes';
import { Labels } from '../marks/Labels';
import { MarkMenu } from '../marks/MarkMenu';
import { Button } from '../shared/Button';
import { CatPicture } from '../shared/CatPicture';
import { describeInbreeding } from '../shared/format';
import { Abilities } from './Abilities';
import styles from './Details.module.css';
import { Facts } from './Facts';
import { Family } from './Family';
import { SelectInGame, SelectProblem } from './SelectInGame';
import { StatRows } from './StatRows';
import { Traits } from './Traits';
import { Verdict } from './Verdict';

const PICTURE_SIZE = 140;

function Who({ cat }: { cat: Cat }) {
  const today = useSaveStore((state) => state.open?.save.day ?? 0);
  const age = ageOf(cat, today);
  const facts = [GENDER_NAMES[cat.gender], age !== null && `age ${age}`, placeOf(cat)];
  return (
    <header className={styles.who}>
      <CatPicture cat={cat} size={PICTURE_SIZE} isFramed />
      <div>
        <h2>{cat.name}</h2>
        <p className={styles.quiet}>{facts.filter(Boolean).join(', ')}</p>
        <Verdict cat={cat} />
      </div>
    </header>
  );
}

function Actions({ cat }: { cat: Cat }) {
  const note = useNotesStore((state) => state.notes[cat.id] ?? EMPTY_NOTE);
  const tags = new Map(useKnownTags().map((tag) => [tag.id, tag]));
  return (
    <>
      <div className={styles.actions}>
        {cat.status !== 'gone' && (
          <Button look="primary" onClick={() => findPartners(cat.key)}>
            Find a partner
          </Button>
        )}
        <Button onClick={() => showFamilyTree(cat.key)}>Family tree</Button>
        <SelectInGame cat={cat} />
        <MarkMenu cats={[cat]} />
      </div>
      <SelectProblem cat={cat} />
      <div className={styles.labels}>
        <Labels note={note} tags={tags} isFull />
      </div>
    </>
  );
}

function CatStats({ cat }: { cat: Cat }) {
  const hasChanged = cat.totalStats.some((total, i) => total !== cat.baseStats[i]);
  const born = { label: 'At birth', values: cat.baseStats };
  return <StatRows rows={hasChanged ? [born, { label: 'Now', values: cat.totalStats }] : [born]} />;
}

function listFacts(cat: Cat): [string, string][] {
  return [
    ['Aggression', personalityLevel(cat.aggression)],
    ['Libido', personalityLevel(cat.libido)],
    ['Inbred', describeInbreeding(cat.inbreeding)],
    ['Sexuality', cat.sexuality],
    ['Class', className(cat.className)],
    ['Generation', cat.generation === 0 ? 'stray' : String(cat.generation)],
  ];
}

/** Everything known about one cat. A page can add something of its own below the stats. */
export function CatDetails({ cat, children }: { cat: Cat; children?: ReactNode }) {
  const { abilities, passives, disorders, mutations, defects } = traitsOf(cat);
  return (
    <>
      <Who cat={cat} />
      <Actions cat={cat} />
      <CatStats cat={cat} />
      {children}
      <Facts facts={listFacts(cat)} />
      <Abilities title="Abilities" abilities={abilities} />
      <Abilities title="Passives" abilities={passives} />
      <Traits title="Disorders" traits={disorders} isBad />
      <Traits title="Mutations" traits={mutations} />
      <Traits title="Birth defects" traits={defects} isBad />
      <Family cat={cat} />
    </>
  );
}
