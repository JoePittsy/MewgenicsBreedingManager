import type { ItemInfo, WikiItem } from '../model/gameData';
import { displayName } from '../cats/displayName';
import items from './items.json';
import wikiItems from './wikiItems.json';

const ITEMS: Record<string, ItemInfo> = items;
/** From the Mewgenics wiki, under CC BY-SA 4.0. */
const WIKI_ITEMS = wikiItems as Record<string, WikiItem>;
const PICTURES = 'https://mewgenics.wiki.gg/images/';

/** The game's files leave some numbers open: "Heal X HP". */
const OPEN_NUMBER = /\bX\b(?!\))/;

export const findWikiItem = (id: string): WikiItem | undefined => WIKI_ITEMS[id];

export const pictureAddress = (file: string) => PICTURES + encodeURIComponent(file);

export function describeItem(id: string): ItemInfo {
  const item = ITEMS[id] ?? { name: displayName(id), effect: '' };
  const wikiText = OPEN_NUMBER.test(item.effect) && findWikiItem(id)?.text.replaceAll('\n', ' ');
  return wikiText ? { ...item, effect: wikiText } : item;
}
