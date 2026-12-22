import { TRAIT_KINDS } from '../../../core/scoring/catTraits';
import type { Condition } from '../../../core/scoring/conditions';
import { useHouseTraits } from '../../../state/scores';
import { Select } from '../../shared/Select';
import select from '../../shared/Select.module.css';
import { TRAIT_TEST_NAMES } from './conditionFields';
import styles from './Setup.module.css';
import { KIND_NAMES } from './traitNames';

type TraitsCondition = Extract<Condition, { kind: 'traits' }>;

interface TraitConditionProps {
  condition: TraitsCondition;
  onChange(condition: TraitsCondition): void;
}

/** Whether a cat has some traits, picked from those in the house. */
export function TraitCondition({ condition, onChange }: TraitConditionProps) {
  const traits = useHouseTraits();
  const { has, keys } = condition;
  // A trait may have left the house since it was picked, so its key stands in for its name.
  const nameOf = (key: string) => traits.find((trait) => trait.key === key)?.name ?? key.split(':').slice(1).join(' ');
  return (
    <>
      <Select
        label="Comparison"
        hidesLabel
        options={TRAIT_TEST_NAMES}
        value={has}
        onChange={(test) => onChange({ ...condition, has: test })}
      />
      <div className={styles.picked}>
        {keys.map((key) => (
          <button
            key={key}
            type="button"
            title="Click to remove"
            onClick={() => onChange({ ...condition, keys: keys.filter((other) => other !== key) })}
          >
            {nameOf(key)}
          </button>
        ))}
        <select
          className={select.select}
          aria-label="Add a trait"
          value=""
          onChange={({ target }) => onChange({ ...condition, keys: [...keys, target.value] })}
        >
          <option value="">Add a trait</option>
          {TRAIT_KINDS.map((kind) => (
            <optgroup key={kind} label={KIND_NAMES[kind]}>
              {traits
                .filter((trait) => trait.kind === kind && !keys.includes(trait.key))
                .map(({ key, name }) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </div>
    </>
  );
}
