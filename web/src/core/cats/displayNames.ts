import names from './displayNames.json';

const SPECIAL_NAMES: Record<string, string> = names;
const known = new Map<string, string>();

function format(id: string): string {
  const special = SPECIAL_NAMES[id.toLowerCase().replace(/[^a-z0-9]/g, '')];
  if (special) return special;
  const spaced = id.replace(/(?<=[a-z])(?=[A-Z])/g, ' ').replace(/(?<=[A-Z])(?=[A-Z][a-z])/g, ' ');
  return spaced === spaced.toLowerCase() ? spaced.replace(/\b[a-z]/g, (letter) => letter.toUpperCase()) : spaced;
}

/** Turns the game's own name for an ability, such as `SlowAndSteady`, into one for people. */
export function displayName(id: string): string {
  let name = known.get(id);
  if (name === undefined) known.set(id, (name = format(id)));
  return name;
}

/** An upgraded ability is saved with a `2` on the end of its name. */
export function abilityName(id: string): string {
  return id.length > 1 && id.endsWith('2') ? `${displayName(id.slice(0, -1))}+` : displayName(id);
}

export function passiveName(id: string, tier: number): string {
  return tier > 1 ? `${displayName(id)}+` : displayName(id);
}
