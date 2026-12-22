/** How much the player wants a trait. Traits without a rating have not been looked at yet. */
export const RATINGS = ['top', 'good', 'neutral', 'bad'] as const;
export type Rating = (typeof RATINGS)[number];

/** By trait key. */
export type Ratings = Readonly<Record<string, Rating>>;

export function ratingOf(ratings: Ratings, key: string): Rating | undefined {
  // Nobody wants birth defects, so they count against a cat until the player says otherwise.
  return ratings[key] ?? (key.startsWith('defect:') ? 'bad' : undefined);
}
