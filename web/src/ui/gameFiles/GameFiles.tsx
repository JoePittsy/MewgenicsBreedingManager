import { useState } from 'react';
import { CopyButton } from '../shared/CopyButton';
import { FilePicker } from '../shared/FilePicker';
import styles from './GameFiles.module.css';
import { type GameTextZip, zipGameText } from './zipGameText';

const USUAL_PATH = 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Mewgenics\\resources.gpak';
const ZIP_NAME = 'mewgenics-game-text.zip';

function download(blob: Blob): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = ZIP_NAME;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

function describe({ blob, fileCount }: GameTextZip): string {
  return `Done. ${ZIP_NAME} is in your downloads: ${fileCount} text files, ${(blob.size / 1e6).toFixed(1)} MB.`;
}

/** For whoever looks after the site: gets the game's text out of its archive after a game update. */
export function GameFiles() {
  const [message, setMessage] = useState('');
  const extract = async (gpak: File) => {
    setMessage('Reading the text files…');
    try {
      const zip = await zipGameText(gpak);
      download(zip.blob);
      setMessage(describe(zip));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <main className={styles.page}>
      <h1>Get the game&apos;s text files</h1>
      <p>
        Makes a small zip of the names, descriptions and numbers inside the game. It skips the art and sound, so it
        takes seconds even though the file is several gigabytes. Nothing is uploaded.
      </p>
      <ol>
        <li>
          <CopyButton label="Copy the usual path" text={USUAL_PATH} />
        </li>
        <li>
          <FilePicker label="Choose resources.gpak" accept=".gpak" onPick={(file) => void extract(file)} />
        </li>
        <li>Paste the path into the File name box and press Enter.</li>
      </ol>
      <p role="status">{message}</p>
      <p className={styles.hint}>
        Not there? In Steam, right-click Mewgenics, then choose Manage and Browse local files to see where it is.
      </p>
    </main>
  );
}
