/** Steam's file server. Its links work without signing in, and it lets any website read them. */
const STEAM_LINK = /https:\/\/[\w-]+\.steamusercontent\.com\/\S+/i;

/** The name in a download's headers, without the folders that Steam puts before it. */
function readName(headers: Headers): string {
  const [, name = ''] = /filename="?([^";]+)/i.exec(headers.get('Content-Disposition') ?? '') ?? [];
  return name.split(/[\\/]|%2F/i).at(-1) || 'Save from Steam';
}

/** Downloads a save from the link that Steam gives for it, which may have other text around it. */
export async function downloadSave(text: string): Promise<File> {
  const link = STEAM_LINK.exec(text)?.[0];
  if (!link) throw new Error('That is not a link to a save. Copy the Download link beside a save on Steam.');
  const response = await fetch(link, { referrerPolicy: 'no-referrer' }).catch(() => {
    throw new Error('Could not get the save from Steam. Check your connection and try again.');
  });
  if (!response.ok) throw new Error('Steam does not have this save any more. Copy its link again.');
  const savedAt = Date.parse(response.headers.get('Last-Modified') ?? '') || Date.now();
  return new File([await response.arrayBuffer()], readName(response.headers), { lastModified: savedAt });
}
