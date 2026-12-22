const PAGE = 10;

/** Where a key leads in a list, or -1 if it leads nowhere. Nothing being chosen yet counts as just before the first. */
export function nextIndex(key: string, current: number, last: number): number {
  const targets: Record<string, number> = {
    ArrowUp: current - 1,
    ArrowDown: current + 1,
    PageUp: current - PAGE,
    PageDown: current + PAGE,
    Home: 0,
    End: last,
  };
  const target = targets[key];
  return target === undefined || last < 0 ? -1 : Math.min(Math.max(target, 0), last);
}
