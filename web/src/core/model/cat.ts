import type { StatValues } from './stats';

export type CatStatus = 'house' | 'adventure' | 'gone';
export type Gender = 'male' | 'female' | 'unknown';
export type Sexuality = 'straight' | 'bi' | 'gay';

/** One visual mutation or birth defect, ready to show. Paired limbs are merged into one. */
export interface Mutation {
  /** Body part group, such as `legs`. */
  group: string;
  id: number;
  name: string;
  /** What it does. */
  effect: string;
  /** Change to each stat, or null when there is none. */
  stats: StatValues | null;
  /** Body parts affected, such as `Left Leg`. */
  slots: readonly string[];
  isDefect: boolean;
}

/** What one cat's own row says, before the rest of the save is considered. */
export interface CatRecord {
  /** Row number in the save. Other cats refer to this cat by it. */
  key: number;
  /** Permanent id, used to attach the player's own notes and tags. */
  id: string;
  name: string;
  gender: Gender;
  sexuality: Sexuality;
  /** The exact value behind `sexuality`, from 0 for straight to 1 for gay. */
  sameSexAttraction: number;
  /** 1 to 1.25. Two parents' values multiplied, less 1, is their chance of twins. */
  fertility: number;
  /** What the cat looks like. See `readLook`. */
  look: readonly number[];
  /** Stats at birth. These are what kittens inherit. */
  baseStats: StatValues;
  /** Stats with levelling, injuries and mutations included. */
  totalStats: StatValues;
  /** Whether it has finished an adventure. It can't go on another. */
  isRetired: boolean;
  /** The day it was born, which is before day 0 for the first strays. */
  birthDay: number | null;
  deathDay: number | null;
  /** 0 to 1, or null when the save holds no usable value. */
  aggression: number | null;
  libido: number | null;
  className: string;
  abilities: readonly string[];
  passives: readonly string[];
  /** Upgrade level for each entry in `passives`. */
  passiveTiers: readonly number[];
  disorders: readonly string[];
  mutations: readonly Mutation[];
  defects: readonly Mutation[];
  loverKey: number | null;
  /** 0 to 1. How much more the cat likes its lover, and how much less anyone else. */
  loverAffinity: number;
  haterKey: number | null;
}

/** A cat placed in its house and family. Relatives are given by `key`. */
export interface Cat extends CatRecord {
  status: CatStatus;
  /** Room id, or an empty string when not in the house. */
  room: string;
  parents: readonly [number | null, number | null];
  children: readonly number[];
  /** 0 for a stray, otherwise one more than the later parent. */
  generation: number;
  /** Coefficient of inbreeding: 0.25 for a child of full siblings. */
  inbreeding: number;
  /** Kittens can't have kittens of their own, fight or go on an adventure. */
  isKitten: boolean;
}
