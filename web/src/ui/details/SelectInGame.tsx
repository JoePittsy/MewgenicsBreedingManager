import type { Cat } from '../../core/model/cat';
import { showCatOnPc, usePcOrders } from '../../state/pcOrders';
import { useIsPlaying } from '../../state/saveStore';
import { Button } from '../shared/Button';

/** Opens the cat's stats in the game itself, while it runs on the paired PC. */
export function SelectInGame({ cat }: { cat: Cat }) {
  const isPlaying = useIsPlaying();
  const isBusy = usePcOrders((state) => state.busy !== null);
  if (!isPlaying || cat.status !== 'house') return null;
  return (
    <Button disabled={isBusy} onClick={() => void showCatOnPc(cat.key)}>
      Select in game
    </Button>
  );
}

/** Why the cat couldn't be selected. When it works, the game shows it. */
export function SelectProblem({ cat }: { cat: Cat }) {
  const problem = usePcOrders(({ report }) => (report?.task === cat.key ? report.problem : null));
  return problem && <p role="alert" data-tone="bad">{problem}</p>;
}
