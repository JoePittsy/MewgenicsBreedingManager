import { useRecommendations } from '../../state/recommendations';
import { showRecommendations } from '../../state/viewStore';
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

export function AdventureTask() {
  const cats = useRecommendations().adventure.map(({ cat }) => cat);
  if (cats.length === 0) return null;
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
