import { useRecommendations } from '../../state/recommendations';
import { showRecommendations } from '../../state/viewStore';
import { useCats } from '../../state/visibleCats';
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

export function AdventureTask() {
  const isPartyOut = useCats().some(({ status }) => status === 'adventure');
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
