import type { MutationInfo } from '../../src/core/model/gameData';
import type { FindText } from './gameText';
import { blocksIn, type GonBlock, textOf } from './gon';
import { describeBonuses, readStatBonuses } from './stats';

/** Ids below this are ordinary body parts, unless they are marked as a birth defect. */
const FIRST_MUTATION_ID = 300;
/** A missing body part. The game's files call it -2, which the save stores as an unsigned number. */
const MISSING_PART = -2;

function isDefect(block: GonBlock): boolean {
  return textOf(block, 'tag') === 'birth_defect';
}

/** Mutations are only named in comments, such as `Bunny Tail* (unused)`. */
function readName(comment: string): string {
  const name = comment.replace(/\s*\(.*|\*/g, '').trim();
  return name.replace(/(?<![\p{L}'])\p{L}/gu, (letter) => letter.toUpperCase());
}

function readMutation(block: GonBlock, text: string): MutationInfo {
  const stats = readStatBonuses(block);
  return {
    name: readName(block.comment),
    effect: [describeBonuses(block, stats), text].filter(Boolean).join('. '),
    stats: stats.some((amount) => amount !== 0) ? stats : null,
    isDefect: isDefect(block),
  };
}

/** Reads one body part's file, which is a single block of mutations by id. */
export function readMutations(file: GonBlock, findText: FindText): Record<number, MutationInfo> {
  const mutations = blocksIn(file).flatMap(([, part]) => blocksIn(part));
  const wanted = mutations.filter(
    ([id, block]) => Number(id) >= FIRST_MUTATION_ID || Number(id) === MISSING_PART || isDefect(block),
  );
  return Object.fromEntries(
    wanted.map(([id, block]) => [Number(id) >>> 0, readMutation(block, findText(textOf(block, 'desc')))]),
  );
}
