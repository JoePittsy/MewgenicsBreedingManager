import { useState } from 'react';
import { type PartyMember, splitKeepers, suggestParty } from '../../core/adventure/party';
import type { Cat } from '../../core/model/cat';
import type { ClassInfo } from '../../core/model/gameData';
import { useGrader } from '../../state/grader';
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
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const suggest = () => {
    const mustBreed = new Set(rows.filter(({ note }) => note.marks.includes('mustBreed')).map(({ cat }) => cat.key));
    const { free, keepers } = splitKeepers(rows.map(({ cat }) => cat), ({ key }) => mustBreed.has(key), grader);
    setSuggestion({ party: suggestParty(free, classes), keepers });
  };
  return (
    <>
      <Button look="primary" title="Pick 4 cats from this list and a different class for each" onClick={suggest}>
        Suggest party
      </Button>
      {suggestion && <PartyDialog {...suggestion} onClose={() => setSuggestion(null)} />}
    </>
  );
}
