/** Saves a file to the player's downloads. */
export function download(name: string, content: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers only start reading the file after this function has returned.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
