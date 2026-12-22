import { isCompleteDatabase } from '../core/sqlite/database';
import type { SaveFile, SaveSource } from './saveSource';

const CHECK_EVERY_MS = 1_000;
/** How long a changed file must stay the same before it is read, so a save in progress is left alone. */
const SETTLE_MS = 250;

export interface SaveWatcher {
  /** Called with the full contents each time the chosen save changes. */
  onChange(bytes: Uint8Array<ArrayBuffer>, save: SaveFile): void;
  /** Called with every save found, whenever that list changes. */
  onList(saves: SaveFile[]): void;
  /** Called when the files stop being reachable, and with null once they are back. */
  onProblem(problem: string | null): void;
  /** Path of the save to follow, or null for the one played last. */
  chosenPath(): string | null;
}

function versionOf({ path, file }: SaveFile): string {
  return `${path}|${file.lastModified}|${file.size}`;
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish);
  });
}

function untilVisible(signal: AbortSignal): Promise<void> {
  if (!document.hidden || signal.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const check = () => {
      if (document.hidden && !signal.aborted) return;
      document.removeEventListener('visibilitychange', check);
      signal.removeEventListener('abort', check);
      resolve();
    };
    document.addEventListener('visibilitychange', check);
    signal.addEventListener('abort', check);
  });
}

/** The browser's own errors are too technical to show, and all mean that the files can't be reached. */
function describe(error: unknown): string {
  if (error instanceof DOMException) return "Your save can't be found or opened right now";
  return error instanceof Error ? error.message : String(error);
}

/**
 * Follows a save until `signal` is aborted. Only file dates and sizes are checked each time.
 * The file itself is opened once per change, as briefly as possible, to stay out of the game's way.
 */
export async function watchSave(source: SaveSource, watcher: SaveWatcher, signal: AbortSignal): Promise<void> {
  let seenList = '';
  let seenVersion = '';

  const check = async () => {
    const saves = await source.list();
    const list = saves.map((save) => save.path).join('|');
    if (list !== seenList) watcher.onList(saves);
    seenList = list;

    const path = watcher.chosenPath();
    const find = (from: SaveFile[]) => from.find((save) => save.path === path) ?? from[0];
    const found = find(saves);
    if (!found) throw new Error('No save files found there');
    const version = versionOf(found);
    if (version === seenVersion) return;

    // The first read goes straight away. Later ones mean the game has just written the file.
    if (seenVersion !== '') await wait(SETTLE_MS, signal);
    const settled = seenVersion === '' ? found : find(await source.list());
    if (!settled || versionOf(settled) !== version) return;
    const bytes = new Uint8Array(await settled.file.arrayBuffer());
    if (signal.aborted) return;
    if (source.isLive && !isCompleteDatabase(bytes)) throw new Error('Waiting for the game to finish saving');
    seenVersion = version;
    watcher.onChange(bytes, settled);
  };

  let problem: string | null = null;
  while (!signal.aborted) {
    let latest: string | null = null;
    await check().catch((error: unknown) => {
      latest = describe(error);
    });
    if (signal.aborted) return;
    if (latest !== problem) watcher.onProblem(latest);
    problem = latest;
    if (!source.isLive) return;
    await wait(CHECK_EVERY_MS, signal);
    await untilVisible(signal);
  }
}
