import { type KeyboardEvent, type ReactNode, useMemo, useRef, useState } from 'react';
import { GENDER_LETTERS } from '../../core/cats/labels';
import { matchesSearch, toSearchWords } from '../../core/cats/search';
import { sortBy } from '../../core/cats/sorting';
import type { Cat } from '../../core/model/cat';
import { useCats } from '../../state/visibleCats';
import inputs from '../shared/Input.module.css';
import { useVirtualRows } from '../table/useVirtualRows';
import styles from './CatPicker.module.css';

const ROW_HEIGHT = 26;
const BY_NAME = [{ column: 'name', descending: false }];

interface CatPickerProps {
  chosen: Cat | null;
  onChoose(cat: Cat): void;
  /** Also offer cats that have died or left. */
  canShowGone?: boolean;
  /** Buttons to show above the list. */
  children?: ReactNode;
}

function useListedCats(search: string, showsGone: boolean): readonly Cat[] {
  const cats = useCats();
  return useMemo(() => {
    const words = toSearchWords(search);
    const listed = cats.filter((cat) => (showsGone || cat.status !== 'gone') && matchesSearch(cat, words));
    return sortBy(listed, BY_NAME, (cat) => cat.name);
  }, [cats, search, showsGone]);
}

function CatList({ cats, chosen, onChoose }: Pick<CatPickerProps, 'chosen' | 'onChoose'> & { cats: readonly Cat[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const { first, end } = useVirtualRows(scroller, cats.length, ROW_HEIGHT);
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const next = step && cats[chosen ? cats.indexOf(chosen) + step : 0];
    if (!step || !next) return;
    event.preventDefault();
    onChoose(next);
    const top = cats.indexOf(next) * ROW_HEIGHT;
    const { scrollTop = 0, clientHeight = 0 } = scroller.current ?? {};
    if (top < scrollTop || top + ROW_HEIGHT > scrollTop + clientHeight) scroller.current?.scrollTo({ top });
  };
  return (
    <div ref={scroller} className={styles.scroller} role="listbox" aria-label="Cats" tabIndex={0} onKeyDown={onKeyDown}>
      <div style={{ height: cats.length * ROW_HEIGHT, paddingTop: first * ROW_HEIGHT }}>
        {cats.slice(first, end).map((cat) => (
          <div
            key={cat.key}
            role="option"
            aria-selected={cat === chosen}
            className={styles.cat}
            data-tone={cat.status === 'gone' ? 'muted' : undefined}
            onClick={() => onChoose(cat)}
          >
            <span className={styles.name}>{cat.name}</span>
            <span className={styles.sex}>{GENDER_LETTERS[cat.gender]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A searchable list for choosing one cat. */
export function CatPicker({ chosen, onChoose, canShowGone = false, children }: CatPickerProps) {
  const [search, setSearch] = useState('');
  const [showsGone, setShowsGone] = useState(false);
  const cats = useListedCats(search, showsGone);
  return (
    <aside className={styles.picker} aria-label="Choose a cat">
      <input
        type="search"
        className={inputs.input}
        placeholder={`Search ${cats.length} cats`}
        aria-label="Search the cats to choose from"
        value={search}
        onChange={({ target }) => setSearch(target.value)}
      />
      {canShowGone && (
        <label>
          <input type="checkbox" checked={showsGone} onChange={() => setShowsGone(!showsGone)} /> Include gone cats
        </label>
      )}
      {children}
      <CatList cats={cats} chosen={chosen} onChoose={onChoose} />
    </aside>
  );
}
