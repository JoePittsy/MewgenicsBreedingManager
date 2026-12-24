import { downloadSave } from '../live/saveLink';
import { followPc, type PcWatcher } from '../live/pairing/followPc';
import type { MoveAnswer } from '../live/pairing/moveCats';
import type { Room } from '../live/pairing/pairWithPc';
import { type SaveSource, uploadSource } from '../live/saveSource';
import { watchSave } from '../live/watchSave';
import { type LastSave, loadLastSave, storeLastSave } from '../storage/lastSave';
import { byKey } from '../worker/changes';
import { moveCats, readSave } from '../worker/saveClient';
import { openNotes } from './notesStore';
import { clearReport, hearAnswer, setLine } from './pcMoves';
import { type SaveState, useSaveStore } from './saveStore';
import { clearSelection } from './viewStore';

/** Where the PC and its devices meet. Pairing is hidden without one. */
export const RELAY: string = import.meta.env.VITE_RELAY;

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
  setState({ open: { save, catsByKey: byKey(save.cats), fileName, savedAt }, isStarting: false, problem: null });
}

/** Shows cats where the paired PC has just put them. The game itself only saves that later. */
async function showMoved(answer: MoveAnswer, signal: AbortSignal): Promise<void> {
  const save = answer.moved.length > 0 ? await moveCats(answer.moved) : null;
  const { open } = getState();
  if (signal.aborted || !open) return;
  if (save) setState({ open: { ...open, save, catsByKey: byKey(save.cats) } });
  hearAnswer(answer);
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

/** Shows a save that has just come in, and keeps it for the next visit. */
function receive(save: LastSave, signal: AbortSignal): void {
  const copy = { ...save, bytes: save.bytes.slice() }; // Reading hands the original to the worker.
  show(save, signal).then(() => storeLastSave(copy)).catch(report);
}

/** Leaves whatever was being followed. The result ends when the next one starts. */
function startOver(change: Pick<SaveState, 'connection'> & Partial<SaveState>): AbortSignal {
  watching.abort();
  watching = new AbortController();
  setState({ chosenPath: null, isFromPc: false, problem: null, ...change });
  return watching.signal;
}

/** Starts reading from a source, replacing the previous one. */
export function connect(source: SaveSource, chosenPath: string | null = null): void {
  const signal = startOver({ connection: source.isLive ? 'live' : 'still', chosenPath });
  currentSource = source;

  void watchSave(
    source,
    {
      onChange: (bytes, { path, file }) => {
        receive({ bytes, fileName: path.split('/').at(-1) ?? path, savedAt: file.lastModified }, signal);
      },
      onList: (saves) => setState({ available: saves.map((save) => save.path) }),
      onProblem: (problem) => setState({ problem }),
      chosenPath: () => chosenPath,
    },
    signal,
  );
}

/** Shows every save that a paired PC sends, for as long as it stays paired. */
export function connectToPc(room: Room, onUnpaired: () => void): void {
  const signal = startOver({ connection: 'waiting', isFromPc: true, available: [] });
  const watcher: PcWatcher = {
    onSave: (save) => {
      // Each time we connect, the relay starts with the newest save, which we often have already.
      const open = getState().open;
      if (open?.savedAt !== save.savedAt || open.fileName !== save.fileName) receive(save, signal);
      clearReport();
    },
    onPresence: (isPlaying) => setState({ connection: isPlaying ? 'live' : 'waiting' }),
    onConnection: (connection) => setLine(connection, room),
    onMoved: (answer) => void showMoved(answer, signal).catch(report),
    onUnpaired: () => {
      leavePc();
      onUnpaired();
    },
  };
  void followPc(RELAY, room, watcher, signal);
}

/** Stops following a PC, and keeps its last save open. */
export function leavePc(): void {
  if (getState().isFromPc) startOver({ connection: 'still' });
}

/** Opens a save from its link on Steam. Throws an error that can be shown to the player. */
export async function openLink(text: string): Promise<void> {
  connect(uploadSource(await downloadSave(text)));
}

/** Switches to another save in the connected folder. */
export function chooseSave(path: string): void {
  if (currentSource) connect(currentSource, path);
}
