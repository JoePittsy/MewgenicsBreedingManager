import type { Pair } from '../../core/breeding/pair';
import { roomName } from '../../core/cats/labels';
import type { Cat } from '../../core/model/cat';
import type { BreedingMarks } from '../../core/recommendations/keepers';

function describeLove(a: Cat, b: Cat): string[] {
  if (a.loverKey === b.key && b.loverKey === a.key) return ['In love'];
  const isTaken = (cat: Cat, other: Cat) => cat.loverKey !== null && cat.loverKey !== other.key;
  if (isTaken(a, b) && isTaken(b, a)) return ['Both love others'];
  return [[a, b] as const, [b, a] as const].flatMap(([cat, other]) => {
    if (cat.loverKey === null) return [];
    return [isTaken(cat, other) ? `${cat.name} loves another` : `${cat.name} loves ${other.name}`];
  });
}

/** What else to know before putting two cats together. */
export function pairNotes({ a, b }: Pair, { isMustBreed }: BreedingMarks): string {
  const wanted = [a, b].filter(isMustBreed).map((cat) => `${cat.name} must breed`);
  return [...wanted, ...describeLove(a, b)].join(', ');
}

export function pairRooms(a: Cat, b: Cat): string {
  const rooms = [a, b].map((cat) => (cat.status === 'adventure' ? 'Away' : roomName(cat.room)));
  return rooms[0] === rooms[1] ? (rooms[0] ?? '') : rooms.join(' / ');
}
