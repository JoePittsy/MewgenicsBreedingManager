import { useRef, useState } from 'react';
import type { Cat } from '../../core/model/cat';
import { selectCats } from '../../state/viewStore';
import { Button } from '../shared/Button';
import { CatFace } from '../shared/CatFace';
import { CatLinks } from '../shared/CatLinks';
import { useFit } from '../shared/useFit';
import styles from './RoomCats.module.css';
import type { RoomView } from './useRoomViews';

const FACE_SIZE = 54;
const GAP = 8;
/** Room for "and 120 more", counted in faces. */
const MORE_SIZE = 2;

function Face({ cat, isMoving }: { cat: Cat; isMoving: boolean }) {
  return (
    <button
      type="button"
      className={styles.face}
      title={cat.name}
      aria-label={cat.name}
      data-moving={isMoving || undefined}
      onClick={() => selectCats([cat.key])}
    >
      <CatFace cat={cat} size={FACE_SIZE} />
    </button>
  );
}

function Named({ title, cats }: { title: string; cats: readonly Cat[] }) {
  if (cats.length === 0) return null;
  return (
    <div>
      <h3>{title}</h3>
      <CatLinks keys={cats.map(({ key }) => key)} />
    </div>
  );
}

/** Who is in a room, with those that move first. Shows as many faces as fit, or everyone by name. */
export function RoomCats({ view: { moving, staying, planned } }: { view: RoomView }) {
  const row = useRef<HTMLDivElement>(null);
  const fit = useFit(row, FACE_SIZE + GAP);
  const [isOpen, setIsOpen] = useState(false);
  const cats = [...moving, ...staying];
  const shown = cats.length > fit ? cats.slice(0, Math.max(fit - MORE_SIZE, 1)) : cats;
  return (
    <div ref={row} className={isOpen ? styles.named : styles.faces}>
      {isOpen && (
        <>
          <Named title={planned ? 'Moving in' : 'Moving out'} cats={moving} />
          <Named title="Staying" cats={staying} />
          <Button isSmall onClick={() => setIsOpen(false)}>
            Show fewer
          </Button>
        </>
      )}
      {!isOpen && shown.map((cat, i) => <Face key={cat.key} cat={cat} isMoving={i < moving.length} />)}
      {!isOpen && shown.length < cats.length && (
        <button type="button" className={styles.more} onClick={() => setIsOpen(true)}>
          and {cats.length - shown.length} more
        </button>
      )}
      {cats.length === 0 && <p data-tone="quiet">Nobody</p>}
    </div>
  );
}
