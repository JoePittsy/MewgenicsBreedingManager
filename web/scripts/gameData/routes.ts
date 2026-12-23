import type { RouteInfo } from '../../src/core/model/gameData';
import { blocksIn, type GonBlock, type GonValue, isBlock, textOf } from './gon';

/** The two ways through act 1. The game calls the way to the Boneyard the hard path. */
const ROUTES = [
  { id: 'caves', areas: ['sewers', 'caves'], isHard: false },
  { id: 'boneyard', areas: ['junkyard', 'boneyard'], isHard: true },
];

/** Enemies with no more than this go down to anything that hits them. */
const TINY_HEALTH = 2;
/** Enemies with at least this take a few turns to bring down. */
const TOUGH_HEALTH = 14;

const EMPTY: GonBlock = { fields: new Map(), comment: '' };

function part(block: GonBlock, name: string): GonBlock {
  const child = block.fields.get(name);
  return isBlock(child) ? child : EMPTY;
}

function list(value: GonValue | undefined): string[] {
  return (Array.isArray(value) ? value : [value]).filter((item) => typeof item === 'string');
}

/** What matters about one enemy when picking a route. */
function describeEnemy(enemy: GonBlock) {
  const properties = part(enemy, 'properties');
  const passives = part(enemy, 'passives');
  const amount = (field: string) => Number(textOf(properties, field) ?? 0);
  const health = amount('health') + amount('shield');
  const immunities = list(passives.fields.get('StatusImmunity'));
  return {
    undead: passives.fields.has('Undead'),
    tiny: health <= TINY_HEALTH,
    lasting: health >= TOUGH_HEALTH && !immunities.includes('Poison'),
    grounded: textOf(properties, 'flying') !== 'true',
  };
}

type Traits = ReturnType<typeof describeEnemy>;

/** Works out what share of the enemies on each route has each trait. */
export function readRoutes(readMap: (area: string) => GonBlock, characters: readonly GonBlock[]): RouteInfo[] {
  const known = new Map(characters.flatMap(blocksIn));
  return ROUTES.map(({ id, areas, isHard }) => {
    const names = areas.flatMap((area) => [...part(readMap(area), 'enemy_pools').fields.values()].flatMap(list));
    const enemies = names.flatMap((name) => known.get(name) ?? []).map(describeEnemy);
    const shareOf = (trait: keyof Traits) => {
      const count = enemies.filter((enemy) => enemy[trait]).length;
      return Number((count / enemies.length).toFixed(2));
    };
    return {
      id,
      areas,
      isHard,
      enemies: {
        undead: shareOf('undead'),
        tiny: shareOf('tiny'),
        lasting: shareOf('lasting'),
        grounded: shareOf('grounded'),
      },
    };
  });
}
