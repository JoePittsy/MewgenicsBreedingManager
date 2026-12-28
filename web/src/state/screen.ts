import { useSyncExternalStore } from 'react';

interface Media {
  isOn(): boolean;
  subscribe(onChange: () => void): () => void;
}

function watch(query: string): Media {
  return {
    isOn: () => matchMedia(query).matches,
    subscribe: (onChange) => {
      const list = matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
  };
}

/** Style sheets switch to the phone layout at the same width. */
const PHONE = watch('(width < 700px)');
/** Style sheets put what is at the side of a page below it at the same width. */
const NARROW = watch('(width < 1000px)');
/** Files can't be dragged onto the page without a mouse, so such a device can't follow the game. */
const TOUCH = watch('(hover: none) and (pointer: coarse)');

export const isPhone = PHONE.isOn;
export const useIsPhone = () => useSyncExternalStore(PHONE.subscribe, PHONE.isOn);
export const useIsNarrow = () => useSyncExternalStore(NARROW.subscribe, NARROW.isOn);
export const useIsTouch = () => useSyncExternalStore(TOUCH.subscribe, TOUCH.isOn);

/** Whether the site was opened from a home screen or as an app. */
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches;
