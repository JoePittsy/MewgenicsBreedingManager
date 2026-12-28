import { describe, expect, it } from 'vitest';
import { readBackup } from '../../src/storage/backup';
import { readDesktopNotes } from '../../src/storage/desktopNotes';
import { mergeNotes, withNote } from '../../src/storage/notes';

describe('notes', () => {
  it('forgets a cat once it has no marks or tags', () => {
    const notes = withNote({}, 'a', { marks: ['pinned'], tags: [] });
    expect(withNote(notes, 'a', { marks: [], tags: [] })).toEqual({});
  });

  it('merges without losing or repeating anything', () => {
    const merged = mergeNotes(
      { a: { marks: ['pinned'], tags: ['x'] } },
      { a: { marks: ['pinned', 'blocked'], tags: ['y'] }, b: { marks: [], tags: ['x'] } },
    );
    expect(merged).toEqual({ a: { marks: ['pinned', 'blocked'], tags: ['x', 'y'] }, b: { marks: [], tags: ['x'] } });
  });
});

describe('desktop app files', () => {
  it('reads marks and tags for each cat', () => {
    const files = new Map([
      ['.pinned', '11\r\n12\r\n'],
      ['.blacklist', '12\n'],
      ['.tags.json', '{"11": ["t1"], "13": "not a list"}'],
    ]);
    expect(readDesktopNotes(files)).toEqual({
      11: { marks: ['pinned'], tags: ['t1'] },
      12: { marks: ['pinned', 'blocked'], tags: [] },
    });
  });
});

describe('backups', () => {
  const read = (value: unknown) => readBackup(JSON.stringify(value));

  it('drops anything it does not recognise', () => {
    const { notes, tags } = read({
      app: 'mewgenics-breeding-manager',
      notes: { campaign: { 11: { marks: ['pinned', 'unheard of'], tags: ['t1'] } } },
      tags: [{ id: 't1', name: 'Tank', color: 'url(evil)' }, { name: 'No id' }],
    });
    expect(notes).toEqual({ campaign: { 11: { marks: ['pinned'], tags: ['t1'] } } });
    expect(tags).toEqual([{ id: 't1', name: 'Tank', color: '#777777' }]);
  });

  it("reads tags from the desktop app's settings", () => {
    const { tags } = read({ tag_definitions: [{ id: 't1', name: '', color: '#ff0088' }] });
    expect(tags).toEqual([{ id: 't1', name: 't1', color: '#ff0088' }]);
  });

  it('refuses other files', () => {
    expect(() => read({ something: 'else' })).toThrow('not a backup');
    expect(() => readBackup('not json')).toThrow();
  });
});
