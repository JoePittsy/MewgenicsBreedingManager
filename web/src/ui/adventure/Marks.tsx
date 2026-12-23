import styles from './Marks.module.css';

export type Mark = 'plus' | 'tie' | 'minus';

/** Cut out by hand, like the rest of the site's shapes. */
const SHAPES: Record<Mark, string> = {
  plus: 'M9 3 15.5 2.4 15 9l6.6-.4L21 15.2l-6 .2.6 6.2L9 21l.1-5.8-6.7.4L3 9l6.2.1z',
  tie: 'M2.4 13.6C4.4 6.8 9 6.2 12.6 9.3c2.4 2 4.4 1.7 5.4-1.6l4 2c-2 7-6.6 7.9-10.5 4.9-2.5-2-4-1.6-5 1.6z',
  minus: 'M4 8.6 20.4 7.7 19.9 15.6 4.5 16.4z',
};
const NAMES: Record<Mark, string> = { plus: 'plus', tie: 'goes both ways', minus: 'minus' };
const SIZES = ['Small ', '', 'Big '];

interface MarksProps {
  mark: Mark;
  /** How many of them, from 1 to 3. */
  count: number;
}

/** A row of big pluses or minuses: the more of them, the more it matters. */
export function Marks({ mark, count }: MarksProps) {
  const label = mark === 'tie' ? NAMES.tie : `${SIZES[count - 1] ?? ''}${NAMES[mark]}`;
  return (
    <span className={styles.marks} data-mark={mark} role="img" aria-label={label}>
      {Array.from({ length: count }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" aria-hidden>
          <path d={SHAPES[mark]} />
        </svg>
      ))}
    </span>
  );
}
