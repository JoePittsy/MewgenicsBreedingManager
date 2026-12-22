import { type CatScore, toCatScore } from './catScore';
import { type Facts, meets } from './conditions';
import type { Case, Criterion, Finding } from './criteria/criterion';
import { judgeRisk, judgeTraits } from './criteria/genes';
import { judgeAge, judgeAggression, judgeLibido, judgeSex, judgeSexuality } from './criteria/nature';
import { judgeLove, judgeRivals } from './criteria/relations';
import { judgeCharisma, judgeHighStats, judgeOutclassed, judgeRareSevens, judgeTotal } from './criteria/stats';
import type { Scope } from './scope';
import type { DetailedSetup, Rule } from './setup';

const CRITERIA = {
  total: judgeTotal,
  rareSevens: judgeRareSevens,
  highStats: judgeHighStats,
  outclassed: judgeOutclassed,
  charisma: judgeCharisma,
  traits: judgeTraits,
  risk: judgeRisk,
  age: judgeAge,
  sex: judgeSex,
  sexuality: judgeSexuality,
  libido: judgeLibido,
  aggression: judgeAggression,
  love: judgeLove,
  rivals: judgeRivals,
} satisfies Record<string, Criterion>;

export type CriterionId = keyof typeof CRITERIA;

/** Where a rule's points go among a score's findings. */
export function ruleColumn({ id }: Rule): string {
  return `rule:${id}`;
}

export function activeRules(rules: readonly Rule[]): Rule[] {
  return rules.filter(({ isOn, conditions }) => isOn && conditions.length > 0);
}

function applyRule(rule: Rule, facts: Facts): Finding {
  const { name, points } = rule;
  return meets(rule, facts) ? { value: 'Yes', reasons: [{ points, text: name || 'Custom rule' }] } : { value: null, reasons: [] };
}

/** Rates each cat by how much it adds to the cats in scope. */
export function scoreInDetail(
  scope: Scope,
  risks: ReadonlyMap<number, number>,
  { weights, ratings, rules }: Pick<DetailedSetup, 'weights' | 'ratings' | 'rules'>,
): CatScore[] {
  const inUse = activeRules(rules);
  return scope.subjects.map((subject) => {
    const risk = risks.get(subject.cat.key) ?? null;
    const about: Case = { subject, scope, risk, weights, ratings };
    const findings = Object.fromEntries(Object.entries(CRITERIA).map(([id, judge]) => [id, judge(about)]));
    const base = toCatScore(subject.cat, findings);
    if (inUse.length === 0) return base;
    // Rules see the score before any rule, so the order they are in makes no difference.
    const facts = { subject, scope, risk, score: base.total };
    const extra = inUse.map((rule) => [ruleColumn(rule), applyRule(rule, facts)] as const);
    return toCatScore(subject.cat, { ...findings, ...Object.fromEntries(extra) });
  });
}

/** Leaves out cats that do not pass the player's filter. */
export function filterScores(
  scores: readonly CatScore[],
  scope: Scope,
  risks: ReadonlyMap<number, number>,
  { filter, hidesOthers }: Pick<DetailedSetup, 'filter' | 'hidesOthers'>,
): readonly CatScore[] {
  const isFiltered = filter.isOn && filter.conditions.length > 0;
  return scores.filter(({ cat, total }, i) => {
    const subject = scope.subjects[i];
    if (!subject || (hidesOthers && !subject.isInScope)) return false;
    return !isFiltered || meets(filter, { subject, scope, risk: risks.get(cat.key) ?? null, score: total });
  });
}
