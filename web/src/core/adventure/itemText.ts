/** The text of an item or a set, by what each part of it is. */
export interface ItemText {
  /** Plain gains and losses, such as "+1 Thorns". */
  bonuses: string[];
  /** What it does, a line for each effect. */
  effects: string[];
  /** Words for how the item itself behaves, such as "Fragile". */
  properties: string[];
}

const SENTENCE_END = /(?<=\.\)?) +(?=[A-Z\d+\-(])/;
const LIST = /, (?:and )?| and /;
/** An amount and up to three words, such as "+10% Crit Chance". */
const BONUS = /^(?:[+-]\d+%? [A-Za-z]+(?: [A-Za-z]+){0,2}|All Stats Up \d+)$/;
const PROPERTY =
  /^(?:Fragile|Brittle(?: when wet)?|Flammable|Melts in Water|Cursed|Parasite|Innate|Side Quest Item)$/;

/** Takes the text of an item apart, so that each part can look like what it is. */
export function splitItemText(text: string): ItemText {
  const split: ItemText = { bonuses: [], effects: [], properties: [] };
  /** Leaves a sentence whole unless it only lists bonuses and properties. */
  const sortOut = (sentence: string): boolean => {
    const parts = sentence.replace(/\.$/, '').split(LIST);
    if (!parts.every((part) => BONUS.test(part) || PROPERTY.test(part))) return false;
    for (const part of parts) (PROPERTY.test(part) ? split.properties : split.bonuses).push(part);
    return true;
  };
  for (const line of text.split('\n')) {
    const effect = line.split(SENTENCE_END).filter((sentence) => !sortOut(sentence));
    if (effect.join('')) split.effects.push(effect.join(' '));
  }
  return split;
}
