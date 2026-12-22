import { className } from '../gameData/classes';
import type { Cat } from '../model/cat';
import { type Trait, traitsOf } from './traits';

/** Building the text is the slow part of a search, so it is kept for as long as the cat is. */
const searchText = new WeakMap<Cat, string>();

function buildSearchText(cat: Cat): string {
  const traits = Object.values(traitsOf(cat)).flat() as Trait[];
  return [cat.name, className(cat.className), ...traits.map((trait) => trait.name)].join('\n').toLowerCase();
}

/** True when every word of the search appears somewhere in the cat's name, class or traits. */
export function matchesSearch(cat: Cat, words: readonly string[]): boolean {
  if (words.length === 0) return true;
  let text = searchText.get(cat);
  if (text === undefined) searchText.set(cat, (text = buildSearchText(cat)));
  return words.every((word) => text.includes(word));
}

export function toSearchWords(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}
