/** A value in one of the game's `.gon` files. */
export type GonValue = string | GonValue[] | GonBlock;

export interface GonBlock {
  fields: Map<string, GonValue>;
  /** The first comment directly inside the block. Mutations are only named there. */
  comment: string;
}

interface Token {
  kind: 'text' | 'comment' | '{' | '}' | '[' | ']';
  text: string;
}

/** Block comment, line comment, quoted text, bracket or bare word. Commas, colons and equals signs only separate. */
const TOKEN = /\/\*[^]*?\*\/|\/\/([^\n]*)|"((?:[^"\\]|\\.)*)"|([{}[\]])|((?:(?!\/[/*])[^\s{}[\],:="])+)/g;

function* tokenise(source: string): Generator<Token, undefined> {
  for (const [, comment, quoted, bracket, word] of source.matchAll(TOKEN)) {
    if (comment !== undefined) yield { kind: 'comment', text: comment.trim() };
    else if (bracket !== undefined) yield { kind: bracket as '{', text: bracket };
    else if (quoted !== undefined || word !== undefined) yield { kind: 'text', text: quoted ?? word ?? '' };
  }
  return undefined;
}

function readValue(token: Token, tokens: Iterator<Token>): GonValue {
  if (token.kind === '{') return readBlock(tokens);
  if (token.kind === '[') return readList(tokens);
  return token.text;
}

function readList(tokens: Iterator<Token>): GonValue[] {
  const items: GonValue[] = [];
  for (let next = tokens.next(); !next.done && next.value.kind !== ']'; next = tokens.next()) {
    if (next.value.kind !== 'comment') items.push(readValue(next.value, tokens));
  }
  return items;
}

/** Reads names and values up to the closing bracket. The first of two fields with one name is kept. */
function readBlock(tokens: Iterator<Token>): GonBlock {
  const block: GonBlock = { fields: new Map(), comment: '' };
  let name: string | null = null;
  for (let next = tokens.next(); !next.done && next.value.kind !== '}'; next = tokens.next()) {
    const token = next.value;
    if (token.kind === 'comment') {
      block.comment ||= token.text;
    } else if (name === null) {
      name = token.text;
    } else {
      const value = readValue(token, tokens);
      if (!block.fields.has(name)) block.fields.set(name, value);
      name = null;
    }
  }
  return block;
}

export function parseGon(source: string): GonBlock {
  return readBlock(tokenise(source));
}

export function isBlock(value: GonValue | undefined): value is GonBlock {
  return typeof value === 'object' && !Array.isArray(value);
}

/** The blocks directly inside another one, by name. */
export function blocksIn(block: GonBlock): [string, GonBlock][] {
  return [...block.fields].filter((field): field is [string, GonBlock] => isBlock(field[1]));
}

export function textOf(block: GonBlock, field: string): string | undefined {
  const value = block.fields.get(field);
  return typeof value === 'string' ? value : undefined;
}
