"""Scores a save with the desktop app's Detailed and Simple Scoring, with every weight in use.

`tests/golden/scoringSetup.ts` holds the same setup for the web version. Keep the two alike.
"""
from save_parser import STAT_NAMES, apply_pedigree_inbreeding, risk_percent

from breed_priority.complex_weights.evaluator import build_cat_trait_set, compute_cw_matches
from breed_priority.complex_weights.model import ComplexWeight
from breed_priority.recompute_helpers import build_relationship_maps, compute_all_scores, compute_seven_sets
from breed_priority.scoring import BREED_PRIORITY_WEIGHTS, SCORE_COLUMNS
from mewgenics.views.manual_scoring import _DEFAULT_CONFIG, compute_cat_score

WEIGHTS = {
    **BREED_PRIORITY_WEIGHTS,
    "stat_7_threshold": 3.0, "stat_count_threshold": 6.0, "seven_sub": -1.5, "seven_sub_threshold": 2.0,
    "cha_low": -1.0, "age_threshold": 4.0, "gay_pref": 0.7, "bi_pref": 0.3, "gene_risk_threshold": 3.0,
    "love_interest_room": 0.4, "rivalry_room": -0.6,
}

RULES = [ComplexWeight.from_dict({"name": "", "delta": 1, **rule}) for rule in (
    {"logic": "AND", "conditions": [
        {"field": "gender", "operator": "==", "value": "f"}, {"field": "stat_sum", "operator": ">=", "value": 35},
    ]},
    {"logic": "OR", "conditions": [
        {"field": "stat:STR", "operator": "==", "value": 7}, {"field": "libido", "operator": "!=", "value": "normal"},
    ]},
    {"logic": "AND", "conditions": [
        {"field": "score", "operator": ">", "value": 8}, {"field": "gene_risk", "operator": "<", "value": 10},
    ]},
    {"logic": "AND", "conditions": [
        {"field": "age", "operator": "<=", "value": 6}, {"field": "sexuality", "operator": "!=", "value": "straight"},
    ]},
)]


# Body parts that the web version calls something else.
GROUPS = {"fur": "texture"}


def rating(key):
    """A rating for any trait, spread evenly over the five kinds."""
    return (2, 1, 0, -1, None)[sum(map(ord, key)) % 5]


def use_plain_trait_names(cat):
    """The desktop app tells mutations apart by names that vary from cat to cat, so use the web version's instead."""
    keys = {
        is_defect: {(GROUPS.get(entry["group_key"], entry["group_key"]), entry["mutation_id"]) for entry in cat.visual_mutation_entries
                    if entry["is_defect"] == is_defect}
        for is_defect in (False, True)
    }
    cat.mutations = sorted(f"mutation:{group}:{mutation_id}" for group, mutation_id in keys[False])
    cat.defects = sorted({f"defect:{group}" for group, _ in keys[True]})


def describe_detailed(house):
    scope = [cat for cat in house if cat.db_key % 3]
    scope_ids = {id(cat) for cat in scope}
    hated_by, _ = build_relationship_maps(house)
    traits = {trait for cat in house for trait in build_cat_trait_set(cat)}
    memo = {}
    results, *_ = compute_all_scores(
        house, scope, scope_ids, *compute_seven_sets(house, scope_ids), hated_by,
        {trait: rating(trait) for trait in traits}, list(STAT_NAMES), WEIGHTS,
        # Which cats can pair up is tested by itself, as the web version follows the game more closely.
        can_breed_fn=lambda a, b: (True, ""), gene_risk_lookup=lambda a, b: risk_percent(a, b, memo),
    )
    rows = {}
    for cat in house:
        score = results[id(cat)]
        matches = compute_cw_matches(
            RULES, cat, cat.base_stats, build_cat_trait_set(cat), score.scope_gene_risk, score.total)
        rows[cat.db_key] = [
            *(round(sum(score.subtotals[key] for key in keys), 4) for _, keys in SCORE_COLUMNS),
            round(score.total, 4), [matched for matched, _ in matches],
        ]
    return rows


def describe_simple(house):
    config = {
        **_DEFAULT_CONFIG, "extra_spell_weight": 2, "passive_weight": 3,
        "desired_mutations": [key for cat in house for key in cat.mutations if rating(key) in (1, 2)],
        "undesired_mutations": [key for cat in house for key in cat.mutations if rating(key) == -1],
        "desired_disorders": [key for cat in house for key in cat.disorders if rating(key) in (1, 2)],
        "undesired_disorders": [key for cat in house for key in cat.disorders if rating(key) == -1],
    }
    return {cat.db_key: compute_cat_score(cat, config)[0] for cat in house}


def describe_scores(save):
    apply_pedigree_inbreeding(save.cats)
    house = [cat for cat in save.cats if cat.status == "In House"]
    for cat in save.cats:
        # The desktop app still counts a cat that has died as being in the last room it was in.
        cat.room = cat.room if cat.status == "In House" else None
    for cat in house:
        use_plain_trait_names(cat)
    return {"detailed": describe_detailed(house), "simple": describe_simple(house)}
