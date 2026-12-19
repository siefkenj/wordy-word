import { useEffect, useRef, type PointerEvent, type MouseEvent } from 'react';

/**
 * For a dialog's dim backdrop: focus moves into the dialog when it opens and back when it closes, and a
 * click on the backdrop closes it, but only one that also began there (letting go of a text selection
 * dragged out of the dialog isn't one).
 */
export function useDialog(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const pressedBackdrop = useRef(false);

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.focus({ preventScroll: true });
    return () => {
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  return {
    ref,
    tabIndex: -1,
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      pressedBackdrop.current = e.target === e.currentTarget;
    },
    onClick: (e: MouseEvent<HTMLDivElement>) => {
      if (pressedBackdrop.current && e.target === e.currentTarget) onClose();
    },
  };
}
