/** Looks up the English text for one of the game's text keys. */
export type FindText = (key: string | undefined) => string;

/** Splits a CSV file into rows. Cells in quotes may hold commas, line breaks and doubled quotes. */
function* readCsv(source: string): Generator<string[]> {
  let row: string[] = [];
  for (const [, quoted, plain, end] of source.matchAll(/(?:"((?:[^"]|"")*)"|([^,\r\n]*))(,|\r?\n|$)/g)) {
    row.push(quoted?.replaceAll('""', '"') ?? plain ?? '');
    if (end === ',') continue;
    yield row;
    row = [];
  }
}

/** Small pictures in the game's text, and the words to show in their place. */
const PICTURES: Record<string, string> = {
  str: 'STR',
  dex: 'DEX',
  con: 'CON',
  int: 'INT',
  spd: 'SPD',
  cha: 'CHA',
  lck: 'LCK',
  divineshield: 'Holy Shield',
};

function namePicture(id: string): string {
  return PICTURES[id] ?? id.charAt(0).toUpperCase() + id.slice(1);
}

const ENTITIES: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Turns the game's formatted text into plain text. */
function toPlainText(text: string): string {
  return text
    .replace(/\[img:([^\]]+)\]/g, (_, id: string) => namePicture(id))
    .replace(/\[\/?[a-z]+(?::[^\]]*)?\]/g, '')
    .replace(/\{(?:v\d|aux)\}/g, 'X') // A number that only the game can fill in.
    .replace(/&([a-z]+);/g, (whole, name: string) => ENTITIES[name] ?? whole)
    .replace(/\u200b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Reads the game's text table, which has a key and then a column for each language. */
export function readGameText(csv: string): FindText {
  const [header = [], ...rows] = readCsv(csv.replace(/^\ufeff/, ''));
  const english = header.indexOf('en');
  if (english < 0) throw new Error('The text table has no English column');
  const texts = new Map(rows.map((row) => [row[0], row[english] ?? '']));
  const find: FindText = (key) => {
    const text = texts.get(key);
    // Some entries only point at another one, as `[OTHER_KEY]`.
    const target = text?.match(/^\[([A-Z0-9_]+)\]$/)?.[1];
    return target && target !== key ? find(target) : toPlainText(text ?? '');
  };
  return find;
}
