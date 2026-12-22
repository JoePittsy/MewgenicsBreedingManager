/** A save file on the player's computer, seen through whatever access the browser gives us. */
export interface SaveFile {
  /** Tells apart saves in different folders that share a file name. */
  path: string;
  file: File;
}

/** Somewhere saves are read from. Nothing here can write to the player's files. */
export interface SaveSource {
  /** Whether later changes to the files can be seen. */
  isLive: boolean;
  /** Finds the saves as they are right now, most recently played first. */
  list(): Promise<SaveFile[]>;
}

export function byLastPlayed(a: SaveFile, b: SaveFile): number {
  return b.file.lastModified - a.file.lastModified;
}

/** A single upload. The browser only lets us see the file as it was when chosen. */
export function uploadSource(file: File): SaveSource {
  // Steam puts the folders of a save in the name of its download, such as `Glaiel Games_Mewgenics_123_saves_steamcampaign01.sav`.
  const path = file.name.replace(/^.*_saves_/, '');
  return { isLive: false, list: () => Promise.resolve([{ path, file }]) };
}
