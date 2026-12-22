import { buildFamilyTree, findChildren } from '../family/familyTree';
import { Kinship } from '../genetics/kinship';
import type { Cat, CatRecord, CatStatus } from '../model/cat';
import type { Pedigree } from './pedigree';

interface Surroundings {
  /** Room of each cat in the house. */
  house: ReadonlyMap<number, string>;
  adventurers: ReadonlySet<number>;
  pedigree: Pedigree;
}

/** Dead cats can linger in the house list, so a death day takes priority over it. */
function findStatus({ key, deathDay }: CatRecord, { house, adventurers }: Surroundings): CatStatus {
  if (adventurers.has(key)) return 'adventure';
  return house.has(key) && deathDay === null ? 'house' : 'gone';
}

/** Combines each cat's own data with where it lives and who it is related to. */
export function placeCats(records: readonly CatRecord[], surroundings: Surroundings): Cat[] {
  const { house, pedigree } = surroundings;
  const keys = records.map((record) => record.key);
  const tree = buildFamilyTree(keys, pedigree.parents);
  const children = findChildren(tree);
  const kinship = new Kinship(tree);
  const keyAt = (position: number | undefined) => keys[position ?? -1] ?? null;

  return records.map((record, position) => {
    const status = findStatus(record, surroundings);
    return {
      ...record,
      status,
      room: status === 'house' ? (house.get(record.key) ?? '') : '',
      parents: [keyAt(tree.parentA[position]), keyAt(tree.parentB[position])],
      children: (children[position] ?? []).map((child) => keys[child] as number),
      generation: tree.generation[position] as number,
      inbreeding: kinship.inbreedingOf(position),
      isAccessible: status !== 'gone' && pedigree.accessible.has(record.key),
    };
  });
}
