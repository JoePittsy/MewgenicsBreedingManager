const SENTENCE_END = /(?<=\.\)?) +(?=[A-Z\d+\-(])/;
const LIST = /, (?:and )?| and /;
/** An amount and up to three words, such as "+10% Crit Chance". */
const BONUS = /^(?:[+-]\d+%? [A-Za-z]+(?: [A-Za-z]+){0,2}|All Stats Up \d+)$/;

/** What an ability does, by what each part of its text is. */
export interface EffectText {
  /** Plain gains and losses, such as "+1 LCK". */
  bonuses: readonly string[];
  /** Everything else. */
  rest: string;
}

/** Takes the text of an ability apart, so that each part can look like what it is. */
export function splitEffect(text: string): EffectText {
  const bonuses: string[] = [];
  const rest = text.split(SENTENCE_END).filter((sentence) => {
    const parts = sentence.replace(/\.$/, '').split(LIST);
    if (!parts.every((part) => BONUS.test(part))) return true;
    bonuses.push(...parts);
    return false;
  });
  return { bonuses, rest: rest.join(' ') };
}
