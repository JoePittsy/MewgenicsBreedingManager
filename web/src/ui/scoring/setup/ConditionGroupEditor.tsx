import type { Condition, ConditionGroup } from '../../../core/scoring/conditions';
import { Button } from '../../shared/Button';
import { Select } from '../../shared/Select';
import { startCondition } from './conditionFields';
import { ConditionRow } from './ConditionRow';
import styles from './Setup.module.css';

interface ConditionGroupEditorProps {
  group: ConditionGroup;
  onChange(group: ConditionGroup): void;
}

const MATCH_NAMES: Record<ConditionGroup['match'], string> = { all: 'All of these', any: 'Any of these' };

/** A list of conditions, and whether a cat has to meet all of them. */
export function ConditionGroupEditor({ group: { match, conditions }, onChange }: ConditionGroupEditorProps) {
  const setConditions = (changed: readonly Condition[]) => onChange({ match, conditions: changed });
  return (
    <>
      {conditions.length > 1 && (
        <Select
          label="A cat has to meet"
          options={MATCH_NAMES}
          value={match}
          onChange={(next) => onChange({ match: next, conditions })}
        />
      )}
      <ul className={styles.conditions}>
        {conditions.map((condition, i) => (
          <ConditionRow
            // Conditions have no id of their own, and are only ever added at the end.
            key={i}
            condition={condition}
            onChange={(changed) => setConditions(conditions.with(i, changed))}
            onRemove={() => setConditions(conditions.toSpliced(i, 1))}
          />
        ))}
      </ul>
      <Button onClick={() => setConditions([...conditions, startCondition('total', [])])}>Add condition</Button>
    </>
  );
}
