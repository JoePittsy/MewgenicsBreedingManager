import type { TraitCount } from '../../../core/scoring/catTraits';
import { type Rating, ratingOf, RATINGS, type Ratings } from '../../../core/scoring/ratings';
import { changeDetailed, useProfile } from '../../../state/scoringProfiles';
import styles from './Setup.module.css';
import { TraitList } from '../../traits/TraitList';
import { RATING_NAMES } from '../../traits/traitNames';

function rate(ratings: Ratings, key: string, rating: Rating): void {
  const { [key]: previous, ...others } = ratings;
  // Clicking the same rating again takes it off.
  changeDetailed({ ratings: previous === rating ? others : { ...others, [key]: rating } });
}

function RatingButtons({ trait: { key, name }, ratings }: { trait: TraitCount; ratings: Ratings }) {
  const current = ratingOf(ratings, key);
  return (
    <div className={styles.ratings} role="group" aria-label={`Rating of ${name}`}>
      {RATINGS.map((rating) => (
        <button
          key={rating}
          type="button"
          data-rating={rating}
          aria-pressed={rating === current}
          onClick={() => rate(ratings, key, rating)}
        >
          {RATING_NAMES[rating]}
        </button>
      ))}
    </div>
  );
}

/** How much the player wants each trait, for Detailed scoring. */
export function RatingsTab() {
  const { ratings } = useProfile().detailed;
  return (
    <>
      <p className={styles.hint}>Top and good traits are worth more the fewer cats have them.</p>
      <TraitList isDone={({ key }) => ratingOf(ratings, key) !== undefined}>
        {(trait) => <RatingButtons trait={trait} ratings={ratings} />}
      </TraitList>
    </>
  );
}
