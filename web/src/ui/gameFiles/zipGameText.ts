import { zipSync } from 'fflate';
import { isGameText } from '../../core/gpak/gameText';
import { listEntries, readEntry } from '../../core/gpak/gpak';

export interface GameTextZip {
  blob: Blob;
  fileCount: number;
}

/** Copies the text files out of `resources.gpak`, along with a list of everything else that is in it. */
export async function zipGameText(gpak: File): Promise<GameTextZip> {
  const entries = await listEntries(gpak);
  const wanted = entries.filter(isGameText);
  if (wanted.length === 0) throw new Error('No text files found in there');
  const list = entries.map(({ size, name }) => `${size}\t${name}`).join('\n');
  const files: Record<string, Uint8Array> = { '_manifest.tsv': new TextEncoder().encode(list) };
  for (const entry of wanted) files[entry.name] = await readEntry(gpak, entry);
  return { blob: new Blob([zipSync(files)], { type: 'application/zip' }), fileCount: wanted.length };
}
