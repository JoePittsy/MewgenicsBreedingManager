import { useMemo } from 'react';
import { examineParty, type Outlook, type PartyCondition } from '../../core/adventure/condition';
import { findRouteTaken, isChoosingRoute } from '../../core/adventure/routes';
import { areaName } from '../../core/gameData/areas';
import type { Adventure as AdventureInfo } from '../../core/model/adventure';
import { capitalised } from '../../core/text';
import { type OpenSave, useSaveStore } from '../../state/saveStore';
import { useIsPhone } from '../../state/screen';
import { inWords, percent } from '../shared/format';
import { SplitPage } from '../shared/SplitPage';
import styles from './Adventure.module.css';
import { MemberCard } from './MemberCard';
import { NobodyOut } from './NobodyOut';
import { RouteChoice, RouteTaken } from './RouteChoice';
import { Supplies } from './Supplies';

const OUTLOOKS: Record<Outlook, string> = {
  good: 'Your party is doing well',
  mixed: 'Your party is holding up',
  bad: 'Your party is in trouble',
};

function whereabouts({ area, party }: AdventureInfo): string {
  if (!area) return 'You are';
  const hasCleared = party.some(({ areasCleared }) => areasCleared.includes(area));
  return hasCleared ? `You made it through ${areaName(area)}` : `You are in ${areaName(area)}`;
}

function describeHurt({ members }: PartyCondition): string {
  const count = members.filter(({ state }) => state === 'critical').length;
  if (count === 0) return 'Nobody is badly hurt.';
  if (count === members.length) return count === 1 ? 'Your only cat is badly hurt.' : 'Every cat is badly hurt.';
  return `${capitalised(inWords(count))} of ${inWords(members.length)} cats ${count === 1 ? 'is' : 'are'} badly hurt.`;
}

function UnderWay({ adventure, catsByKey }: { adventure: AdventureInfo; catsByKey: OpenSave['catsByKey'] }) {
  const party = useMemo(
    () => examineParty(adventure.party, catsByKey, adventure.lost.length),
    [adventure, catsByKey],
  );
  const isPhone = useIsPhone();
  const taken = findRouteTaken(adventure);
  const choice = isChoosingRoute(adventure) ? (
    <RouteChoice party={party} finishedWith={adventure.finishedWith} />
  ) : (
    taken && <RouteTaken route={taken} />
  );
  const side = (
    <>
      {!isPhone && choice}
      <Supplies adventure={adventure} />
    </>
  );
  return (
    <SplitPage side={side} sideLabel="The way ahead and what you carry">
      <header>
        <h1>{OUTLOOKS[party.outlook]}</h1>
        <p data-tone="quiet">
          {whereabouts(adventure)} with {percent(party.health)} of the party’s health left. {describeHurt(party)}
        </p>
      </header>
      {isPhone && choice}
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
