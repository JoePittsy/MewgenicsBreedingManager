import { areaName } from '../../core/gameData/areas';
import type { Adventure } from '../../core/model/adventure';
import { useRecommendations } from '../../state/recommendations';
import { useSaveStore } from '../../state/saveStore';
import { showArea, showRecommendations } from '../../state/viewStore';
import { useCatsByKey } from '../shared/CatLinks';
import { listNames } from '../shared/format';
import { Task } from './Task';

const countCats = (count: number) => `${count} ${count === 1 ? 'cat' : 'cats'}`;

export function DonateTask() {
  const cats = useRecommendations().donate.map(({ cat }) => cat);
  if (cats.length === 0) return null;
  return (
    <Task
      title={`Donate ${countCats(cats.length)}`}
      cats={cats}
      action={{ name: 'See who', onClick: () => showRecommendations('donate') }}
    >
      Low stats, and little to offer kittens.
    </Task>
  );
}

/** Shown first while a party is out, as that is what the player is busy with. */
export function PartyTask({ adventure: { party, area } }: { adventure: Adventure }) {
  const cats = useCatsByKey(party.map(({ key }) => key));
  const hasCleared = party.some(({ areasCleared }) => areasCleared.includes(area));
  return (
    <Task
      title="Your party is out on an adventure"
      cats={cats}
      action={{ name: 'See party', isMain: true, onClick: () => showArea('adventure') }}
    >
      {area && (hasCleared ? `They made it through ${areaName(area)}.` : `They are in ${areaName(area)}.`)}
    </Task>
  );
}

export function AdventureTask() {
  const isPartyOut = useSaveStore((state) => Boolean(state.open?.save.adventure));
  const cats = useRecommendations().adventure.map(({ cat }) => cat);
  if (isPartyOut || cats.length === 0) return null;
  return (
    <Task
      title={`Send ${countCats(cats.length)} on an adventure`}
      cats={cats}
      action={{ name: 'See who', onClick: () => showRecommendations('adventure') }}
    >
      {listNames(cats.map(({ name }) => name))} {cats.length === 1 ? 'is' : 'are'} your best party.
    </Task>
  );
}
