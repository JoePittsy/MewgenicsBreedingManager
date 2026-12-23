import type { Strength } from '../../src/core/model/gameData';
import { blocksIn, type GonBlock, type GonValue, isBlock, textOf } from './gon';

const LINGERING = new Set(['Poison', 'Bleed', 'Burn']);
/** These only hit in a straight line, or the tiles that the cat itself moves to. */
const NARROW_SHAPES = new Set(['line', 'occupied_tiles']);

function childOf(block: GonBlock | undefined, name: string): GonBlock | undefined {
  const child = block?.fields.get(name);
  return isBlock(child) ? child : undefined;
}

/** An ability, then the one it is a variant of, and so on. */
function lineageOf(abilities: ReadonlyMap<string, GonBlock>, id: string): GonBlock[] {
  const block = abilities.get(id);
  if (!block) return [];
  const parent = textOf(block, 'variant_of');
  return [block, ...(parent && parent !== id ? lineageOf(abilities, parent) : [])];
}

/** The nearest value of a field, as a variant only lists what it changes. */
function inherited(lineage: readonly GonBlock[], part: string, field: string): GonValue | undefined {
  return lineage.map((block) => childOf(block, part)?.fields.get(field)).find((value) => value !== undefined);
}

function namesIn(value: GonValue | undefined): string[] {
  if (value === undefined) return [];
  if (typeof value === 'string') return [value];
  return Array.isArray(value) ? value.flatMap(namesIn) : [...value.fields.keys()];
}

/** Every block at any depth with this name. */
function findAll(block: GonBlock, name: string): GonBlock[] {
  return blocksIn(block).flatMap(([key, child]) => [...(key === name ? [child] : []), ...findAll(child, name)]);
}

function isWide(lineage: readonly GonBlock[]): boolean {
  const reach = Number(inherited(lineage, 'target', 'max_aoe') ?? 0);
  const shape = inherited(lineage, 'target', 'aoe_mode');
  return reach >= 1 && !(typeof shape === 'string' && NARROW_SHAPES.has(shape));
}

function activeStrengths(lineage: readonly GonBlock[]): Strength[] {
  const damage = inherited(lineage, 'damage_instance', 'damage');
  const effects = namesIn(inherited(lineage, 'damage_instance', 'effects'));
  const isHoly = namesIn(inherited(lineage, 'damage_instance', 'elements')).includes('Holy');
  const hurts = damage !== undefined && damage !== '0';
  return [
    ...(isHoly ? ['holy' as const] : []),
    ...(hurts && isWide(lineage) ? ['area' as const] : []),
    ...(effects.some((effect) => LINGERING.has(effect)) ? ['lingering' as const] : []),
    ...(effects.includes('ChangeTile') ? ['ground' as const] : []),
  ];
}

function passiveStrengths(block: GonBlock): Strength[] {
  const added = [...findAll(block, 'AddStatusToBasicAttack'), ...findAll(block, 'effects')].flatMap(namesIn);
  return added.some((effect) => LINGERING.has(effect)) ? ['lingering'] : [];
}

/** What an ability is good for, where that makes one route through the game suit a party better than another. */
export function readStrengths(abilities: ReadonlyMap<string, GonBlock>, id: string): Strength[] {
  const lineage = lineageOf(abilities, id);
  const [block] = lineage;
  return block && childOf(block, '1') ? passiveStrengths(block) : activeStrengths(lineage);
}
