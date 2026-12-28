import { uploadSource } from '../../live/saveSource';
import { connect } from '../../state/saveActions';
import { FilePicker } from '../shared/FilePicker';

/** Opens one save, as it is now. */
export function FileSteps() {
  return (
    <>
      <FilePicker label="Choose save file" accept=".sav" onPick={(file) => connect(uploadSource(file))} />
      <p data-tone="quiet">Stays as it is until you load a newer one.</p>
    </>
  );
}
