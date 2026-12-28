import { isRoomId } from '../core/model/rooms';
import { AIMS, type Aim, DEFAULT_ROOM_SETUP, ROOM_USES, type RoomChoice, type RoomSetup, type RoomUse } from '../core/planning/rooms/setup';
import { asObject, isNumber } from './json';

function readChoice(value: unknown): RoomChoice | null {
  const { use, limit } = asObject(value);
  if (!ROOM_USES.includes(use as RoomUse)) return null;
  return { use: use as RoomUse, limit: isNumber(limit) && limit > 0 ? limit : null };
}

/** Reads what each room is for, with the usual choice for anything that is missing. */
export function readRoomSetup(value: unknown): RoomSetup {
  const { rooms, aim, maxRisk, minStats, keepsCouples } = asObject(value);
  const choices = Object.entries(asObject(rooms)).flatMap(([room, choice]) => {
    const known = readChoice(choice);
    return isRoomId(room) && known ? [[room, known] as const] : [];
  });
  return {
    rooms: Object.fromEntries(choices),
    aim: AIMS.includes(aim as Aim) ? (aim as Aim) : DEFAULT_ROOM_SETUP.aim,
    maxRisk: isNumber(maxRisk) ? maxRisk : DEFAULT_ROOM_SETUP.maxRisk,
    minStats: isNumber(minStats) ? minStats : DEFAULT_ROOM_SETUP.minStats,
    keepsCouples: typeof keepsCouples === 'boolean' ? keepsCouples : DEFAULT_ROOM_SETUP.keepsCouples,
  };
}
