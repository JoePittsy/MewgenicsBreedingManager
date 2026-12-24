import type { WikiAbility } from '../../src/core/model/gameData';

/** An ability or a passive in the wiki's own tables. Any of these can be missing. */
export type WikiRow = Partial<Record<'id' | 'name' | 'image' | 'className' | 'mana' | 'upgradedMana', string | null>>;

const PLACEHOLDER = /placeholder/i;

const toFile = (name: string) => name.replaceAll('&#39;', "'").replaceAll(' ', '_');

/** The picture of an ability, if the wiki has one. Some are named after its page, and others after the ability itself. */
export function findPicture({ image, name }: WikiRow, files: ReadonlySet<string>): string | undefined {
  const names = [image ?? '', (image ?? '').replace(/ \([^)]*\)(?=\.)/, ''), `ABILITY ${name}.svg`];
  return names.map(toFile).find((file) => files.has(file) && !PLACEHOLDER.test(file));
}

/** What the wiki has on each of these abilities, by the game's id. A row can be about several. */
export function describeAbilities(ids: ReadonlySet<string>, rows: readonly WikiRow[], files: ReadonlySet<string>) {
  const found: Record<string, WikiAbility> = {};
  for (const row of rows) {
    const { id, className, mana, upgradedMana } = row;
    const info: WikiAbility = {
      className: className ?? '',
      mana: mana || undefined,
      upgradedMana: upgradedMana && upgradedMana !== mana ? upgradedMana : undefined,
      picture: findPicture(row, files),
    };
    for (const known of (id ?? '').split(/,\s*/).filter((one) => ids.has(one))) found[known] = info;
  }
  return found;
}
