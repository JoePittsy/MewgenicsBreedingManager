import { folderSource } from './folderSource';
import { type SaveSource, uploadSource } from './saveSource';

/** Chromium only, so it is missing from the standard types. */
interface HandleItem extends DataTransferItem {
  getAsFileSystemHandle?(): Promise<FileSystemHandle | null>;
}

export interface Dropped {
  source: SaveSource;
  /** Set when a folder was dropped, so that desktop app settings can be looked for in it. */
  folder: FileSystemDirectoryEntry | null;
}

/** Chromium can follow a single dropped file. Other browsers only see it as it was when dropped. */
async function fileSource(file: File, handle: Promise<FileSystemHandle | null> | undefined): Promise<SaveSource> {
  const live = await handle?.catch(() => null);
  if (live?.kind !== 'file') return uploadSource(file);
  const list = async () => [{ path: file.name, file: await (live as FileSystemFileHandle).getFile() }];
  return { isLive: true, list };
}

/**
 * Turns whatever was dropped on the page into a source of saves.
 * Browsers clear the drop as soon as the event ends, so nothing may be awaited before reading it.
 */
export function readDrop(transfer: DataTransfer): Promise<Dropped> | null {
  const item: HandleItem | undefined = [...transfer.items].find(({ kind }) => kind === 'file');
  const entry = item?.webkitGetAsEntry();
  if (!item || !entry) return null;
  if (entry.isDirectory) {
    const folder = entry as FileSystemDirectoryEntry;
    return Promise.resolve({ source: folderSource(folder), folder });
  }
  const file = item.getAsFile();
  // Never ask for a handle to a folder: Chrome answers with a blocking warning about system files.
  const handle = item.getAsFileSystemHandle?.();
  return file && fileSource(file, handle).then((source) => ({ source, folder: null }));
}
