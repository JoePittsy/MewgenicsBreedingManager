import inputs from '../shared/Input.module.css';

const LIMITS = [1, 0.5, 0.2, 0.1, 0.05];

interface RiskSelectProps {
  /** Highest risk to allow, from 0 to 1. */
  value: number;
  onChange(value: number): void;
}

/** Chooses how likely a kitten may be to have a new disorder or birth defect. */
export function RiskSelect({ value, onChange }: RiskSelectProps) {
  return (
    <select
      className={inputs.input}
      aria-label="Highest risk"
      value={value}
      onChange={({ target }) => onChange(Number(target.value))}
    >
      {LIMITS.map((limit) => (
        <option key={limit} value={limit}>
          {limit === 1 ? 'Any risk' : `Risk up to ${limit * 100}%`}
        </option>
      ))}
    </select>
  );
}
