import { findSaveFolder } from '../../live/saveFolderPath';
import { CopyButton } from './CopyButton';

/** Browsers will not open a folder for a web page, so the next best thing is one paste away. */
export function CopyPathButton({ look }: { look?: 'primary' | 'plain' }) {
  return <CopyButton label="Copy save folder path" text={findSaveFolder(navigator.userAgent).path} look={look} />;
}
