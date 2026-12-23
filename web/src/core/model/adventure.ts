/** How a cat is holding up on an adventure. */
export interface PartyMember {
  /** The cat's own key. */
  key: number;
  level: number;
  /** Health left, or null when the cat is unhurt. */
  health: number | null;
  /** Positions in the list of injuries. One that the cat has twice is listed twice. */
  injuries: readonly number[];
  /** Ids of the items it wears, from head to trinket. */
  items: readonly string[];
  /** What it takes into its next fight, such as `Fear 1`. */
  carriedEffects: readonly string[];
  /** Ids of the areas it has made it through. */
  areasCleared: readonly string[];
}

/** The adventure in progress when a save was made. Holds nothing about what lies ahead. */
export interface Adventure {
  /** Empty when the game has not named the party. */
  teamName: string;
  /** Id of the area the party is in, such as `sewers`. Empty when unknown. */
  area: string;
  /** The cats still in it. */
  party: readonly PartyMember[];
  /** Keys of the cats that set out and did not make it this far. */
  lost: readonly number[];
  coins: number;
  food: number;
  furnitureBoxes: number;
  /** Ids of the items being carried but not worn. */
  backpack: readonly string[];
  /** Ids of the areas that the player has opened up, on this adventure or before. */
  unlocked: readonly string[];
  /** Whether areas have a hard path to choose, which the player opens up early on. */
  hasHardPaths: boolean;
  /** By area that the game keeps count of: the classes that the player has finished it with. */
  finishedWith: Readonly<Record<string, readonly string[]>>;
}
