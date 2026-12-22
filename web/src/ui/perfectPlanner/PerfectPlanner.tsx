import { STATS } from '../../core/model/stats';
import type { SevensPlan } from '../../core/planning/sevens/planSevens';
import { usePlannerStore } from '../../state/plannerStore';
import { useSevensPlan } from '../../state/sevensPlan';
import { DetailsPanel } from '../details/DetailsPanel';
import { RiskSelect } from '../pairs/RiskSelect';
import { RoomSelect } from '../pairs/RoomSelect';
import { CatNames } from '../shared/CatNames';
import layout from '../shared/Page.module.css';
import toolbar from '../toolbar/Toolbar.module.css';
import { LineSection } from './LineSection';

/** Why the lines fall short of a 7 in every stat, or null when they don't. */
function describeShortfall({ missing, lines }: SevensPlan): string | null {
  const [first] = lines;
  const possible = STATS.length - missing.length;
  const reason = missing.length > 0 ? `No cat has a 7 in ${missing.join(', ')}, so no kitten can get one. Look for a stray that does.` : '';
  if (!first) return `${reason} No pair can get any further. Try allowing more risk.`.trim();
  if (first.reaches.length < possible) return `${reason} Without more risk, ${first.reaches.length} stats at 7 is the most to be had.`.trim();
  return reason || null;
}

function Plan({ plan }: { plan: SevensPlan }) {
  const { perfect, lines } = plan;
  const shortfall = describeShortfall(plan);
  return (
    <div className={layout.page}>
      <p className={layout.hint}>
        The fastest ways to breed a cat with 7 in every stat. No cat is in two lines, which keeps their kittens less
        related. The plan updates as kittens are born.
      </p>
      {shortfall !== null && <p data-tone="warn">{shortfall}</p>}
      {perfect.length > 0 && (
        <section aria-label="Perfect cats">
          <h2>Already perfect</h2>
          <CatNames cats={perfect} />
        </section>
      )}
      {lines.map((line, i) => (
        <LineSection key={i} line={line} number={i + 1} />
      ))}
    </div>
  );
}

/** Works out who to breed, and in what order, to get cats with 7 in every stat. */
export function PerfectPlanner() {
  const { plan, isWorking, problem } = useSevensPlan();
  const maxRisk = usePlannerStore((state) => state.maxRisk);
  return (
    <div className={layout.column}>
      <header className={toolbar.toolbar}>
        <h2>Perfect 7 planner</h2>
        <span className={toolbar.count} role="status">
          {isWorking ? 'Working out who to breed' : plan && `${plan.perfect.length} perfect cats`}
        </span>
        <RoomSelect />
        <RiskSelect value={maxRisk} onChange={(limit) => usePlannerStore.setState({ maxRisk: limit })} />
      </header>
      <div className={layout.scroller}>
        {problem !== null && <p className={layout.empty}>The plan could not be worked out: {problem}</p>}
        {plan && <Plan plan={plan} />}
      </div>
      <DetailsPanel />
    </div>
  );
}
