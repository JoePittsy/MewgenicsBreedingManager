/** iPhones only give a link that was copied from the Share menu as the first of these, and other text as the second. */
const TYPES = ['text/uri-list', 'text/plain'];

/** The links and text that the player has copied. Browsers allow a single read for each tap, so this gets everything at once. */
export async function readClipboard(): Promise<string> {
  try {
    const items = await navigator.clipboard.read();
    const texts = items.flatMap((item) =>
      TYPES.filter((type) => item.types.includes(type)).map(async (type) => (await item.getType(type)).text()),
    );
    return (await Promise.all(texts)).join(' ');
  } catch {
    throw new Error('Your browser did not let us paste. Try again, or choose a save file instead.');
  }
}
