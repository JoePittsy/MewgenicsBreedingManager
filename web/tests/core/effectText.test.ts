import { expect, it } from 'vitest';
import { splitEffect } from '../../src/core/cats/effectText';

it('tells what an ability adds from what it does', () => {
  expect(splitEffect("-1 DEX, +4 CON, -1 INT. Tank abilities are offered when you level up.")).toEqual({
    bonuses: ['-1 DEX', '+4 CON', '-1 INT'],
    rest: 'Tank abilities are offered when you level up.',
  });
  expect(splitEffect('+1 SPD')).toEqual({ bonuses: ['+1 SPD'], rest: '' });
});

it('leaves bonuses with a condition in their sentence', () => {
  const text = 'When you eat food, gain +1 STR. Then +1 to a random stat.';
  expect(splitEffect(text)).toEqual({ bonuses: [], rest: text });
});
