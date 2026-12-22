import type { Rule } from '../../../core/scoring/setup';
import { changeDetailed, useProfile } from '../../../state/scoringProfiles';
import { Button } from '../../shared/Button';
import { ConfirmButton } from '../../shared/ConfirmButton';
import inputs from '../../shared/Input.module.css';
import { NumberField } from '../../shared/NumberField';
import { Checkbox } from '../../shared/Checkbox';
import { startCondition } from './conditionFields';
import { ConditionGroupEditor } from './ConditionGroupEditor';
import styles from './Setup.module.css';

function startRule(): Rule {
  const conditions = [startCondition('total', [])];
  return { id: crypto.randomUUID(), name: '', points: 5, isOn: true, match: 'all', conditions };
}

interface RuleEditorProps {
  rule: Rule;
  onChange(rule: Rule): void;
  onRemove(): void;
}

function RuleEditor({ rule, onChange, onRemove }: RuleEditorProps) {
  return (
    <section className={styles.rule} aria-label={rule.name || 'Unnamed rule'}>
      <input
        className={inputs.input}
        aria-label="Rule name"
        placeholder="Name of the rule"
        value={rule.name}
        onChange={({ target }) => onChange({ ...rule, name: target.value })}
      />
      <NumberField label="Points" value={rule.points} onChange={(points) => onChange({ ...rule, points })} />
      <ConditionGroupEditor group={rule} onChange={(group) => onChange({ ...rule, ...group })} />
      <div className={styles.ruleFoot}>
        <Checkbox label="Use this rule" isOn={rule.isOn} onChange={(isOn) => onChange({ ...rule, isOn })} />
        <ConfirmButton label="Delete rule" confirmLabel="Delete for good" onConfirm={onRemove} />
      </div>
    </section>
  );
}

/** Extra points of the player's own making. */
export function RulesTab() {
  const { rules } = useProfile().detailed;
  const setRules = (changed: readonly Rule[]) => changeDetailed({ rules: changed });
  return (
    <>
      <p className={styles.hint}>Give or take points from cats that meet your own conditions.</p>
      {rules.map((rule) => (
        <RuleEditor
          key={rule.id}
          rule={rule}
          onChange={(changed) => setRules(rules.map((other) => (other.id === rule.id ? changed : other)))}
          onRemove={() => setRules(rules.filter((other) => other.id !== rule.id))}
        />
      ))}
      <Button look="primary" onClick={() => setRules([...rules, startRule()])}>
        Add rule
      </Button>
    </>
  );
}
