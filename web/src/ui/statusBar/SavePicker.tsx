import { chooseSave } from '../../state/saveActions';
import { useSaveStore } from '../../state/saveStore';
import inputs from '../shared/Input.module.css';

/** Shows which save is open, and offers the others when the folder holds several. */
export function SavePicker() {
  const fileName = useSaveStore((state) => state.open?.fileName);
  const available = useSaveStore((state) => state.available);
  const chosenPath = useSaveStore((state) => state.chosenPath);
  if (available.length < 2) return <span>{fileName}</span>;
  return (
    <select
      className={inputs.input}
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
