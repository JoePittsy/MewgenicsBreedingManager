import { create } from 'zustand';
import { type GameData, NO_GAME_DATA } from '../core/model/gameData';

/** Data from the game's own files. Empty until the site has a way to load it. */
export const useGameData = create<GameData>(() => NO_GAME_DATA);
