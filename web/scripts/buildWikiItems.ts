/**
 * Copies what the Mewgenics wiki says about each item, and the names of its pictures. The site ships with this rather
 * than asking the wiki itself, because the wiki can turn a visitor's browser away as a robot. Run after a game update:
 *   npm run wiki-items
 */
import items from '../src/core/gameData/items.json';
import type { WikiItem } from '../src/core/model/gameData';
import { describeRow, findPicture, matchRows, type WikiRow } from './wikiItems/readItems';
import { writeData } from './writeData';

const API = 'https://mewgenics.wiki.gg/api.php';
/** The most that the wiki gives at once. */
const PAGE_SIZE = 500;
const PAUSE_MS = 300;

async function ask<T>(question: Record<string, string>): Promise<T> {
  await new Promise((done) => setTimeout(done, PAUSE_MS));
  const response = await fetch(`${API}?${new URLSearchParams({ ...question, format: 'json', formatversion: '2' })}`);
  if (!response.ok) throw new Error(`The wiki answered with ${response.status}`);
  return (await response.json()) as T;
}

async function readRows(): Promise<WikiRow[]> {
  const rows: WikiRow[] = [];
  const fields = '_pageName=page,ID=id,Name=name,Description=text,Rarity=rarity,Slot=slot,Cursed=cursed';
  while (rows.length % PAGE_SIZE === 0) {
    const question = { action: 'cargoquery', tables: 'Items', fields, limit: String(PAGE_SIZE), offset: String(rows.length) };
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
    const question = { action: 'query', list: 'allimages', aiprefix: 'ITEM_', ailimit: String(PAGE_SIZE), aiprop: '', ...from };
    const answer: { query: { allimages: { name: string }[] }; continue?: Record<string, string> } = await ask(question);
    answer.query.allimages.forEach(({ name }) => files.add(name));
    from = answer.continue;
  }
  return files;
}

/** For the few pictures that have a name of their own: the first one on the item's page. */
async function findOnPage(page: string, files: ReadonlySet<string>): Promise<string | undefined> {
  const { parse } = await ask<{ parse: { images: string[] } }>({ action: 'parse', page, prop: 'images', section: '0' });
  return parse.images.find((file) => files.has(file));
}

const [rows, files] = [await readRows(), await readFiles()];
const found: Record<string, WikiItem> = {};
for (const [id, row] of matchRows(items, rows)) {
  found[id] = { ...describeRow(row), picture: findPicture(row, files) ?? (await findOnPage(row.page ?? '', files)) };
}
writeData('wikiItems.json', found);
const without = Object.entries(found).filter(([, { picture }]) => !picture);
process.stdout.write(`${Object.keys(found).length} of ${Object.keys(items).length} items, ${without.length} without a picture\n`);
