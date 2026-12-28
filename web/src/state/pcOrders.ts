import { create } from 'zustand';
import type { Connection } from '../live/pairing/connection';
import { type Answer, type CatMove, type Order, type Result, sealOrders } from '../live/pairing/orders';
import type { Room } from '../live/pairing/pairWithPc';

/** Longer than the mod waits for the player to put a cat down. */
const ANSWER_WITHIN_MS = 8_000;
/** The mod moves one cat for every picture that the game draws. */
const EACH_CAT_MS = 50;

/** Why the game can't be asked for anything at the moment. */
export const NOT_CONNECTED = 'Game not connected';

const NO_ANSWER = 'No answer from the game. The mod may need an update.';
const CUT_OFF = 'Lost the connection to the game';
const PROBLEMS: Record<Exclude<Result, 'done'>, string> = {
  away: 'Open your house in the game and close any menus',
  late: 'The clocks of your PC and this device don’t match',
  unsupported: 'The mod doesn’t know this version of the game yet',
};

/** Moving cats, or showing the one with this key. */
type Task = 'moves' | number;

interface OrdersState {
  /** What the PC is busy with. */
  busy: Task | null;
  /** How the last request went, or null when there is nothing to say. */
  report: { task: Task; done: number; problem: string | null } | null;
}

const IDLE: OrdersState = { busy: null, report: null };

/** What this device asks of the game that runs on the paired PC. */
export const usePcOrders = create<OrdersState>(() => IDLE);

const { setState } = usePcOrders;

let line: { connection: Connection; room: Room } | null = null;
let asked: { id: string; task: Task; count: number; timer: ReturnType<typeof setTimeout> } | null = null;

function finish(done: number, problem: string | null): void {
  if (!asked) return;
  clearTimeout(asked.timer);
  setState({ busy: null, report: { task: asked.task, done, problem } });
  asked = null;
}

/** Says how to reach the PC, or that there is no way to at the moment. */
export function setLine(connection: Connection | null, room: Room): void {
  line = connection && { connection, room };
  if (!line) finish(0, CUT_OFF);
}

/** Forgets how the last request went. Done when a new save comes in. */
export function clearReport(): void {
  setState({ report: null });
}

async function ask(task: Task, orders: readonly Order[]): Promise<void> {
  if (!line || asked) return;
  const { connection, room } = line;
  const id = crypto.randomUUID();
  const patience = ANSWER_WITHIN_MS + orders.length * EACH_CAT_MS;
  asked = { id, task, count: orders.length, timer: setTimeout(() => finish(0, NO_ANSWER), patience) };
  setState({ busy: task, report: null });
  connection.send(await sealOrders(room.key, id, orders));
}

export function moveCatsOnPc(moves: readonly CatMove[]): Promise<void> {
  return ask('moves', moves);
}

/** Opens the game's own view of a cat. */
export function showCatOnPc(cat: number): Promise<void> {
  return ask(cat, [[cat]]);
}

/** Takes in an answer from the PC, which can also be to another device. */
export function hearAnswer({ id, result, moved, shown }: Answer): void {
  if (id !== asked?.id) return;
  const done = moved.length + shown.length;
  const left = asked.count - done;
  if (result !== 'done') finish(done, PROBLEMS[result]);
  else if (left === 0) finish(done, null);
  else finish(done, asked.task === 'moves' ? `${left} couldn’t be moved` : 'Not in the house right now');
}
