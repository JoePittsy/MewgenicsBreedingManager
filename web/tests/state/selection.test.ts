import { beforeEach, describe, expect, it } from 'vitest';
import { clickCat } from '../../src/state/selectionActions';
import { clearSelection, useViewStore } from '../../src/state/viewStore';

const LISTED = [5, 3, 8, 1, 9];
const NO_KEYS = { ctrlKey: false, metaKey: false, shiftKey: false };
const click = (key: number, held: Partial<typeof NO_KEYS> = {}) => clickCat(key, LISTED, { ...NO_KEYS, ...held });
const selected = () => [...useViewStore.getState().selected];

describe('clicking cats', () => {
  beforeEach(clearSelection);

  it('selects one cat at a time', () => {
    click(3);
    click(8);
    expect(selected()).toEqual([8]);
  });

  it('adds and removes with Ctrl', () => {
    click(3);
    click(9, { ctrlKey: true });
    click(3, { ctrlKey: true });
    expect(selected()).toEqual([9]);
  });

  it('selects a run with Shift, in either direction', () => {
    click(8);
    click(9, { shiftKey: true });
    expect(selected()).toEqual([8, 1, 9]);
    click(5, { shiftKey: true });
    expect(selected()).toEqual([5, 3, 8]);
  });

  it('starts afresh when the last cat clicked is no longer listed', () => {
    clickCat(42, [42], NO_KEYS);
    click(8, { shiftKey: true });
    expect(selected()).toEqual([8]);
  });
});
