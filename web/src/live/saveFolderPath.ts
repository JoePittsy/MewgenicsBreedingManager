export interface SaveFolder {
  path: string;
  /** What to do once the path is copied. */
  steps: readonly string[];
}

const WINDOWS: SaveFolder = {
  path: '%APPDATA%\\Glaiel Games\\Mewgenics',
  steps: [
    'Press Win + E to open File Explorer',
    'Press Ctrl + L, then Ctrl + V, then Enter',
    'Drag the folder with a long number for a name onto this page',
  ],
};

const LINUX: SaveFolder = {
  path: '~/.steam/steam/steamapps/compatdata/686060/pfx/drive_c/users/steamuser/AppData/Roaming/Glaiel Games/Mewgenics',
  steps: [
    'Open your file manager',
    'Press Ctrl + L, then Ctrl + V, then Enter',
    'Drag the folder with a long number for a name onto this page',
  ],
};

/** Where the game keeps its saves on this kind of computer. */
export function findSaveFolder(userAgent: string): SaveFolder {
  const isLinux = userAgent.includes('Linux') && !userAgent.includes('Android');
  return isLinux ? LINUX : WINDOWS;
}
