import { MUTATIONS } from '../gameData/mutations';
import type { Mutation } from '../model/cat';

/** Names used by more than one body part, which always need the part spelled out. */
const SHARED_NAMES = findSharedNames(Object.values(MUTATIONS));

function findSharedNames(lists: Record<number, { name: string }>[]): Set<string> {
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const list of lists) {
    for (const name of new Set(Object.values(list).map((mutation) => mutation.name))) {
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

/** One mutation's name, for lists that are not about a certain cat. */
export function nameMutation({ name, group }: Mutation): string {
  return SHARED_NAMES.has(name) ? `${name} (${group})` : name;
}
