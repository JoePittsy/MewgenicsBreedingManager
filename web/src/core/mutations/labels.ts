import type { Mutation } from '../model/cat';
import names from './names.json';

/** Names used by more than one body part, which always need the part spelled out. */
const SHARED_NAMES = findSharedNames(Object.values(names));

function findSharedNames(sections: Record<string, string>[]): Set<string> {
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const section of sections) {
    for (const name of new Set(Object.values(section))) {
      if (seen.has(name)) shared.add(name);
      seen.add(name);
    }
  }
  return shared;
}

/** Labels for a cat's mutations, naming the body part where the name alone is ambiguous. */
export function labelMutations(mutations: readonly Mutation[]): string[] {
  return mutations.map(({ name, slots }) => {
    const isRepeated = mutations.filter((other) => other.name === name).length > 1;
    return isRepeated || SHARED_NAMES.has(name) ? `${name} (${slots.join(' / ')})` : name;
  });
}
