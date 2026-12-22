import type { Subject } from '../scope';
import { type Case, type Criterion, reasonFor } from './criterion';

/** Points for knowing another cat: some if it is in scope, and some if it is in the same room. */
function judgeOther({ subject }: Case, other: Subject, text: string, [inScope, inRoom]: readonly [number, number]) {
  const isRoommate = subject.cat.room !== '' && other.cat.room === subject.cat.room;
  return [
    ...(other.isInScope ? reasonFor(inScope, text) : []),
    ...(isRoommate ? reasonFor(inRoom, `${text}, in the same room`) : []),
  ];
}

export const judgeLove: Criterion = (about) => {
  const { subject, scope, weights } = about;
  const lover = scope.subjectsByKey.get(subject.cat.loverKey ?? -1);
  if (!lover) return { value: null, reasons: [] };
  const points = [weights.loverInScope, weights.loverInRoom] as const;
  return { value: lover.cat.name, reasons: judgeOther(about, lover, `Loves ${lover.cat.name}`, points) };
};

export const judgeRivals: Criterion = (about) => {
  const { subject, scope, weights } = about;
  const hated = scope.subjectsByKey.get(subject.cat.haterKey ?? -1);
  const haters = (scope.hatedBy.get(subject.cat.key) ?? []).filter((other) => other !== hated);
  const rivals = [
    ...(hated ? [{ other: hated, text: `Hates ${hated.cat.name}` }] : []),
    ...haters.map((other) => ({ other, text: `Hated by ${other.cat.name}` })),
  ];
  const points = [weights.rivalInScope, weights.rivalInRoom] as const;
  return {
    value: rivals.map(({ other }) => other.cat.name).join(', '),
    reasons: rivals.flatMap(({ other, text }) => judgeOther(about, other, text, points)),
  };
};
