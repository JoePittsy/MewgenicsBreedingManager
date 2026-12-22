import { useEffect, useRef } from 'react';
import type { Cat } from '../../core/model/cat';
import { pictureOf } from '../../worker/artClient';
import styles from './CatPicture.module.css';

interface CatPictureProps {
  cat: Pick<Cat, 'look'>;
  /** Width and height. */
  size: number;
  /** Puts it on a plain ground with an outline. */
  isFramed?: boolean;
}

/** Draws a cat as it looks in the game. Stays empty if the artwork can't be loaded, as it is never the only clue. */
export function CatPicture({ cat: { look }, size, isFramed = false }: CatPictureProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const stop = new AbortController();
    const pixels = Math.round(size * window.devicePixelRatio);
    const show = (picture: ImageBitmap) => {
      const canvas = ref.current;
      if (stop.signal.aborted || !canvas) return;
      canvas.width = pixels; // Also clears the last picture.
      canvas.height = pixels;
      canvas.getContext('2d')?.drawImage(picture, 0, 0);
    };
    pictureOf(look, pixels, stop.signal).then(show, () => undefined);
    return () => stop.abort();
  }, [look, size]);
  const className = isFramed ? `${styles.picture} ${styles.framed}` : styles.picture;
  return <canvas ref={ref} className={className} aria-hidden style={{ width: size, height: size }} />;
}
