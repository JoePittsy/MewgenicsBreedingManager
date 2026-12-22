import { Select } from '../shared/Select';

const LIMITS = [1, 0.5, 0.2, 0.1, 0.05];
const nameOf = (limit: number) => (limit === 1 ? 'Any' : `Up to ${limit * 100}%`);
/** Named after what they say, as plain numbers would not keep their order. */
const OPTIONS = Object.fromEntries(LIMITS.map((limit) => [nameOf(limit), nameOf(limit)]));

interface RiskSelectProps {
  /** Highest risk to allow, from 0 to 1. */
  value: number;
  onChange(value: number): void;
}

/** Chooses how likely a kitten may be to have a new disorder or birth defect. */
export function RiskSelect({ value, onChange }: RiskSelectProps) {
  const choose = (name: string) => onChange(LIMITS.find((limit) => nameOf(limit) === name) ?? 1);
  return <Select<string> label="Risk to allow" options={OPTIONS} value={nameOf(value)} onChange={choose} />;
}
