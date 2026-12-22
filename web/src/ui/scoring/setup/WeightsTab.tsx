import { DEFAULT_WEIGHTS } from '../../../core/scoring/weights';
import { changeDetailed, useProfile } from '../../../state/scoringProfiles';
import { ConfirmButton } from '../../shared/ConfirmButton';
import { NumberField } from '../../shared/NumberField';
import { WEIGHT_GROUPS } from './weightFields';

/** Points for Detailed scoring. */
export function WeightsTab() {
  const { weights } = useProfile().detailed;
  return (
    <>
      {WEIGHT_GROUPS.map(([title, fields]) => (
        <section key={title}>
          <h3>{title}</h3>
          {fields.map(({ key, label, hint, isLimit }) => (
            <NumberField
              key={key}
              label={label}
              hint={hint}
              min={isLimit ? 0 : undefined}
              step={isLimit ? 1 : 0.5}
              isIndented={isLimit}
              value={weights[key]}
              onChange={(value) => changeDetailed({ weights: { ...weights, [key]: value } })}
            />
          ))}
        </section>
      ))}
      <ConfirmButton
        label="Use the usual points"
        confirmLabel="Replace all of these"
        onConfirm={() => changeDetailed({ weights: DEFAULT_WEIGHTS })}
      />
    </>
  );
}
