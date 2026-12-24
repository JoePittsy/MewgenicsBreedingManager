import { create } from 'zustand';
import { pairWithPc } from '../live/pairing/pairWithPc';
import { forgetPairedPc, loadPairedPc, type PairedPc, storePairedPc } from '../storage/pairedPc';
import { connectToPc, leavePc, RELAY } from './saveActions';

/** The PC that this device is paired with. The site may be showing another save all the same. */
export const usePairedPc = create<{ pc: PairedPc | null }>(() => ({ pc: null }));

const { getState, setState } = usePairedPc;

function forget(): void {
  setState({ pc: null });
  void forgetPairedPc();
}

/** Goes back to the paired PC, after opening another save. */
export function followPairedPc(): void {
  const { pc } = getState();
  if (pc) connectToPc(pc, forget);
}

/** Pairs with the PC that shows this PIN. Throws an error that can be shown to the player. */
export async function pairWithPin(pin: string): Promise<void> {
  const pc = await pairWithPc(RELAY, pin);
  setState({ pc });
  await storePairedPc(pc);
  followPairedPc();
}

/** Follows the PC from the last visit. */
export async function resumePairing(): Promise<void> {
  if (!RELAY) return;
  setState({ pc: (await loadPairedPc().catch(() => undefined)) ?? null });
  followPairedPc();
}

export function unpair(): void {
  forget();
  leavePc();
}
