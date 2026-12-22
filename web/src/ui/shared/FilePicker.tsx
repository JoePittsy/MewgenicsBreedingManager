import { useRef } from 'react';
import { Button } from './Button';
import type { IconName } from './iconPaths';

interface FilePickerProps {
  label: string;
  /** File endings to offer, such as `.sav`. */
  accept: string;
  icon?: IconName;
  onPick(file: File): void;
}

export function FilePicker({ label, accept, icon, onPick }: FilePickerProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button icon={icon} onClick={() => input.current?.click()}>
        {label}
      </Button>
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={({ currentTarget }) => {
          const [file] = currentTarget.files ?? [];
          currentTarget.value = ''; // Lets the same file be picked again.
          if (file) onPick(file);
        }}
      />
    </>
  );
}
