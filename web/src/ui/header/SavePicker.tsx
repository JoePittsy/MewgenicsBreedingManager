import { chooseSave } from '../../state/saveActions';
import { useSaveStore } from '../../state/saveStore';
import styles from './Header.module.css';

/** Shows which save is open, and offers the others when the folder holds several. */
export function SavePicker() {
  const fileName = useSaveStore((state) => state.open?.fileName);
  const available = useSaveStore((state) => state.available);
  const chosenPath = useSaveStore((state) => state.chosenPath);
  if (available.length < 2) return <strong className={styles.name}>{fileName}</strong>;
  return (
    <select
      className={styles.saves}
      aria-label="Save file"
      value={chosenPath ?? available[0]}
      onChange={({ target }) => chooseSave(target.value)}
    >
      {available.map((path) => (
        <option key={path} value={path}>
          {path.split('/').at(-1)}
        </option>
      ))}
    </select>
  );
}
