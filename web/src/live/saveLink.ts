/**
 * Steam's file server. Its links work without signing in and for any website, but they soon run out. Websites can't see
 * the name of the file.
 */
const STEAM_LINK = /https:\/\/[\w-]+\.steamusercontent\.com\/\S+/i;

/** Downloads a save from the link that Steam gives for it, which may have other text around it. */
export async function downloadSave(text: string): Promise<File> {
  const link = STEAM_LINK.exec(text)?.[0];
  if (!link) throw new Error('That is not a link to a save. Copy the Download link beside a save on Steam.');
  const response = await fetch(link, { referrerPolicy: 'no-referrer' }).catch(() => {
    throw new Error('Could not get the save from Steam. Check your connection and try again.');
  });
  if (!response.ok) throw new Error('This link has run out. Reload the page on Steam, copy the link again and paste it straight away.');
  const savedAt = Date.parse(response.headers.get('Last-Modified') ?? '') || Date.now();
  return new File([await response.arrayBuffer()], 'Save from Steam', { lastModified: savedAt });
}
