import { adviseHardPath } from '../../core/adventure/hardPath';
import { adviseHomeward } from '../../core/adventure/homeward';
import { isChoosingRoute } from '../../core/adventure/routes';
import type { Verdict } from '../../core/adventure/weighing';
import type { Cat } from '../../core/model/cat';
import { useGrader } from '../../state/grader';
import { useNotesStore } from '../../state/notesStore';
import { HardPath } from './HardPath';
import { Homeward } from './Homeward';
import type { Outing } from './riskReasons';
import { RouteChoice } from './RouteChoice';

/** Tells which cats would be a loss to the house: good ones that have yet to have kittens. */
function useIsKeeper(): (cat: Cat) => boolean {
  const grader = useGrader();
  const notes = useNotesStore((state) => state.notes);
  return (cat) =>
    cat.children.length === 0 && (grader.isExceptional(cat) || notes[cat.id]?.marks.includes('mustBreed') === true);
}

/** Leaves out reasons that the advice above it already gives, as long as both give the same answer. */
function withoutRepeats<Advice extends Verdict<string>>(advice: Advice, above: Verdict<string> | null): Advice {
  if (above?.isYes !== advice.isYes) return advice;
  return { ...advice, reasons: advice.reasons.filter(({ kind }) => !above.reasons.some((other) => other.kind === kind)) };
}

/** What to do next, in the order that it comes up: the hard path, then whether to go on, and which way. */
export function Advice({ party, adventure }: Outing) {
  const isKeeper = useIsKeeper();
  const hardPath = adviseHardPath(party, adventure, isKeeper);
  const homeward = adviseHomeward(party, adventure, isKeeper);
  const isChoosing = isChoosingRoute(adventure);
  // Being told which way to go already says to carry on.
  const showsHomeward = homeward && !(isChoosing && homeward.isYes);
  return (
    <>
      {hardPath && <HardPath advice={hardPath} party={party} adventure={adventure} />}
      {showsHomeward && <Homeward advice={withoutRepeats(homeward, hardPath)} party={party} adventure={adventure} />}
      {isChoosing && (
        <RouteChoice party={party} finishedWith={adventure.finishedWith} isFallback={homeward?.isYes === false} />
      )}
    </>
  );
}
