import {
  DEFAULT_POINTS,
  INBREEDING_LEVELS,
  LEVELS,
  SEXUALITIES,
  type SimplePoints,
} from '../../../core/scoring/simplePoints';
import { changeSimple, useProfile } from '../../../state/scoringProfiles';
import { ConfirmButton } from '../../shared/ConfirmButton';
import { NumberField } from '../../shared/NumberField';

const EACH = [
  ['perStat', 'Each point in a stat', 'Counts stats at birth'],
  ['perPassive', 'Each passive', undefined],
  ['perExtraAbility', 'Each extra ability', 'After the first one'],
] as const;

const LEVEL_GROUPS = [
  ['inbreeding', 'Inbreeding', INBREEDING_LEVELS],
  ['libido', 'Libido', LEVELS],
  ['aggression', 'Aggression', LEVELS],
  ['sexuality', 'Sexuality', SEXUALITIES],
] as const;

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Points for Simple scoring. */
export function PointsTab() {
  const { points, lowScore } = useProfile().simple;
  const change = (part: Partial<SimplePoints>) => changeSimple({ points: { ...points, ...part } });
  const levelPoints = (group: (typeof LEVEL_GROUPS)[number][0]): Readonly<Record<string, number>> => points[group];
  return (
    <>
      <section>
        <h3>Stats and abilities</h3>
        {EACH.map(([key, label, hint]) => (
          <NumberField
            key={key}
            label={label}
            hint={hint}
            value={points[key]}
            onChange={(value) => change({ [key]: value })}
          />
        ))}
      </section>
      {LEVEL_GROUPS.map(([group, title, levels]) => (
        <section key={group}>
          <h3>{title}</h3>
          {levels.map((level) => (
            <NumberField
              key={level}
              label={capitalise(level)}
              value={levelPoints(group)[level] ?? 0}
              onChange={(value) => change({ [group]: { ...points[group], [level]: value } })}
            />
          ))}
        </section>
      ))}
      <section>
        <h3>Low scores</h3>
        <NumberField label="Show in red below" value={lowScore} onChange={(value) => changeSimple({ lowScore: value })} />
      </section>
      <ConfirmButton
        label="Use the usual points"
        confirmLabel="Replace all of these"
        onConfirm={() => changeSimple({ points: DEFAULT_POINTS })}
      />
    </>
  );
}
