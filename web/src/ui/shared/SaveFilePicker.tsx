import { uploadSource } from '../../live/saveSource';
import { connect } from '../../state/saveActions';
import { FilePicker } from './FilePicker';

/** Opens one save, as it is now. */
export function SaveFilePicker({ look }: { look?: 'primary' | 'plain' }) {
  return <FilePicker label="Choose save file" accept=".sav" look={look} onPick={(file) => connect(uploadSource(file))} />;
}
