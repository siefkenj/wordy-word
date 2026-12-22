import { useEffect } from 'react';
import { useAppDispatch } from '../store';
import { typedWordEntered } from '../store/thunks';
import { backspaced, cleared, letterTyped, spaceTyped } from '../store/wheelSlice';

/**
 * Typing as an alternative to swiping: letters, Space (before the letters) to shift the word, Backspace, Enter, Escape.
 * Off while something (like the History) is open over the game, and once it's won.
 */
export function useKeyboardInput(enabled: boolean) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!enabled) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Enter and Space on a focused button press it (reached with Tab); they don't enter the word. A slider
      // keeps focus after it's dragged, and Enter there still enters the word.
      if ((e.key === 'Enter' || e.key === ' ') && (e.target as Element | null)?.closest?.('button, a[href]')) return;
      if (/^[a-z]$/i.test(e.key)) dispatch(letterTyped(e.key));
      else if (e.key === 'Backspace') dispatch(backspaced());
      else if (e.key === 'Enter') dispatch(typedWordEntered());
      else if (e.key === 'Escape') dispatch(cleared());
      else if (e.key === ' ') dispatch(spaceTyped());
      else return;
      // Stop Space scrolling the page.
      e.preventDefault();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch, enabled]);
}
