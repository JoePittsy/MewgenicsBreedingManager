import { useEffect, useState } from 'react';
import { readDrop } from '../live/droppedItem';
import { offerDesktopNotes } from '../state/desktopNotes';
import { connect } from '../state/saveActions';

function carriesFiles(event: DragEvent): boolean {
  return event.dataTransfer?.types.includes('Files') ?? false;
}

/** Accepts a save, or its folder, dropped anywhere on the page. Returns true during a drag. */
export function useSaveDrop(): boolean {
  const [isDragging, setIsDragging] = useState(false);
  useEffect(() => {
    const listeners = new AbortController();
    const { signal } = listeners;
    const over = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault(); // Without this the browser would open the file instead.
      setIsDragging(true);
    };
    const leave = (event: DragEvent) => {
      if (event.relatedTarget === null) setIsDragging(false);
    };
    const drop = (event: DragEvent) => {
      if (!event.dataTransfer || !carriesFiles(event)) return;
      event.preventDefault();
      setIsDragging(false);
      void readDrop(event.dataTransfer)?.then(({ source, folder }) => {
        connect(source);
        offerDesktopNotes(folder);
      });
    };
    window.addEventListener('dragover', over, { signal });
    window.addEventListener('dragleave', leave, { signal });
    window.addEventListener('drop', drop, { signal });
    return () => listeners.abort();
  }, []);
  return isDragging;
}
