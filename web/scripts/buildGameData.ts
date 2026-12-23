/**
 * Turns the game's text files into the data that the site ships with. After a game update:
 *   1. Open game-files.html on the site and choose the game's resources.gpak to get the zip.
 *   2. Run: npm run game-data -- path/to/mewgenics-game-text.zip
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { readAbilities } from './gameData/abilities';
import { readAreas, readInjuries } from './gameData/adventure';
import { readClasses } from './gameData/classes';
import { readFurniture } from './gameData/furniture';
import { readGameText } from './gameData/gameText';
import { parseGon } from './gameData/gon';
import { readItems } from './gameData/items';
import { readMutations } from './gameData/mutations';
import { readRoutes } from './gameData/routes';

const OUTPUT = new URL('../src/core/gameData/', import.meta.url);
/** Body parts whose mutations show on a cat, by file name. */
const BODY_PARTS = ['body', 'ears', 'eyebrows', 'eyes', 'head', 'legs', 'mouth', 'tail', 'texture'];

/** Files of abilities that any cat can learn. Each class has its own as well, and the rest are for items and enemies. */
const SHARED_ABILITIES = ['basic_attacks.gon', 'basic_movement.gon', 'event_abilities.gon', 'misc_abilities.gon'];

const [zipPath] = process.argv.slice(2);
if (!zipPath) throw new Error('Pass the path of the zip from game-files.html');
const files = unzipSync(readFileSync(zipPath));

function read(path: string): string {
  const bytes = files[path];
  if (!bytes) throw new Error(`${path} is missing from the zip`);
  return new TextDecoder().decode(bytes);
}

function readFolder(folder: string, isWanted: (path: string) => boolean = () => true) {
  const paths = Object.keys(files).filter((path) => path.startsWith(folder) && path.endsWith('.gon'));
  return paths.filter(isWanted).sort().map((path) => parseGon(read(path)));
}

/** One entry per line, so that a game update shows up as a readable change. */
function write(name: string, data: object): void {
  const lines = Object.entries(data).map(([key, value]) => {
    return `${Array.isArray(data) ? '' : `${JSON.stringify(key)}:`}${JSON.stringify(value)}`;
  });
  const [open, close] = Array.isArray(data) ? '[]' : '{}';
  writeFileSync(new URL(name, OUTPUT), `${open}\n${lines.join(',\n')}\n${close}\n`);
}

const findText = readGameText(read('data/text/combined.csv'));
const classes = readClasses(readFolder('data/classes/'), findText);
const classFiles = classes.map(({ id }) => `${id.toLowerCase()}_abilities.gon`);
const isForCats = (path: string) => SHARED_ABILITIES.concat(classFiles).some((name) => path.endsWith(`/${name}`));

write('classes.json', classes);
write('abilities.json', readAbilities(readFolder('data/abilities/', isForCats), findText));
write('passives.json', readAbilities(readFolder('data/passives/'), findText));
write('items.json', readItems(readFolder('data/items/'), findText));
write('injuries.json', readInjuries(parseGon(read('data/injuries.gon')), findText));
write('areas.json', readAreas(parseGon(read('data/chapter_id_enum.gon')), findText));
const readMap = (area: string) => parseGon(read(`data/maps/${area}.gon`));
write('routes.json', readRoutes(readMap, readFolder('data/characters/')));
write('furniture.json', readFurniture(parseGon(read('data/furniture_effects.gon')), findText));
for (const part of BODY_PARTS) {
  write(`mutations/${part}.json`, readMutations(parseGon(read(`data/mutations/${part}.gon`)), findText));
}
