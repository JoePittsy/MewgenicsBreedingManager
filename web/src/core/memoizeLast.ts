/** Remembers the last answer, for slow work that several parts of the page ask for with the same input. */
export function memoizeLast<Input extends readonly unknown[], Result>(
  work: (...input: Input) => Result,
): (...input: Input) => Result {
  let last: { input: Input; result: Result } | undefined;
  return (...input) => {
    if (!last || input.some((value, i) => value !== last?.input[i])) last = { input, result: work(...input) };
    return last.result;
  };
}
