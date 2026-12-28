import type { GoalId } from '../../core/planning/goals';
import { setWish, useGoals } from '../../state/goals';
import { Select } from '../shared/Select';
import { nameOfStrength, strengthOf, WISH_NAMES } from './wishNames';

interface WishSelectProps {
  goalId: GoalId;
  /** The trait's key and name. */
  trait: { key: string; name: string };
}

export function WishSelect({ goalId, trait: { key, name } }: WishSelectProps) {
  const strength = useGoals()[goalId].wishes[key] ?? 0;
  return (
    <Select
      label={`How much you want ${name}`}
      hidesLabel
      isQuiet={strength === 0}
      options={WISH_NAMES}
      value={nameOfStrength(strength)}
      onChange={(level) => setWish(goalId, key, strengthOf(level))}
    />
  );
}
