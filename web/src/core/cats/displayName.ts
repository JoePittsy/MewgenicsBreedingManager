/** Turns one of the game's own names, such as `AdventureBox`, into one for people. */
export function displayName(id: string): string {
  return id.replace(/(?<=[a-z])(?=[A-Z])/g, ' ').replace(/(?<=[A-Z])(?=[A-Z][a-z])/g, ' ');
}
