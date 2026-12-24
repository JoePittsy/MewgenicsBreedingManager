import type { Cat } from '../../core/model/cat';
import { NOT_CONNECTED, showCatOnPc, usePcOrders } from '../../state/pcOrders';
import { useIsPlaying, useSaveStore } from '../../state/saveStore';
import { Button } from '../shared/Button';

/** Only cats in the house of the paired PC can be shown there. */
const useIsOnPc = ({ status }: Cat) => useSaveStore((state) => state.isFromPc) && status === 'house';

/** Opens the cat's stats in the game itself, while it runs on the paired PC. */
export function SelectInGame({ cat }: { cat: Cat }) {
  const isOnPc = useIsOnPc(cat);
  const isPlaying = useIsPlaying();
  const isBusy = usePcOrders((state) => state.busy !== null);
  if (!isOnPc) return null;
  return (
    <Button disabled={!isPlaying || isBusy} onClick={() => void showCatOnPc(cat.key)}>
      Select in game
    </Button>
  );
}

/** Why the cat can't be selected, or couldn't be. When it works, the game shows it. */
export function SelectProblem({ cat }: { cat: Cat }) {
  const problem = usePcOrders(({ report }) => (report?.task === cat.key ? report.problem : null));
  const isOnPc = useIsOnPc(cat);
  const isPlaying = useIsPlaying();
  if (isOnPc && !isPlaying) return <p data-tone="quiet">{NOT_CONNECTED}</p>;
  return problem && <p role="alert" data-tone="bad">{problem}</p>;
}
