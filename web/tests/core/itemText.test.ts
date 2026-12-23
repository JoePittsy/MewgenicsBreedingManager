import { describe, expect, it } from 'vitest';
import { splitItemText } from '../../src/core/adventure/itemText';

describe('splitItemText', () => {
  it('tells bonuses, effects and properties apart', () => {
    expect(splitItemText('+1 Bleed Thorns.\nYour Basic Attack inflicts Bleed.\nFragile, Brittle, Flammable, Melts in Water.')).toEqual({
      bonuses: ['+1 Bleed Thorns'],
      effects: ['Your Basic Attack inflicts Bleed.'],
      properties: ['Fragile', 'Brittle', 'Flammable', 'Melts in Water'],
    });
  });

  it('looks at each sentence, and at each part of a list', () => {
    expect(splitItemText('+1 Health Regen. 25% chance to find a Clot. Then poop.\n+3 Thorns, Brittle.')).toEqual({
      bonuses: ['+1 Health Regen', '+3 Thorns'],
      effects: ['25% chance to find a Clot. Then poop.'],
      properties: ['Brittle'],
    });
  });

  it('leaves bonuses with a condition in their sentence', () => {
    const text = '+3 Brace while standing in tall grass.';
    expect(splitItemText(text)).toEqual({ bonuses: [], effects: [text], properties: [] });
    expect(splitItemText('')).toEqual({ bonuses: [], effects: [], properties: [] });
  });
});
