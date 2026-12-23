import type { Rarity } from '../../core/model/gameData';
import { capitalised } from '../../core/text';
import styles from './RarityShape.module.css';

const SQUARE = 'M8 10 91 8 93 91 10 93z';
const SHAPES: Record<Rarity, string> = {
  uncommon: 'M50 7C75 6 93 26 93 50S75 93 50 93 7 75 7 51 26 8 50 7z',
  rare: 'M51 6 95 89 5 92z',
  'very rare': 'M52 4 96 49 49 96 4 51z',
  quest: SQUARE,
  'side quest': SQUARE,
  cursed:
    'M78 41Q98 50 78 59Q86 76 68 74Q66 98 50 81Q37 92 33 73Q10 79 21 59Q4 50 21 40Q8 20 33 27Q37 10 50 20Q65 3 68 25Q86 24 78 41zM83 17a5 5 0 1 0 10 0a5 5 0 1 0 -10 0zM8 26a4 4 0 1 0 8 0a4 4 0 1 0 -8 0zM9 82a5 5 0 1 0 10 0a5 5 0 1 0 -10 0zM69 93a4 4 0 1 0 8 0a4 4 0 1 0 -8 0zM27 8a3 3 0 1 0 6 0a3 3 0 1 0 -6 0z',
};

/** What the game shows behind an item, by how rare it is. Fills the box around it. */
export function RarityShape({ rarity }: { rarity: Rarity }) {
  return (
    <svg className={styles.shape} data-rarity={rarity} viewBox="0 0 100 100" role="img" aria-label={capitalised(rarity)}>
      <path d={SHAPES[rarity]} />
    </svg>
  );
}
