import { useEffect, useLayoutEffect, useRef } from 'react';
import { clearSelection } from '../../state/viewStore';

/** Escape closes these first, or means something else in them. */
const HAS_OWN_ESCAPE = 'dialog[open], details[open]';
const TEXT_BOX = 'input:not([type="checkbox"]), textarea, select';

/** Closes the details with Escape, wherever the player is on the page, and then goes back to what opened them. */
export function useDrawerKeys(isOpen: boolean): void {
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = ({ key, target }: KeyboardEvent) => {
      const isTyping = target instanceof Element && target.matches(TEXT_BOX);
      if (key === 'Escape' && !isTyping && !document.querySelector(HAS_OWN_ESCAPE)) clearSelection();
    };
    // Before an open menu hears of it, as that would already be closed by the time this looks for one.
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen]);
  useLayoutEffect(() => {
    if (isOpen) {
      opener.current = document.activeElement;
      return;
    }
    const isLost = document.activeElement === null || document.activeElement === document.body;
    if (isLost && opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true });
  }, [isOpen]);
}
