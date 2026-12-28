import { useState } from 'react';
import { type PartyMember, splitKeepers, suggestParty } from '../../core/adventure/party';
import type { Cat } from '../../core/model/cat';
import type { ClassInfo } from '../../core/model/gameData';
import { useGrader } from '../../state/grader';
import { useMarksAndPlan } from '../../state/recommendations';
import { PartyDialog } from '../dialogs/PartyDialog';
import { Button } from '../shared/Button';
import type { Row } from '../table/row';

interface SuggestPartyProps {
  rows: readonly Row[];
  classes: readonly ClassInfo[];
}

interface Suggestion {
  party: readonly PartyMember[];
  keepers: readonly Cat[];
}

/** Picks a party from the cats on show, so the search and filters narrow the choice. */
export function SuggestParty({ rows, classes }: SuggestPartyProps) {
  const grader = useGrader();
  const marks = useMarksAndPlan();
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const suggest = () => {
    const isNeeded = (cat: Cat) => marks.isMustBreed(cat) || Boolean(marks.isInPlan?.(cat));
    const { free, keepers } = splitKeepers(rows.map(({ cat }) => cat), isNeeded, grader);
    setSuggestion({ party: suggestParty(free, classes), keepers });
  };
  return (
    <>
      <Button look="primary" title="Best 4 from this list, one to a class" onClick={suggest}>
        Suggest a party
      </Button>
      {suggestion && <PartyDialog {...suggestion} onClose={() => setSuggestion(null)} />}
    </>
  );
}
