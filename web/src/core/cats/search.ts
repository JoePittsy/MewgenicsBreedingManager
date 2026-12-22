import type { Cat } from '../model/cat';
import { displayName } from './displayNames';

/** Building the text is the slow part of a search, so it is kept for as long as the cat is. */
const searchText = new WeakMap<Cat, string>();

function buildSearchText(cat: Cat): string {
  const traits = [...cat.abilities, ...cat.passives, ...cat.disorders];
  const mutations = [...cat.mutations, ...cat.defects].map((mutation) => mutation.name);
  return [cat.name, cat.className, ...traits, ...traits.map(displayName), ...mutations].join('\n').toLowerCase();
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
