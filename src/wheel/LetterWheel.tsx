import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { launch } from '../fx/launch';
import { competitorsFor } from '../game/competitors';
import { useScore } from '../game/useScore';
import { useAppDispatch, useAppSelector } from '../store';
import { swipeReleased } from '../store/thunks';
import { isSpace, lettersShuffled, spaceIndices, swipeCancelled, swipeEntered, swipeStarted } from '../store/wheelSlice';
import { FuelGauge } from './FuelGauge';
import { letterRegistry, pointer } from './letterRegistry';

/** A letter's width, as a share of the wheel's. */
const LETTER_SHARE = 0.25;
/** How far the wheel's outermost letters reach from its middle, as a share of its width (a pressed letter grows). */
const LETTER_REACH = 0.45;
const MAX_WHEEL = 360;
const KEY_GAP = 10;

/**
 * Where the space keys go and how big the wheel and keys are, for a slot of the given size:
 *  - side: on a wide screen, a column left of the wheel, with the same room kept free on the right so the
 *    wheel stays centred;
 *  - edge: on a small screen, a column at the screen's left edge, clear of the wheel's letters;
 *  - below: a row under the wheel, when a column would leave the letters smaller than the keys.
 * The keys are never bigger than the letters. `wide` matches App.css's (max-width: 600px) switch.
 */
export function wheelLayout(width: number, height: number, wide: boolean) {
  const key = wide ? 46 : 42;
  let keys: 'side' | 'edge' | 'below' = wide ? 'side' : 'edge';
  let size = wide
    ? Math.min(width * 0.84, width - 2 * (key + KEY_GAP) - 16, MAX_WHEEL, height)
    : Math.min(width * 0.94, (width / 2 - key - 12) / LETTER_REACH, MAX_WHEEL, height);
  if (size * LETTER_SHARE < key) {
    const below = Math.min(width * 0.94, MAX_WHEEL, height - key - KEY_GAP);
    if (below > size) [keys, size] = ['below', below];
  }
  size = Math.max(0, Math.floor(size));
  return { keys, size, key: Math.min(key, Math.floor(size * LETTER_SHARE)) };
}

/** Pressing, or swiping into the first letter, counts on the whole bubble; passing over later ones needs to be nearer the middle. */
const PRESS_REACH = 1.0;
const PASS_REACH = 0.72;
/** Letting go within this of a letter (as a share of its radius) sends the word, as when overshooting the last letter; further off, it is called off. */
const RELEASE_REACH = 1.8;

export function LetterWheel({ onSeeScore }: { onSeeScore: () => void }) {
  const dispatch = useAppDispatch();
  const solved = useAppSelector((s) => s.game.solved);
  const letters = useAppSelector((s) => s.wheel.letters);
  const order = useAppSelector((s) => s.wheel.order);
  const selected = useAppSelector((s) => s.wheel.selected);
  const typing = useAppSelector((s) => s.wheel.input === 'keyboard' && s.wheel.selected.length > 0);
  const theme = useAppSelector((s) => s.wheel.theme);
  const { fuel } = useScore();
  const dayKey = useAppSelector((s) => s.game.dayKey);
  const words = useAppSelector((s) => s.game.words);
  const offsets = useAppSelector((s) => s.game.offsets);
  // The board's six letters (the wheel's letters include the space keys).
  const boardLetters = useAppSelector((s) => s.game.letters);
  // The day's two computer players, who race the player's mascot (worked out once the game is won).
  const competitors = useMemo(
    () => (solved ? competitorsFor({ dayKey, letters: boardLetters, words, offsets }, theme) : []),
    [solved, dayKey, boardLetters, words, offsets, theme],
  );
  // The mascot on its way up (Launch waits for it to reach its height before it can go again).
  const [flying, setFlying] = useState(false);
  const pointerId = useRef<number | null>(null);
  // Whether the swipe has reached its first letter yet.
  const started = useRef(false);

  // If the window loses focus mid-swipe the release may never arrive; finish the swipe
  // so the game isn't left stuck ignoring the keyboard.
  useEffect(() => {
    function onBlur() {
      if (pointerId.current === null) return;
      pointerId.current = null;
      pointer.active = false;
      // Left the window mid-swipe: the word is cancelled.
      if (started.current) dispatch(swipeCancelled());
      started.current = false;
    }
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [dispatch]);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    // Only the main mouse button (touch and pen also report 0): a right-click's
    // release is swallowed by the context menu and would leave the swipe open.
    // The shuffle button keeps its own click. Once the game is won, no more words.
    if (solved || pointerId.current !== null || e.button !== 0 || (e.target as Element).closest('button')) return;
    // No preventDefault here: it would stop the press from moving keyboard focus
    // into the page. Scrolling and text selection are already off in the CSS.
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerId.current = e.pointerId;
    started.current = false;
    // A press on a letter starts the word there; a press beside one waits for the swipe to reach a letter,
    // unless a word is being typed, which a stray drag shouldn't throw away.
    const idx = letterRegistry.hitTest(e.clientX, e.clientY, PRESS_REACH);
    if (idx === null && typing) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      pointerId.current = null;
      return;
    }
    begin(idx, e.clientX, e.clientY);
  }

  function begin(idx: number | null, x: number, y: number) {
    if (idx === null) return;
    started.current = true;
    Object.assign(pointer, { x, y, active: true });
    dispatch(swipeStarted(idx));
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerId !== pointerId.current) return;
    // Coalesced events keep fast swipes from skipping over a letter.
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const ev of events.length ? events : [e.nativeEvent]) {
      if (!started.current) {
        // The first letter swiped through counts anywhere on its bubble.
        begin(letterRegistry.hitTest(ev.clientX, ev.clientY, PRESS_REACH), ev.clientX, ev.clientY);
        continue;
      }
      const idx = letterRegistry.hitTest(ev.clientX, ev.clientY, PASS_REACH);
      if (idx !== null) dispatch(swipeEntered({ index: idx, depth: letterRegistry.depth(idx, ev.clientX, ev.clientY) }));
    }
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  }

  /** Lifted near a letter: submit; on a space key or clearly away from the letters: cancel. */
  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    if (!finish(e)) return;
    const at = letterRegistry.hitTest(e.clientX, e.clientY, PRESS_REACH);
    const near = letters.some((_, i) => letterRegistry.depth(i, e.clientX, e.clientY) <= RELEASE_REACH);
    if (!near || (at !== null && isSpace(letters, at))) dispatch(swipeCancelled());
    else dispatch(swipeReleased(at));
  }

  /** The browser or system took the gesture away (an edge swipe, palm rejection): cancel, never submit. */
  function onPointerCancel(e: PointerEvent<HTMLDivElement>) {
    if (finish(e)) dispatch(swipeCancelled());
  }

  /** Ends this pointer's swipe; whether it had reached a letter. */
  function finish(e: PointerEvent<HTMLDivElement>): boolean {
    if (e.pointerId !== pointerId.current) return false;
    pointerId.current = null;
    pointer.active = false;
    const reached = started.current;
    started.current = false;
    return reached;
  }

  // The wheel takes the room the rest of the page leaves it, with the space keys where they cost it least.
  const slotRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const slot = slotRef.current!;
    function fit() {
      const { size, keys, key } = wheelLayout(slot.clientWidth, slot.clientHeight, window.innerWidth > 600);
      slot.dataset.keys = keys;
      slot.style.setProperty('--slot-w', `${slot.clientWidth}px`);
      slot.style.setProperty('--wheel-size', `${size}px`);
      slot.style.setProperty('--space-key', `${key}px`);
    }
    const observer = new ResizeObserver(fit);
    observer.observe(slot);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="wheel-slot" ref={slotRef}>
      <div
        className="wheel"
        ref={(el) => letterRegistry.setWheel(el)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onPointerCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="wheel-disk" />
        <div className="space-keys">
          <FuelGauge />
          {spaceIndices(letters).map((idx) => (
            <div
              key={idx}
              ref={(el) => letterRegistry.set(idx, el)}
              className={selected.includes(idx) ? 'space-key selected' : 'space-key'}
              aria-label="Space"
              title="Space"
            >
              <span>␣</span>
            </div>
          ))}
        </div>
        {order.map((letterIdx, pos) => {
          const angle = (pos / order.length) * Math.PI * 2 - Math.PI / 2;
          const style = { '--cx': Math.cos(angle), '--cy': Math.sin(angle) } as CSSProperties;
          const isSelected = selected.includes(letterIdx);
          return (
            <div
              key={letterIdx}
              ref={(el) => letterRegistry.set(letterIdx, el)}
              className={isSelected ? 'letter selected' : 'letter'}
              style={style}
            >
              <span>{letters[letterIdx]}</span>
            </div>
          );
        })}
        <button
          type="button"
          className="shuffle"
          aria-label="Shuffle letters"
          title="Shuffle letters"
          disabled={selected.length > 0 || solved}
          onClick={(e) => {
            dispatch(lettersShuffled());
            e.currentTarget.blur();
          }}
        >
          ⟲
        </button>
        {/* Over the middle of the wheel once the game is won (in place of the shuffle): launch the mascot on the
            fuel left, or see how the fuel adds up. */}
        {solved && (
          // Not the start of a swipe.
          <div className="launch-pad" onPointerDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="launch"
              disabled={flying}
              onClick={(e) => {
                setFlying(true);
                const [left, right] = competitors;
                void launch([
                  { theme, fuel, lane: 0 },
                  { ...left, lane: -1 },
                  { ...right, lane: 1 },
                ]).then(() => setFlying(false));
                e.currentTarget.blur();
              }}
            >
              Launch
            </button>
            <button
              type="button"
              className="see-score"
              aria-label="How the fuel adds up"
              title="How the fuel adds up"
              onClick={(e) => {
                onSeeScore();
                e.currentTarget.blur();
              }}
            >
              {/* A receipt: the fuel itemised. */}
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3.5 1.5h9v13l-1.5-1-1.5 1-1.5-1-1.5 1-1.5-1-1.5 1z" />
                <path d="M6 5h4M6 7.75h4M6 10.5h2.5" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
