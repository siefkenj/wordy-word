import { useEffect, useLayoutEffect, useRef, type CSSProperties, type PointerEvent } from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import { swipeReleased } from '../store/thunks';
import { lettersShuffled, spaceIndices, swipeEntered, swipeStarted } from '../store/wheelSlice';
import { letterRegistry, pointer } from './letterRegistry';

/** Pressing starts on most of the bubble; passing over needs to be nearer the middle. */
const PRESS_REACH = 1.0;
const PASS_REACH = 0.72;

export function LetterWheel() {
  const dispatch = useAppDispatch();
  const letters = useAppSelector((s) => s.wheel.letters);
  const order = useAppSelector((s) => s.wheel.order);
  const selected = useAppSelector((s) => s.wheel.selected);
  const pointerId = useRef<number | null>(null);

  // If the window loses focus mid-swipe the release may never arrive; finish the swipe
  // so the game isn't left stuck ignoring the keyboard.
  useEffect(() => {
    function onBlur() {
      if (pointerId.current === null) return;
      pointerId.current = null;
      pointer.active = false;
      dispatch(swipeReleased());
    }
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [dispatch]);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    // Only the main mouse button (touch and pen also report 0): a right-click's
    // release is swallowed by the context menu and would leave the swipe open.
    if (pointerId.current !== null || e.button !== 0) return;
    const idx = letterRegistry.hitTest(e.clientX, e.clientY, PRESS_REACH);
    if (idx === null) return;
    // No preventDefault here: it would stop the press from moving keyboard focus
    // into the page. Scrolling and text selection are already off in the CSS.
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerId.current = e.pointerId;
    Object.assign(pointer, { x: e.clientX, y: e.clientY, active: true });
    dispatch(swipeStarted(idx));
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerId !== pointerId.current) return;
    // Coalesced events keep fast swipes from skipping over a letter.
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const ev of events.length ? events : [e.nativeEvent]) {
      const idx = letterRegistry.hitTest(ev.clientX, ev.clientY, PASS_REACH);
      if (idx !== null) dispatch(swipeEntered(idx));
    }
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  }

  function onPointerEnd(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerId !== pointerId.current) return;
    pointerId.current = null;
    pointer.active = false;
    dispatch(swipeReleased());
  }

  // The wheel takes whatever height the rest of the page leaves it.
  const slotRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const slot = slotRef.current!;
    const observer = new ResizeObserver(() => slot.style.setProperty('--slot-h', `${slot.clientHeight}px`));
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
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="wheel-disk" />
        <div className="space-keys">
          {spaceIndices(letters).map((idx) => (
            <div
              key={idx}
              ref={(el) => letterRegistry.set(idx, el)}
              className={selected.includes(idx) ? 'space-key selected' : 'space-key'}
              aria-label="Space"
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
          disabled={selected.length > 0}
          onClick={(e) => {
            dispatch(lettersShuffled());
            e.currentTarget.blur();
          }}
        >
          ⟲
        </button>
      </div>
    </div>
  );
}
