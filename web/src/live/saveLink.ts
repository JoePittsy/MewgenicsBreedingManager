/**
 * Steam's file server. Its links work without signing in and for any website, but they soon run out. Websites can't see
 * the name of the file.
 */
const STEAM_LINK = /https:\/\/[\w-]+\.steamusercontent\.com\/\S+/i;

/** Downloads a save from the link that Steam gives for it, which may have other text around it. */
export async function downloadSave(text: string): Promise<File> {
  const link = STEAM_LINK.exec(text)?.[0];
  if (!link) throw new Error('Not a save link. Copy the Download link on Steam.');
  const response = await fetch(link, { referrerPolicy: 'no-referrer' }).catch(() => {
    throw new Error("Couldn't reach Steam. Check your connection.");
  });
  if (!response.ok) throw new Error('This link has run out. Reload the Steam page and copy it again.');
  const savedAt = Date.parse(response.headers.get('Last-Modified') ?? '') || Date.now();
  return new File([await response.arrayBuffer()], 'Save from Steam', { lastModified: savedAt });
}
