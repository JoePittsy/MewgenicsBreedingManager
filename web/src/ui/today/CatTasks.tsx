import { areaName } from '../../core/gameData/areas';
import type { Adventure } from '../../core/model/adventure';
import { useRecommendations } from '../../state/recommendations';
import { useSaveStore } from '../../state/saveStore';
import { showArea, showRecommendations } from '../../state/viewStore';
import { useCatsByKey } from '../shared/CatLinks';
import { counted, listNames } from '../shared/format';
import { Task } from './Task';

export function DonateTask() {
  const cats = useRecommendations().donate.map(({ cat }) => cat);
  if (cats.length === 0) return null;
  return (
    <Task
      title={`Donate ${counted(cats.length, 'cat', 'cats')}`}
      cats={cats}
      action={{ name: 'See who', onClick: () => showRecommendations('donate') }}
    />
  );
}

/** Shown first while a party is out, as that is what the player is busy with. */
export function PartyTask({ adventure: { party, area } }: { adventure: Adventure }) {
  const cats = useCatsByKey(party.map(({ key }) => key));
  const hasCleared = party.some(({ areasCleared }) => areasCleared.includes(area));
  return (
    <Task
      title="Your party is out"
      cats={cats}
      action={{ name: 'See party', isMain: true, onClick: () => showArea('adventure') }}
    >
      {area && `${hasCleared ? 'Through' : 'In'} ${areaName(area)}`}
    </Task>
  );
}

export function AdventureTask() {
  const isPartyOut = useSaveStore((state) => Boolean(state.open?.save.adventure));
  const cats = useRecommendations().adventure.map(({ cat }) => cat);
  if (isPartyOut || cats.length === 0) return null;
  return (
    <Task
      title={`Send ${counted(cats.length, 'cat', 'cats')} on an adventure`}
      cats={cats}
      action={{ name: 'See who', onClick: () => showRecommendations('adventure') }}
    >
      {listNames(cats.map(({ name }) => name))}
    </Task>
  );
}
