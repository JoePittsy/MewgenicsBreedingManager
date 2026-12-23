import { writeFileSync } from 'node:fs';

const OUTPUT = new URL('../src/core/gameData/', import.meta.url);

/** Writes data that the site ships with. One entry per line, so that an update shows up as a readable change. */
export function writeData(name: string, data: object): void {
  const lines = Object.entries(data).map(([key, value]) => {
    return `${Array.isArray(data) ? '' : `${JSON.stringify(key)}:`}${JSON.stringify(value)}`;
  });
  const [open, close] = Array.isArray(data) ? '[]' : '{}';
  writeFileSync(new URL(name, OUTPUT), `${open}\n${lines.join(',\n')}\n${close}\n`);
}
