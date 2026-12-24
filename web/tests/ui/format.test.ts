import { expect, test } from 'vitest';
import { averaged } from '../../src/ui/shared/format';

test('averages have a decimal only where it says something', () => {
  expect([0, 0.04, 0.05, 0.5, 4.06, 9.94, 10, 79.6].map(averaged)).toEqual(['0', '0', '0.1', '0.5', '4.1', '9.9', '10', '80']);
});
