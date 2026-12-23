import { useMemo } from 'react';
import { examineParty, type Outlook, type PartyCondition } from '../../core/adventure/condition';
import { adviseHomeward } from '../../core/adventure/homeward';
import { isChoosingRoute } from '../../core/adventure/routes';
import { areaName } from '../../core/gameData/areas';
import type { Adventure as AdventureInfo } from '../../core/model/adventure';
import { capitalised } from '../../core/text';
import type { Cat } from '../../core/model/cat';
import { useGrader } from '../../state/grader';
import { useNotesStore } from '../../state/notesStore';
import { type OpenSave, useSaveStore } from '../../state/saveStore';
import { useIsPhone } from '../../state/screen';
import { percent } from '../shared/format';
import { SplitPage } from '../shared/SplitPage';
import styles from './Adventure.module.css';
import { Homeward } from './Homeward';
import { MemberCard } from './MemberCard';
import { NobodyOut } from './NobodyOut';
import { RouteChoice } from './RouteChoice';
import { Supplies } from './Supplies';

const OUTLOOKS: Record<Outlook, string> = {
  good: 'Your party is doing well',
  mixed: 'Your party is holding up',
  bad: 'Your party is in trouble',
};

/** Where the party is and how it is doing, in as few words as possible. */
function summarise({ area, party }: AdventureInfo, { members, health }: PartyCondition): string {
  const hasCleared = party.some(({ areasCleared }) => areasCleared.includes(area));
  const place = hasCleared ? `${areaName(area)} cleared` : `in ${areaName(area)}`;
  const critical = members.filter(({ state }) => state === 'critical').length;
  const facts = [area && place, `${percent(health)} health`, critical > 0 && `${critical} of ${members.length} badly hurt`];
  return capitalised(facts.filter(Boolean).join(', '));
}

/** Tells which cats would be a loss to the house: good ones that have yet to have kittens. */
function useIsKeeper(): (cat: Cat) => boolean {
  const grader = useGrader();
  const notes = useNotesStore((state) => state.notes);
  return (cat) =>
    cat.children.length === 0 && (grader.isExceptional(cat) || notes[cat.id]?.marks.includes('mustBreed') === true);
}

/** Which way to go for a party at the crossroads, and whether to go on at all for one that is past it. */
function Advice({ adventure, party }: { adventure: AdventureInfo; party: PartyCondition }) {
  const isKeeper = useIsKeeper();
  if (isChoosingRoute(adventure)) return <RouteChoice party={party} finishedWith={adventure.finishedWith} />;
  const advice = adviseHomeward(party, adventure, isKeeper);
  return advice && <Homeward advice={advice} party={party} adventure={adventure} />;
}

function UnderWay({ adventure, catsByKey }: { adventure: AdventureInfo; catsByKey: OpenSave['catsByKey'] }) {
  const party = useMemo(
    () => examineParty(adventure.party, catsByKey, adventure.lost.length),
    [adventure, catsByKey],
  );
  const isPhone = useIsPhone();
  const advice = <Advice adventure={adventure} party={party} />;
  const side = (
    <>
      {!isPhone && advice}
      <Supplies adventure={adventure} />
    </>
  );
  return (
    <SplitPage side={side} sideLabel="The way ahead and what you carry">
      <header>
        <h1>{OUTLOOKS[party.outlook]}</h1>
        <p data-tone="quiet">{summarise(adventure, party)}</p>
      </header>
      {isPhone && advice}
      <ul className={styles.party}>
        {party.members.map((member) => (
          <MemberCard key={member.cat.key} {...member} />
        ))}
      </ul>
    </SplitPage>
  );
}

/** How the adventure in progress is going. Shows nothing about what is still to come. */
export default function Adventure() {
  const open = useSaveStore((state) => state.open);
  if (!open?.save.adventure) return <NobodyOut />;
  return <UnderWay adventure={open.save.adventure} catsByKey={open.catsByKey} />;
}
