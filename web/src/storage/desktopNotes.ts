import { EMPTY_NOTE, type Mark, mergeNotes, type Notes } from './notes';

/** Files the desktop app keeps beside each save, listing one cat id per line. */
const MARK_FILES: Record<string, Mark> = {
  '.pinned': 'pinned',
  '.mustbreed': 'mustBreed',
  '.blacklist': 'blocked',
};
const TAGS_FILE = '.tags.json';

/** Endings of every desktop file worth reading. */
export const DESKTOP_FILE_ENDINGS: readonly string[] = [...Object.keys(MARK_FILES), TAGS_FILE];

function readMarks(text: string, mark: Mark): Notes {
  const ids = text.split(/\s+/).filter(Boolean);
  return Object.fromEntries(ids.map((id) => [id, { ...EMPTY_NOTE, marks: [mark] }]));
}

function readTags(text: string): Notes {
  const tagsByCat = JSON.parse(text) as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(tagsByCat)
      .filter((entry): entry is [string, unknown[]] => Array.isArray(entry[1]))
      .map(([id, tags]) => [id, { ...EMPTY_NOTE, tags: tags.map(String) }]),
  );
}

/** Reads the desktop app's notes for one save. `files` holds each file's text by its ending. */
export function readDesktopNotes(files: ReadonlyMap<string, string>): Notes {
  let notes: Notes = {};
  for (const [ending, text] of files) {
    const mark = MARK_FILES[ending];
    notes = mergeNotes(notes, mark ? readMarks(text, mark) : readTags(text));
  }
  return notes;
}
