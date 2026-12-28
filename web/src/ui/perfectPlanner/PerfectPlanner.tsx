import type { ReactNode } from 'react';
import { STATS } from '../../core/model/stats';
import type { BreedingLine, SevensPlan } from '../../core/planning/sevens/planSevens';
import { capitalised } from '../../core/text';
import { usePlannerStore } from '../../state/plannerStore';
import { useSevensPlan } from '../../state/sevensPlan';
import { RiskSelect } from '../pairs/RiskSelect';
import { RoomSelect } from '../pairs/RoomSelect';
import { CatLinks } from '../shared/CatLinks';
import layout from '../shared/Page.module.css';
import { inWords } from '../shared/format';
import styles from './PerfectPlanner.module.css';
import { StepCard } from './StepCard';
import cards from './StepCard.module.css';

/** Why the lines fall short of a 7 in every stat, or null when they don't. */
function describeShortfall({ missing, lines }: SevensPlan): string | null {
  const [first] = lines;
  const possible = STATS.length - missing.length;
  const reason = missing.length > 0 ? `No cat has a 7 in ${missing.join(', ')}. Look for a stray with one.` : '';
  if (!first) return `${reason} No pair gets any further at this risk.`.trim();
  if (first.reaches.length < possible) return `${reason} ${capitalised(inWords(first.reaches.length))} 7s is the most at this risk.`.trim();
  return reason || null;
}

function describeResult({ reaches, nights }: BreedingLine): string {
  const result = reaches.length === STATS.length ? 'a perfect cat' : `a cat with ${inWords(reaches.length)} 7s`;
  return `${result} in about ${Math.round(nights)} nights`;
}

/** One way to breed a perfect cat, with its steps in order. */
function Line({ line, isFirst, children }: { line: BreedingLine; isFirst: boolean; children?: ReactNode }) {
  const result = describeResult(line);
  const title = isFirst ? capitalised(result) : `Or ${result}`;
  return (
    <section aria-label={title}>
      <header className={styles.head}>
        {isFirst ? <h1>{title}</h1> : <h2>{title}</h2>}
        {children}
      </header>
      <ol className={cards.steps}>
        {line.steps.map((step, i) => (
          <StepCard key={i} step={step} number={i + 1} titleAs={isFirst ? 'h2' : 'h3'} />
        ))}
      </ol>
    </section>
  );
}

function PlanSettings({ isWorking }: { isWorking: boolean }) {
  const maxRisk = usePlannerStore((state) => state.maxRisk);
  return (
    <div className={styles.settings}>
      <span role="status" data-tone="quiet">
        {isWorking && 'Updating the plan'}
      </span>
      <RoomSelect />
      <RiskSelect value={maxRisk} onChange={(limit) => usePlannerStore.setState({ maxRisk: limit })} />
    </div>
  );
}

function Plan({ plan, isWorking }: { plan: SevensPlan; isWorking: boolean }) {
  const { perfect, lines } = plan;
  const shortfall = describeShortfall(plan);
  const settings = <PlanSettings isWorking={isWorking} />;
  return (
    <>
      {lines.length === 0 && (
        <header className={styles.head}>
          <h1>No way to a perfect cat yet</h1>
          {settings}
        </header>
      )}
      {shortfall !== null && <p data-tone="warn">{shortfall}</p>}
      {lines.map((line, i) => (
        <Line key={i} line={line} isFirst={i === 0}>
          {i === 0 && settings}
        </Line>
      ))}
      {perfect.length > 0 && (
        <section aria-label="Perfect cats">
          <h2>Already perfect</h2>
          <CatLinks keys={perfect} />
        </section>
      )}
    </>
  );
}

/** Works out who to breed, and in what order, to get cats with 7 in every stat. */
export function PerfectPlanner() {
  const { plan, isWorking, problem } = useSevensPlan();
  return (
    <div className={`${layout.page} ${styles.page}`} aria-busy={isWorking}>
      {problem !== null && <p className={layout.empty}>Couldn&apos;t make a plan: {problem}</p>}
      {plan && <Plan plan={plan} isWorking={isWorking} />}
      {!plan && isWorking && <p className={layout.empty}>Working out who to breed</p>}
    </div>
  );
}
