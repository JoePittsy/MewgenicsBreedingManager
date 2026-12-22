/** Times reading the largest sample save. Run with `npm run bench`. */
import { buildFamilyTree } from '../src/core/family/familyTree';
import { decodeCat } from '../src/core/cat/decodeCat';
import { Kinship } from '../src/core/genetics/kinship';
import { NO_GAME_DATA } from '../src/core/model/gameData';
import { readPedigree } from '../src/core/save/pedigree';
import { SaveReader } from '../src/core/save/saveReader';
import { SqliteDatabase } from '../src/core/sqlite/database';
import { readSample } from '../tests/golden/samples';

const WARM_UP = 10;
const RUNS = 30;

function median(values: number[]): number {
  return values.sort((a, b) => a - b)[values.length >> 1] ?? NaN;
}

function time<T>(label: string, run: () => T): T {
  const firstStart = performance.now();
  let result = run();
  const first = performance.now() - firstStart;
  for (let i = 1; i < WARM_UP; i++) result = run();
  const samples = Array.from({ length: RUNS }, () => {
    const start = performance.now();
    run();
    return performance.now() - start;
  });
  console.log(`${label.padEnd(26)} first ${first.toFixed(1).padStart(6)} ms   median ${median(samples).toFixed(1).padStart(6)} ms`);
  return result;
}

const bytes = readSample('4000cats new.sav');
time('open a save', () => new SaveReader().read(bytes));

const reader = new SaveReader();
const versions = [bytes, readSample('4000cats.sav')];
let turn = 0;
time('live update', () => reader.read(versions[turn++ % 2] as Uint8Array));

console.log('\nStages of opening a save');

const blocks = time('read tables', () => {
  const rows: [number, Uint8Array][] = [];
  new SqliteDatabase(bytes).forEachRow('cats', (key, [, data]) => rows.push([key, data as Uint8Array]));
  return rows;
});
time('decode cats', () => blocks.map(([key, block]) => decodeCat(key, block, NO_GAME_DATA)));

const pedigreeBlock = new SqliteDatabase(bytes).readMap('files').get('pedigree') as Uint8Array;
const pedigree = time('read pedigree', () => readPedigree(pedigreeBlock));
const keys = blocks.map(([key]) => key);
const tree = time('build family tree', () => buildFamilyTree(keys, pedigree.parents));
time('inbreeding of every cat', () => {
  const kinship = new Kinship(tree);
  for (let cat = 0; cat < keys.length; cat++) kinship.inbreedingOf(cat);
});
