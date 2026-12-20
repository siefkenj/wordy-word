import { useEffect, useRef, type PointerEvent, type MouseEvent } from 'react';

/**
 * The open dialogs, the newest last. Each adds a step to the browser's history, marked with how many dialogs
 * are open, so the back button closes the newest one instead of leaving the game.
 */
const open: { depth: number; close: () => void }[] = [];

/** How many dialogs the current history step says are open. */
const stepDepth = () => (history.state as { dialogs?: number } | null)?.dialogs ?? 0;

let tidying = false;
/**
 * Once the dialogs closing together have closed, takes back the steps of those closed with their button,
 * Escape or the backdrop. Not straight away: a dialog opened again at once (React does this in development)
 * keeps its step.
 */
function tidyHistory() {
  if (tidying) return;
  tidying = true;
  queueMicrotask(() => {
    tidying = false;
    const extra = stepDepth() - open.length;
    if (extra > 0) history.go(-extra);
  });
}

window.addEventListener('popstate', () => {
  const depth = stepDepth();
  // Any that are open beyond the step gone back to; none, when the dialog was closed some other way.
  for (const dialog of open.filter((d) => d.depth > depth).reverse()) dialog.close();
});

/**
 * For a dialog's dim backdrop: focus moves into the dialog when it opens and back when it closes, and a
 * click on the backdrop closes it, but only one that also began there (letting go of a text selection
 * dragged out of the dialog isn't one). The back button closes it too.
 */
export function useDialog(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const pressedBackdrop = useRef(false);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const dialog = { depth: open.length + 1, close: () => closeRef.current() };
    open.push(dialog);
    if (stepDepth() !== dialog.depth) history.pushState({ ...history.state, dialogs: dialog.depth }, '');
    return () => {
      open.splice(open.indexOf(dialog), 1);
      tidyHistory();
    };
  }, []);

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
