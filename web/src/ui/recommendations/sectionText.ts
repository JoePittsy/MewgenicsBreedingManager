import type { Action } from '../../core/recommendations/recommend';

interface SectionText {
  title: string;
  hint: string;
  /** Shown when no cat has this action. */
  empty: string;
}

export const SECTION_TEXT: Record<Action, SectionText> = {
  keep: {
    title: 'Keep for breeding',
    hint: 'Must-breed cats, exceptional breeders, cats with a 7 that few others have, and enough of your best cats of both sexes to keep about a third of the house breeding.',
    empty: 'No cats stand out for breeding.',
  },
  adventure: {
    title: 'Send on an adventure',
    hint: 'The best party, with a different class each, from cats that can still go. Keepers stay home.',
    empty: 'No cats can go on an adventure right now.',
  },
  donate: {
    title: 'Donate',
    hint: 'Cats with low stats that have little to offer kittens.',
    empty: 'No donation candidates.',
  },
  none: {
    title: 'No action',
    hint: 'Everyone else in the house.',
    empty: 'Every cat has a recommendation.',
  },
};

export const NO_CLASSES = "Party suggestions need class details from the game's files, which the web version can't read yet.";
