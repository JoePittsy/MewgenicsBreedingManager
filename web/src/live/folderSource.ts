import { byLastPlayed, type SaveFile, type SaveSource } from './saveSource';

/** Enough to reach `Mewgenics/<player>/saves/` from the top folder. */
const MAX_DEPTH = 2;
/** The game keeps its saves directly in this folder, so anything deeper is a backup. */
const SAVES_FOLDER = 'saves';

function listEntries(folder: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = folder.createReader();
  const entries: FileSystemEntry[] = [];
  return new Promise((resolve, reject) => {
    // Browsers hand over large folders in batches, ending with an empty one.
    const readBatch = () =>
      reader.readEntries((batch) => {
        if (batch.length === 0) return resolve(entries);
        entries.push(...batch);
        readBatch();
      }, reject);
    readBatch();
  });
}

function openFile(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => entry.file(resolve, reject));
}

function isFolder(entry: FileSystemEntry): entry is FileSystemDirectoryEntry {
  return entry.isDirectory;
}

/** Finds files with an accepted ending in the game's folder, whichever level was dropped. */
export async function findFiles(folder: FileSystemDirectoryEntry, endings: readonly string[], depth = 0): Promise<SaveFile[]> {
  const entries = await listEntries(folder);
  const wanted = entries.filter((entry) => entry.isFile && endings.some((ending) => entry.name.endsWith(ending)));
  const files = await Promise.all(
    wanted.map(async (entry) => ({ path: entry.fullPath, file: await openFile(entry as FileSystemFileEntry) })),
  );
  if (depth === MAX_DEPTH || folder.name === SAVES_FOLDER) return files;
  const nested = await Promise.all(entries.filter(isFolder).map((child) => findFiles(child, endings, depth + 1)));
  return files.concat(...nested);
}

/** A dropped folder. Listing it again picks up every change, even a file the game has replaced. */
export function folderSource(folder: FileSystemDirectoryEntry): SaveSource {
  return {
    isLive: true,
    list: async () => (await findFiles(folder, ['.sav'])).sort(byLastPlayed),
  };
}
