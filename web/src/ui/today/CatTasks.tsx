import { useLeaving } from '../../state/leaving';
import { showRecommendations } from '../../state/viewStore';
import { counted, listNames } from '../shared/format';
import { Task } from './Task';

export function DonateTask() {
  const cats = useLeaving().donate;
  if (cats.length === 0) return null;
  return (
    <Task
      title={`Donate ${counted(cats.length, 'cat', 'cats')}`}
      cats={cats}
      onOpen={() => showRecommendations('donate')}
    />
  );
}

export function AdventureTask() {
  const cats = useLeaving().adventure;
  if (cats.length === 0) return null;
  return (
    <Task
      title={`Send ${counted(cats.length, 'cat', 'cats')} on an adventure`}
      cats={cats}
      onOpen={() => showRecommendations('adventure')}
    >
      {listNames(cats.map(({ name }) => name))}
    </Task>
  );
}
