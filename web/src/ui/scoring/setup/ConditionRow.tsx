import { CHOICE_FIELDS, type Comparison, COMPARISONS, type Condition, NUMBER_FIELDS } from '../../../core/scoring/conditions';
import { useRooms } from '../../../state/visibleCats';
import { Button } from '../../shared/Button';
import { NumberField } from '../../shared/NumberField';
import { Select } from '../../shared/Select';
import select from '../../shared/Select.module.css';
import { CHOICE_NAMES, NUMBER_NAMES, optionsOf, startCondition, subjectOf } from './conditionFields';
import styles from './Setup.module.css';
import { TraitCondition } from './TraitCondition';

interface ConditionRowProps {
  condition: Condition;
  onChange(condition: Condition): void;
  onRemove(): void;
}

const COMPARISON_NAMES = Object.fromEntries(COMPARISONS.map((sign) => [sign, sign])) as Record<Comparison, string>;
const IS_NAMES = { yes: 'is', no: 'is not' };

function SubjectSelect({ condition, onChange }: Pick<ConditionRowProps, 'condition' | 'onChange'>) {
  const rooms = useRooms();
  return (
    <select
      className={select.select}
      aria-label="What to look at"
      value={subjectOf(condition)}
      onChange={({ target }) => onChange(startCondition(target.value, rooms))}
    >
      <option value="traits">Traits</option>
      <optgroup label="Numbers">
        {NUMBER_FIELDS.map((field) => (
          <option key={field} value={field}>
            {NUMBER_NAMES[field]}
          </option>
        ))}
      </optgroup>
      <optgroup label="Nature">
        {CHOICE_FIELDS.map((field) => (
          <option key={field} value={field}>
            {CHOICE_NAMES[field]}
          </option>
        ))}
      </optgroup>
    </select>
  );
}

function Test({ condition, onChange }: Pick<ConditionRowProps, 'condition' | 'onChange'>) {
  const rooms = useRooms();
  if (condition.kind === 'traits') return <TraitCondition condition={condition} onChange={onChange} />;
  if (condition.kind === 'number') {
    const { compare, value } = condition;
    return (
      <>
        <Select
          label="Comparison"
          hidesLabel
          options={COMPARISON_NAMES}
          value={compare}
          onChange={(sign) => onChange({ ...condition, compare: sign })}
        />
        <NumberField
          label="Value"
          hidesLabel
          step={1}
          value={value}
          onChange={(next) => onChange({ ...condition, value: next })}
        />
      </>
    );
  }
  return (
    <>
      <Select
        label="Comparison"
        hidesLabel
        options={IS_NAMES}
        value={condition.is ? 'yes' : 'no'}
        onChange={(is) => onChange({ ...condition, is: is === 'yes' })}
      />
      <Select
        label="Value"
        hidesLabel
        options={optionsOf(condition.field, rooms)}
        value={condition.value}
        onChange={(value) => onChange({ ...condition, value })}
      />
    </>
  );
}

export function ConditionRow({ condition, onChange, onRemove }: ConditionRowProps) {
  return (
    <li className={styles.condition}>
      <SubjectSelect condition={condition} onChange={onChange} />
      <Button aria-label="Remove condition" onClick={onRemove}>
        Remove
      </Button>
      <div className={styles.test}>
        <Test condition={condition} onChange={onChange} />
      </div>
    </li>
  );
}
