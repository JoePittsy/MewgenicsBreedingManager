import styles from './PaperArrow.module.css';

/** Scraps of paper taped together, like the arrow that leads on from the game's events. */
export function PaperArrow() {
  return (
    <svg className={styles.arrow} viewBox="0 0 76 41" aria-hidden>
      <path d="M2.6 14.6 7.6 10.2 27 9.4l1.6 3.2L30 9.2 52 8v23.6l-27.4-1.4-1.4-3-2.2 3L3.4 30l-.4-5.4 3-1.6-3.2-1.6z" />
      <path d="M74 20.4C64 20.6 55.6 24 47.4 31.4l1 4.6 2.4.2-1 3.8z" />
      <path d="M52 1.4 74 20.4c-8 .2-15.6 2.6-22.8 7.4l-2.6-4.4 2.6-1-3.4-1.4c0-7 1.6-13.4 4.2-19.6z" />
      <path className={styles.crease} d="M2.6 14.6h5v-4.4" />
      <path className={styles.tape} d="M44.4 12.6h9l-.8 1.3.9 1.3-1 1.4.8 1.2h-9l.9-1.3-1-1.3 1-1.3zM58.6 19.2l1.7.1.8-1.4 1.6.3.9-1.2 3 7.2-1.6-.1-1 1.3-1.5-.2-.9 1.2z" />
    </svg>
  );
}
