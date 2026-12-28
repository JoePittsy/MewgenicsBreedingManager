/**
 * Copies what the Mewgenics wiki has on each ability and passive: its class, its cost and the name of its picture. The
 * site ships with this rather than asking the wiki itself, because the wiki can turn a visitor's browser away as a robot.
 * Run after a game update:
 *   npm run wiki-abilities
 */
import abilities from '../src/core/gameData/abilities.json';
import passives from '../src/core/gameData/passives.json';
import { describeAbilities, type WikiRow } from './wiki/readAbilities';
import { writeData } from './writeData';

const API = 'https://mewgenics.wiki.gg/api.php';
/** The most that the wiki gives at once. */
const PAGE_SIZE = 500;
const PAUSE_MS = 300;
const SHARED_FIELDS = 'Name=name,ID=id,Image=image,Class=className';

async function ask<T>(question: Record<string, string>): Promise<T> {
  await new Promise((done) => setTimeout(done, PAUSE_MS));
  const response = await fetch(`${API}?${new URLSearchParams({ ...question, format: 'json', formatversion: '2' })}`);
  if (!response.ok) throw new Error(`The wiki answered with ${response.status}`);
  return (await response.json()) as T;
}

async function readRows(tables: string, fields: string): Promise<WikiRow[]> {
  const rows: WikiRow[] = [];
  while (rows.length % PAGE_SIZE === 0) {
    const question = { action: 'cargoquery', tables, fields, limit: String(PAGE_SIZE), offset: String(rows.length) };
    const { cargoquery } = await ask<{ cargoquery: { title: WikiRow }[] }>(question);
    if (cargoquery.length === 0) break;
    rows.push(...cargoquery.map(({ title }) => title));
  }
  return rows;
}

async function readFiles(): Promise<Set<string>> {
  const files = new Set<string>();
  let from: Record<string, string> | undefined = {};
  while (from) {
    const question = { action: 'query', list: 'allimages', aiprefix: 'ABILITY_', ailimit: String(PAGE_SIZE), aiprop: '', ...from };
    const answer: { query: { allimages: { name: string }[] }; continue?: Record<string, string> } = await ask(question);
    answer.query.allimages.forEach(({ name }) => files.add(name));
    from = answer.continue;
  }
  return files;
}

const files = await readFiles();
const activeRows = await readRows('ActiveAbilities', `${SHARED_FIELDS},ManaCost=mana,UpgradedManaCost=upgradedMana`);
const active = describeAbilities(new Set(Object.keys(abilities)), activeRows, files);
const passive = describeAbilities(new Set(Object.keys(passives)), await readRows('PassiveAbilities', SHARED_FIELDS), files);
writeData('wikiAbilities.json', active);
writeData('wikiPassives.json', passive);
for (const found of [active, passive]) {
  const entries = Object.values(found);
  process.stdout.write(`${entries.length} found, ${entries.filter(({ picture }) => !picture).length} without a picture\n`);
}
