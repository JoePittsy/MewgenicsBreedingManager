import { useMemo } from 'react';
import { examineParty, type Outlook, type PartyCondition } from '../../core/adventure/condition';
import { isCleared } from '../../core/adventure/progress';
import { areaName } from '../../core/gameData/areas';
import type { Adventure as AdventureInfo } from '../../core/model/adventure';
import { capitalised } from '../../core/text';
import { type OpenSave, useSaveStore } from '../../state/saveStore';
import { useIsPhone } from '../../state/screen';
import { percent } from '../shared/format';
import { SplitPage } from '../shared/SplitPage';
import styles from './Adventure.module.css';
import { Advice } from './Advice';
import { MemberCard } from './MemberCard';
import { NobodyOut } from './NobodyOut';
import { Supplies } from './Supplies';

const OUTLOOKS: Record<Outlook, string> = {
  good: 'Your party is doing well',
  mixed: 'Your party is holding up',
  bad: 'Your party is in trouble',
};

/** Where the party is and how it is doing, in as few words as possible. */
function summarise(adventure: AdventureInfo, { members, health }: PartyCondition): string {
  const { area } = adventure;
  const place = isCleared(adventure) ? `${areaName(area)} cleared` : `in ${areaName(area)}`;
  const critical = members.filter(({ state }) => state === 'critical').length;
  const facts = [area && place, `${percent(health)} health`, critical > 0 && `${critical} of ${members.length} badly hurt`];
  return capitalised(facts.filter(Boolean).join(', '));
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
