/** Drawn on a 24 by 24 grid. */
const PATHS = {
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7',
  cat: 'M4 3.5l4.4 3.2a10 10 0 0 1 7.2 0L20 3.5V13a8 7.5 0 0 1-16 0zM8.8 12.4v.8M15.2 12.4v.8M10.8 16.4l1.2.8 1.2-.8',
  heart: 'M12 20.5C5 15.6 2.5 12 2.5 8.4A4.9 4.9 0 0 1 12 6.6a4.9 4.9 0 0 1 9.5 1.8c0 3.6-2.5 7.2-9.5 12.1z',
  house: 'M2.5 11.5L12 3.5l9.5 8M5.2 9.6v10.9h13.6V9.6M10 20.5v-6h4v6',
};

export type AreaIconName = keyof typeof PATHS;

export function AreaIcon({ name }: { name: AreaIconName }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}
