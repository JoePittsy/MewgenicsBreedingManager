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
  const reason = missing.length > 0 ? `No cat has a 7 in ${missing.join(', ')}, so no kitten can get one. Look for a stray that does.` : '';
  if (!first) return `${reason} No pair can get any further. Try allowing more risk.`.trim();
  if (first.reaches.length < possible) return `${reason} Without more risk, ${first.reaches.length} stats at 7 is the most to be had.`.trim();
  return reason || null;
}

function describeSteps(count: number): string {
  if (count === 1) return 'One pairing is all it takes.';
  return `${capitalised(inWords(count))} pairings, one after another. The plan changes by itself as kittens are born.`;
}

function describeResult({ reaches, nights }: BreedingLine): string {
  const result = reaches.length === STATS.length ? 'A perfect cat' : `A cat with ${reaches.length} stats at 7`;
  return `${result} in about ${Math.round(nights)} nights`;
}

/** One way to breed a perfect cat, with its steps in order. */
function Line({ line, isFirst, children }: { line: BreedingLine; isFirst: boolean; children?: ReactNode }) {
  const title = describeResult(line);
  return (
    <section aria-label={title}>
      <header className={styles.head}>
        <div>
          {isFirst ? <h1>{title}</h1> : <h2>{title}, with other cats</h2>}
          <p data-tone="quiet">{describeSteps(line.steps.length)}</p>
        </div>
        {children}
      </header>
      <ol className={cards.steps}>
        {line.steps.map((step, i) => (
          <StepCard key={i} step={step} number={i + 1} />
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
      {problem !== null && <p className={layout.empty}>The plan could not be worked out: {problem}</p>}
      {plan && <Plan plan={plan} isWorking={isWorking} />}
      {!plan && isWorking && <p className={layout.empty}>Working out who to breed</p>}
    </div>
  );
}
