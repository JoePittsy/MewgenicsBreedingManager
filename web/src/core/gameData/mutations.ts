import type { MutationInfo } from '../model/gameData';
import body from './mutations/body.json';
import ears from './mutations/ears.json';
import eyebrows from './mutations/eyebrows.json';
import eyes from './mutations/eyes.json';
import head from './mutations/head.json';
import legs from './mutations/legs.json';
import mouth from './mutations/mouth.json';
import tail from './mutations/tail.json';
import texture from './mutations/texture.json';

const LISTS = { body, ears, eyebrows, eyes, head, legs, mouth, tail, texture };

export type MutationList = keyof typeof LISTS;

/** Every mutation in the game, by body part and then by the id used in saves. */
export const MUTATIONS: Record<MutationList, Record<number, MutationInfo>> = LISTS;
