import type { ComponentType } from 'react';
import { usePairedPc } from '../../state/pairedPc';
import { RELAY } from '../../state/saveActions';
import { useIsTouch } from '../../state/screen';
import { changeSetting, useSettingsStore } from '../../state/settingsStore';
import type { LoadWay } from '../../storage/settings';
import { Segments } from '../shared/Segments';
import { FileSteps } from './FileSteps';
import { FolderSteps } from './FolderSteps';
import { PairSteps } from './PairSteps';
import styles from './Steps.module.css';
import { SteamSteps } from './SteamSteps';

/** The best one first. */
const WAYS: readonly { id: LoadWay; name: string; Steps: ComponentType }[] = [
  { id: 'mod', name: 'Mod', Steps: PairSteps },
  { id: 'folder', name: 'Folder', Steps: FolderSteps },
  { id: 'steam', name: 'Steam', Steps: SteamSteps },
  { id: 'file', name: 'File', Steps: FileSteps },
];

/** The ways that work here. Phones and tablets have no save folder, and a device pairs with one PC at a time. */
function useWays() {
  const isTouch = useIsTouch();
  const isPaired = usePairedPc((state) => state.pc !== null);
  const isLeftOut = { mod: !RELAY || isPaired, folder: isTouch, steam: false, file: false };
  return WAYS.filter(({ id }) => !isLeftOut[id]);
}

/** Every way to load a save, one at a time. It opens on the one that the player chose last. */
export function LoadSave() {
  const ways = useWays();
  const chosen = useSettingsStore((state) => state.loadWay);
  const way = ways.find(({ id }) => id === chosen) ?? ways[0];
  if (!way) return null;
  return (
    <div className={styles.way}>
      <Segments label="How to load it" options={ways} value={way.id} onChange={(id) => changeSetting('loadWay', id)} />
      <way.Steps />
    </div>
  );
}
