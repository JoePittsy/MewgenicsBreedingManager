/* Helpers for reading data that may have been written by hand, or by another version of the site. */

export type Json = Record<string, unknown>;

export function asObject(value: unknown): Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {};
}

export function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function asText(value: unknown, fallback: string): string {
  return typeof value === 'string' && value !== '' ? value : fallback;
}

export function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** The value if it is one of the options, or else the first option. */
export function asOption<T extends string>(value: unknown, options: readonly [T, ...T[]] | readonly T[]): T {
  return options.includes(value as T) ? (value as T) : (options[0] as T);
}

/** Copies the numbers that `defaults` has, at any depth, and uses the default for any that are missing. */
export function readNumbers<T extends object>(value: unknown, defaults: T): T {
  const source = asObject(value);
  const entries = Object.entries(defaults).map(([key, fallback]) => {
    const found = source[key];
    return [key, typeof fallback === 'object' ? readNumbers(found, fallback as object) : isNumber(found) ? found : fallback];
  });
  return Object.fromEntries(entries) as T;
}

/** The entries of an object whose values pass the test. */
export function readEntries<T>(value: unknown, isValid: (item: unknown) => item is T): Record<string, T> {
  return Object.fromEntries(Object.entries(asObject(value)).filter((entry): entry is [string, T] => isValid(entry[1])));
}
