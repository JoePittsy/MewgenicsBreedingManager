/** Chances that a kitten is born with something wrong because its parents are related. Each is 0 to 1. */
export interface BirthRisk {
  /** A disorder that neither parent has. A few kittens get one however unrelated the parents are. */
  disorder: number;
  /** A deformed or missing body part. */
  defect: number;
  /** At least one of the two. */
  any: number;
}

export function birthRisk(inbreeding: number): BirthRisk {
  const disorder = 0.02 + 0.4 * Math.max(inbreeding - 0.2, 0);
  const defect = inbreeding > 0.05 ? Math.min(1.5 * inbreeding, 1) : 0;
  return { disorder, defect, any: 1 - (1 - disorder) * (1 - defect) };
}
