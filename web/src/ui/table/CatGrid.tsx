import type { Cat } from '../../core/model/cat';
import { toggleMark } from '../../state/notesStore';
import { clickCat } from '../../state/selectionActions';
import { selectCats, useViewStore } from '../../state/viewStore';
import { MARK_KEYS } from '../marks/markNames';
import { Grid, type GridProps } from './Grid';

/** A table with a cat on each row. Several can be selected, and B, M and P switch their marks on and off. */
export function CatGrid<Item extends { cat: Cat }, Context>(props: GridProps<Item, Context>) {
  const { items } = props;
  const selected = useViewStore((state) => state.selected);
  const lastClicked = useViewStore((state) => state.lastClicked);
  const markSelected = (key: string) => {
    const mark = MARK_KEYS[key.toLowerCase()];
    if (mark) toggleMark(items.filter(({ cat }) => selected.has(cat.key)).map(({ cat }) => cat.id), mark);
  };
  return (
    <Grid
      {...props}
      keyOf={({ cat }) => String(cat.key)}
      isSelected={({ cat }) => selected.has(cat.key)}
      current={lastClicked === null ? null : String(lastClicked)}
      onChoose={({ cat: { key } }, click) => {
        if (click) clickCat(key, items.map(({ cat }) => cat.key), click);
        else selectCats([key]);
      }}
      onOtherKey={markSelected}
    />
  );
}
