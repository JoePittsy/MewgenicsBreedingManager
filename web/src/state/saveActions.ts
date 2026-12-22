import { downloadSave } from '../live/saveLink';
import { type SaveSource, uploadSource } from '../live/saveSource';
import { watchSave } from '../live/watchSave';
import { type LastSave, loadLastSave, storeLastSave } from '../storage/lastSave';
import { readSave } from '../worker/saveClient';
import { openNotes } from './notesStore';
import { useSaveStore } from './saveStore';
import { clearSelection } from './viewStore';

const { getState, setState } = useSaveStore;

let watching = new AbortController();
let currentSource: SaveSource | null = null;

/** Reads a save and shows it. If a newer one is opened meanwhile, `signal` drops this one. */
async function show({ bytes, fileName, savedAt }: LastSave, signal: AbortSignal): Promise<void> {
  const save = await readSave(bytes);
  if (signal.aborted) return;
  if (getState().open?.save.campaignId !== save.campaignId) {
    clearSelection();
    await openNotes(save.campaignId);
  }
  const catsByKey = new Map(save.cats.map((cat) => [cat.key, cat]));
  setState({ open: { save, catsByKey, fileName, savedAt }, isStarting: false, problem: null });
}

/** Tells the player what went wrong. */
export function report(error: unknown): void {
  setState({ problem: error instanceof Error ? error.message : String(error), isStarting: false });
}

/** Shows the save from the last visit, if there is one. */
export async function restoreLastSave(): Promise<void> {
  const { signal } = watching;
  try {
    const last = await loadLastSave();
    if (last) await show(last, signal);
  } catch (error) {
    if (!signal.aborted) report(error);
  } finally {
    setState({ isStarting: false });
  }
}

/** Starts reading from a source, replacing the previous one. */
export function connect(source: SaveSource, chosenPath: string | null = null): void {
  watching.abort();
  watching = new AbortController();
  const { signal } = watching;
  currentSource = source;
  setState({ connection: source.isLive ? 'live' : 'still', chosenPath, problem: null });

  void watchSave(
    source,
    {
      onChange: (bytes, { path, file }) => {
        const opened: LastSave = { bytes, fileName: path.split('/').at(-1) ?? path, savedAt: file.lastModified };
        const copy = { ...opened, bytes: bytes.slice() }; // Reading hands the original to the worker.
        show(opened, signal).then(() => storeLastSave(copy)).catch(report);
      },
      onList: (saves) => setState({ available: saves.map((save) => save.path) }),
      onProblem: (problem) => setState({ problem }),
      chosenPath: () => chosenPath,
    },
    signal,
  );
}

/** Opens a save from its link on Steam. Throws an error that can be shown to the player. */
export async function openLink(text: string): Promise<void> {
  connect(uploadSource(await downloadSave(text)));
}

/** Switches to another save in the connected folder. */
export function chooseSave(path: string): void {
  if (currentSource) connect(currentSource, path);
}
