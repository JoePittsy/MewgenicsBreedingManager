import { GENDER_LETTERS } from '../../core/cats/labels';
import type { Cat } from '../../core/model/cat';

/** A cat's name and sex in a table. The name is a button, so that the row can be reached by keyboard. */
export function CatCell({ cat, onClick }: { cat: Cat; onClick(): void }) {
  return (
    <td>
      <button type="button" onClick={onClick}>
        {cat.name}
      </button>{' '}
      <span data-tone="quiet">{GENDER_LETTERS[cat.gender]}</span>
    </td>
  );
}
