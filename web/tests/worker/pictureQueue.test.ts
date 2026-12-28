import { describe, expect, it } from 'vitest';
import { PictureQueue } from '../../src/worker/pictureQueue';

const wanted = () => new AbortController().signal;
const tick = () => new Promise((resolve) => setTimeout(resolve));

/** Pictures that are only finished when told to be. */
function makeArtist() {
  const started: string[] = [];
  const finish = new Map<string, () => void>();
  const draw = (key: string) => () => {
    started.push(key);
    return new Promise<string>((resolve) => finish.set(key, () => resolve(key)));
  };
  return { started, finish, draw };
}

describe('PictureQueue', () => {
  it('draws the same picture only once', async () => {
    const queue = new PictureQueue<string>();
    const { started, finish, draw } = makeArtist();
    const both = Promise.all([queue.get('a', draw('a'), wanted()), queue.get('a', draw('a'), wanted())]);
    finish.get('a')?.();
    expect(await both).toEqual(['a', 'a']);
    expect(started).toEqual(['a']);
  });

  it('draws a few at once, and skips those that nobody wants any more', async () => {
    const queue = new PictureQueue<string>();
    const { started, finish, draw } = makeArtist();
    const passing = new AbortController();
    for (const key of 'abcdef') void queue.get(key, draw(key), wanted());
    void queue.get('passed', draw('passed'), passing.signal);
    void queue.get('shared', draw('shared'), passing.signal);
    void queue.get('shared', draw('shared'), wanted());
    expect(started.join('')).toBe('abcdef');
    passing.abort();
    finish.get('a')?.();
    finish.get('b')?.();
    await tick();
    expect(started.slice(6)).toEqual(['shared']);
  });

  it('tries again after a failure', async () => {
    const queue = new PictureQueue<string>();
    await expect(queue.get('a', () => Promise.reject(new Error('offline')), wanted())).rejects.toThrow('offline');
    await tick();
    expect(await queue.get('a', () => Promise.resolve('a'), wanted())).toBe('a');
  });
});
