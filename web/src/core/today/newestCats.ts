import { ageOf } from '../cats/age';
import type { Cat } from '../model/cat';
import { sumStats } from '../model/stats';

/** A kitten is a day old on the morning after it is born. */
const FIRST_MORNING = 1;

interface NewestCats {
  /** Whether these were born last night. If not, they are only the youngest there are. */
  isNew: boolean;
  /** Best stats first. */
  cats: readonly Cat[];
}

/** The kittens born last night or, after a quiet night, a few of the youngest cats. */
export function findNewestCats(cats: readonly Cat[], today: number, mostYoungest: number): NewestCats {
  const aged = cats.flatMap((cat) => {
    const age = cat.status === 'gone' ? null : ageOf(cat, today);
    return age === null ? [] : [{ cat, age }];
  });
  const born = aged.filter(({ cat, age }) => cat.generation > 0 && age <= FIRST_MORNING).map(({ cat }) => cat);
  if (born.length > 0) return { isNew: true, cats: born.sort((x, y) => sumStats(y.baseStats) - sumStats(x.baseStats)) };
  const youngest = aged.sort((x, y) => x.age - y.age).slice(0, mostYoungest);
  return { isNew: false, cats: youngest.map(({ cat }) => cat) };
}
