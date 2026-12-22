import { STATS } from '../../core/model/stats';
import type { BreedingLine, PlannedParent, PlannedStep } from '../../core/planning/sevens/planSevens';
import { useSaveStore } from '../../state/saveStore';
import { selectCats } from '../../state/viewStore';
import { CatCell } from '../pairs/CatCell';
import { percent, riskTone } from '../shared/format';
import tables from '../shared/Table.module.css';

const HEADINGS = [
  ['Step', ''],
  ['Cat', ''],
  ['Partner', ''],
  ['Chance', 'Chance that a kitten is right: the stats at 7, the sex it must have, and healthy'],
  ['Kittens', 'How many kittens it takes on average'],
  ['Risk', 'Chance that a kitten is born with a disorder or defect of its own'],
  ['Per night', 'Chance of kittens each night, if the two have the room to themselves. A guess for kittens still to be born'],
  ['Keep a kitten with', ''],
] as const;

function ParentCell({ parent, onClick }: { parent: PlannedParent; onClick(): void }) {
  const cat = useSaveStore((state) => ('cat' in parent ? state.open?.catsByKey.get(parent.cat) : undefined));
  if (cat) return <CatCell cat={cat} onClick={onClick} />;
  return <td data-tone="quiet">{'step' in parent && `Kitten of step ${parent.step + 1}`}</td>;
}

function describeNeeds({ needs, sex }: PlannedStep): string {
  const stats = needs.length === STATS.length ? 'every stat at 7' : `${needs.join(', ')} at 7`;
  if (sex === null) return stats;
  return `${stats}, ${sex === 'other' ? "and the opposite of its partner's sex" : sex}`;
}

function StepRow({ step, number }: { step: PlannedStep; number: number }) {
  const { parents, chance, risk, nightly } = step;
  const cats = parents.flatMap((parent) => ('cat' in parent ? [parent.cat] : []));
  const select = () => selectCats(cats);
  return (
    <tr onClick={cats.length > 0 ? select : undefined}>
      <td>{number}</td>
      <ParentCell parent={parents[0]} onClick={select} />
      <ParentCell parent={parents[1]} onClick={select} />
      <td>{percent(chance)}</td>
      <td>{(1 / chance).toFixed(1)}</td>
      <td data-tone={riskTone(risk)}>{percent(risk)}</td>
      <td>{percent(nightly)}</td>
      <td>{describeNeeds(step)}</td>
    </tr>
  );
}

/** One way to breed a perfect cat, with its steps in order. */
export function LineSection({ line: { steps, nights }, number }: { line: BreedingLine; number: number }) {
  return (
    <section aria-label={`Line ${number}`}>
      <h2>Line {number}</h2>
      <p data-tone="quiet">
        About {Math.round(nights)} nights on average{steps.length > 1 && ', one step after another'}
      </p>
      <table className={`${tables.table} ${tables.selectable}`}>
        <thead>
          <tr>
            {HEADINGS.map(([name, title]) => (
              <th key={name} title={title}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {steps.map((step, i) => (
            <StepRow key={i} step={step} number={i + 1} />
          ))}
        </tbody>
      </table>
    </section>
  );
}
