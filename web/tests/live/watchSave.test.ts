import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveFile } from '../../src/live/saveSource';
import { watchSave } from '../../src/live/watchSave';
import { readSample } from '../golden/samples';

const COMPLETE = new Uint8Array(readSample('19cats.sav'));
const HALF_WRITTEN = COMPLETE.slice(0, COMPLETE.length / 2);

/** Stands in for the player's folder. Counts how often a file is opened. */
class FakeFolder {
  files: SaveFile[] = [];
  opened = 0;
  isLive = true;

  put(path: string, bytes: Uint8Array<ArrayBuffer>, lastModified: number): void {
    const file = new File([bytes], path, { lastModified });
    const read = file.arrayBuffer.bind(file);
    file.arrayBuffer = () => {
      this.opened++;
      return read();
    };
    this.files = [{ path, file }, ...this.files.filter((other) => other.path !== path)];
  }

  list = () => Promise.resolve(this.files);
}

describe('watching a save', () => {
  let folder: FakeFolder;
  let stop: AbortController;
  let chosen: string | null;
  const onChange = vi.fn();
  const onProblem = vi.fn();
  const watch = () =>
    void watchSave(folder, { onChange, onProblem, onList: () => undefined, chosenPath: () => chosen }, stop.signal);
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
    folder = new FakeFolder();
    stop = new AbortController();
    chosen = null;
  });

  afterEach(async () => {
    stop.abort();
    await pass(0);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('opens the file once per change', async () => {
    folder.put('a.sav', COMPLETE, 1);
    watch();
    await pass(5_000);
    expect(folder.opened).toBe(1);
    folder.put('a.sav', COMPLETE, 2);
    await pass(5_000);
    expect(folder.opened).toBe(2);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('leaves a file alone while it keeps changing', async () => {
    folder.put('a.sav', COMPLETE, 1);
    watch();
    await pass(100);
    for (let time = 2; time < 30; time++) {
      folder.put('a.sav', COMPLETE, time);
      await pass(200);
    }
    expect(folder.opened).toBe(1);
    await pass(2_000);
    expect(folder.opened).toBe(2);
  });

  it('waits for a half-written save to be finished', async () => {
    folder.put('a.sav', HALF_WRITTEN, 1);
    watch();
    await pass(2_000);
    expect(onChange).not.toHaveBeenCalled();
    expect(onProblem).toHaveBeenLastCalledWith('Waiting for the game to finish saving');
    folder.put('a.sav', COMPLETE, 2);
    await pass(2_000);
    expect(onChange).toHaveBeenCalledOnce();
    expect(onProblem).toHaveBeenLastCalledWith(null);
  });

  it('does nothing while the page is hidden', async () => {
    folder.put('a.sav', COMPLETE, 1);
    watch();
    await pass(100);
    Object.assign(document, { hidden: true });
    folder.put('a.sav', COMPLETE, 2);
    await pass(10_000);
    expect(folder.opened).toBe(1);
    Object.assign(document, { hidden: false });
    document.dispatchEvent(new Event('visibilitychange'));
    await pass(500);
    expect(folder.opened).toBe(2);
  });

  it('follows the save that the player chose', async () => {
    folder.put('old.sav', COMPLETE, 1);
    folder.put('new.sav', COMPLETE, 2);
    chosen = 'old.sav';
    watch();
    await pass(100);
    expect(onChange.mock.lastCall?.[1]).toMatchObject({ path: 'old.sav' });
  });

  it('explains missing files and carries on once they are back', async () => {
    folder.list = () => Promise.reject(new DOMException('A requested file or directory could not be found'));
    watch();
    await pass(1_500);
    expect(onProblem).toHaveBeenLastCalledWith("Your save can't be found or opened right now");
    folder.put('a.sav', COMPLETE, 1);
    folder.list = () => Promise.resolve(folder.files);
    await pass(1_500);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('reads an upload once and stops', async () => {
    folder.isLive = false;
    folder.put('a.sav', COMPLETE, 1);
    watch();
    await pass(100);
    folder.put('a.sav', COMPLETE, 2);
    await pass(5_000);
    expect(onChange).toHaveBeenCalledOnce();
  });
});
