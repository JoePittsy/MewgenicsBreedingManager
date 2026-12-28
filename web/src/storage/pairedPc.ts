import { deleteEntry, readEntry, writeEntry } from './database';

const KEY = 'pairedPc';

/** The PC that this device follows. */
export interface PairedPc {
  /** Where to meet it on the relay. */
  id: string;
  /** What its messages are locked with. */
  key: Uint8Array<ArrayBuffer>;
}

export function loadPairedPc(): Promise<PairedPc | undefined> {
  return readEntry<PairedPc>('lastSave', KEY);
}

export function storePairedPc(pc: PairedPc): Promise<void> {
  return writeEntry('lastSave', KEY, pc);
}

export function forgetPairedPc(): Promise<void> {
  return deleteEntry('lastSave', KEY);
}
