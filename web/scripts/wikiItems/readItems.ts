import type { ItemInfo, WikiItem } from '../../src/core/model/gameData';
import { capitalised } from '../../src/core/text';
import { plainText } from './plainText';

/** An item in the wiki's own table. Any of these can be missing. */
export type WikiRow = Partial<Record<'page' | 'id' | 'name' | 'text' | 'rarity' | 'slot', string | null>>;

/** Finds the row of each item by the game's id, as some names have several pages. Forms without a row share that of their name. */
export function matchRows(items: Record<string, ItemInfo>, rows: readonly WikiRow[]): Map<string, WikiRow> {
  const byId = new Map(rows.flatMap((row) => (row.id ?? '').split(/,\s*/).map((id) => [id, row] as const)));
  const byName = new Map(rows.map((row) => [row.name, row]));
  const matches = Object.entries(items).map(([id, { name }]) => {
    const namesake = byName.get(name);
    // What it says about another form need not be true of this one.
    return [id, byId.get(id) ?? (namesake && { ...namesake, text: '' })] as const;
  });
  return new Map(matches.filter((match): match is [string, WikiRow] => match[1] !== undefined));
}

export const toFile = (name: string) => `ITEM_${name.replaceAll(' ', '_')}.svg`;

/** The picture of an item, if one of those on the wiki is named after its page or after itself. */
export function findPicture({ page, name }: WikiRow, files: ReadonlySet<string>): string | undefined {
  return [page, name].map((title) => toFile(title ?? '')).find((file) => files.has(file));
}

export function describeRow({ text, rarity, slot }: WikiRow): Omit<WikiItem, 'picture'> {
  const facts = [rarity === 'No Rarity' ? '' : rarity, slot].filter(Boolean).join(', ');
  return { kind: capitalised(facts.toLowerCase()), text: plainText(text ?? '') };
}
