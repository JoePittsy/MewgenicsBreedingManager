import { toggleMark, useNotesStore } from '../../state/notesStore';
import { MARKS } from '../../storage/notes';
import { Button } from '../shared/Button';
import { MARK_STYLES } from '../shared/markStyles';
import styles from './DetailsPanel.module.css';

export function MarkButtons({ catId }: { catId: string }) {
  const marks = useNotesStore((state) => state.notes[catId]?.marks);
  return (
    <div className={styles.buttons}>
      {MARKS.map((mark) => {
        const { name, icon, shortcut } = MARK_STYLES[mark];
        return (
          <Button
            key={mark}
            icon={icon}
            pressed={marks?.includes(mark) ?? false}
            title={`Shortcut in the table: ${shortcut.toUpperCase()}`}
            onClick={() => toggleMark(catId, mark)}
          >
            {name}
          </Button>
        );
      })}
    </div>
  );
}
