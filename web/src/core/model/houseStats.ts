/** What furniture does for the room it is in. Appeal counts for the whole house. */
export const HOUSE_STATS = ['comfort', 'stimulation', 'appeal', 'health', 'mutation'] as const;

export type HouseStat = (typeof HOUSE_STATS)[number];

export type HouseStatValues = Record<HouseStat, number>;
