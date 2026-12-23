import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useDialog } from '../useDialog';
import { guessFill } from './guessFill';
import { GRID_WIDTH } from './layout';
import { cellsMatched, placeGuess } from './rules';
import { START_FUEL, scoreOf } from './score';

// A small game played out on its own: a finger swipes each word on a small wheel while a caption says what it
// shows. The words go in one after another on the same board, which is solved by the last.

/** The wheel's letters, clockwise from the top. */
const LETTERS = ['R', 'E', 'H', 'N', 'A', 'D'];
/** The hidden words, and the column each starts in. */
const WORDS = ['ARE', 'ERA', 'RAN', 'DARE', 'HARD'];
const OFFSETS = [1, 0, 0, 2, 0];
/** What each scene says, and the word it swipes (with the spaces typed before it). */
const SCENES = [
  { caption: 'Swipe or type letters to match the hidden words', typed: 'ERA' },
  { caption: 'Common letters of hidden words in a column are revealed', typed: 'RAN' },
  { caption: 'Hidden words are always matched, regardless of alignment', typed: 'DARE' },
  { caption: "Words that aren't on the hidden list can still reveal letters", typed: 'HER' },
  { caption: 'Indirectly spelling a word on the hidden list gets you bonus fuel', typed: 'HAND' },
  { caption: 'Use spaces to align strategic guesses', typed: '  DEAN' },
];
const SPACE_COUNT = 3;

/** Each word where it goes in the grid: a hidden word in its own row's columns. */
const PLACED = SCENES.map((s) => placeGuess(s.typed, WORDS, OFFSETS));
/** byGuess[row][letter]: the scene whose word uncovers the cell. */
const BY_GUESS = WORDS.map((w) => [...w].map((): number | null => null));
PLACED.forEach((word, g) => {
  for (const [r, c] of cellsMatched(word, WORDS, OFFSETS)) BY_GUESS[r][c] ??= g;
});

/** The wheel's keys each scene's word goes through: a space key for each space, then the letters. */
const KEYS = SCENES.map(({ typed }) => [...typed].map((ch, i) => (ch === ' ' ? LETTERS.length + i : LETTERS.indexOf(ch))));

/** A key's middle, in hundredths of the wheel's width from its top left corner. The space keys are a column on its left. */
function keyPoint(key: number) {
  if (key >= LETTERS.length) return { x: -17, y: 50 + (key - LETTERS.length - 1) * 24 };
  const angle = (key / LETTERS.length) * Math.PI * 2 - Math.PI / 2;
  return { x: 50 + Math.cos(angle) * 35, y: 50 + Math.sin(angle) * 35 };
}

/** Every timing below is this many times as long: the demo plays at 80% speed. */
const PACE = 1.25;
/** Timings, ms: the finger coming in, pressing the first key, going on to each next one, and staying on the last. */
const REACH = 650 * PACE;
const PRESS = 200 * PACE;
const STEP = 380 * PACE;
const HOLD = 250 * PACE;
/** A hidden word sent waits under the grid this long, then its letters take FLY to move into its row. */
const WAIT = 550 * PACE;
const FLY = 450 * PACE;
/** Time to take in what the word did before the next one. */
const READ = 2600 * PACE;
const LIFT = 300 * PACE;
/** How long a change in fuel shows beside it. */
const CHANGE = 1100 * PACE;
/** How long after its letters an unlocked row lights up and gives its fuel back. */
const BONUS = 600 * PACE;

const TIMES = SCENES.map(({ typed }, i) => {
  const lift = REACH + PRESS + STEP * (KEYS[i].length - 1) + HOLD;
  const moves = PLACED[i] !== typed;
  const reveal = lift + (moves ? WAIT + FLY : 0);
  return { lift, moves, fly: lift + WAIT, reveal, end: reveal + READ };
});

const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
const between = (a: { x: number; y: number }, b: { x: number; y: number }, p: number) => ({
  x: a.x + (b.x - a.x) * p,
  y: a.y + (b.y - a.y) * p,
});

/** Where the finger is `t` ms into a scene, and how many keys it has joined. */
function fingerAt(scene: number, t: number) {
  const keys = KEYS[scene].map(keyPoint);
  const { lift } = TIMES[scene];
  if (t < REACH) {
    const p = t / REACH;
    return { at: between({ x: keys[0].x + 22, y: keys[0].y + 30 }, keys[0], ease(p)), shown: p, pressed: false, joined: 0 };
  }
  if (t >= lift) {
    const p = Math.min(1, (t - lift) / LIFT);
    const last = keys[keys.length - 1];
    return { at: { x: last.x + 10 * p, y: last.y + 14 * p }, shown: 1 - p, pressed: false, joined: keys.length };
  }
  const moved = Math.max(0, t - REACH - PRESS);
  const step = Math.floor(moved / STEP);
  const joined = Math.min(keys.length, 1 + step);
  const at = step < keys.length - 1 ? between(keys[step], keys[step + 1], ease((moved % STEP) / STEP)) : keys[keys.length - 1];
  return { at, shown: 1, pressed: true, joined };
}

/** The grid as it is once the first `count` words have gone in. */
const revealedBy = (count: number) => BY_GUESS.map((row) => row.map((g) => (g !== null && g < count ? g : null)));

/** A scene as it ends: its word gone in, and everything it does shown. */
const endOf = (scene: number) => ({ scene, t: TIMES[scene].end - 1 });

/**
 * How to play, shown by a small game playing itself. The dots, and the left and right arrow keys, go to each
 * scene. With reduced motion it doesn't play: each scene shows as it ends, and the dots and arrows go from one
 * to the next.
 */
export function HowToPlay({ onClose }: { onClose: () => void }) {
  const still = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches).current;
  const [{ scene, t }, setClock] = useState(() => (still ? endOf(0) : { scene: 0, t: 0 }));
  // The scene playing and when it began; the frames below follow it, and the dots move it.
  const origin = useRef({ scene: 0, at: 0 });
  useEffect(() => {
    if (still) return;
    origin.current = { scene: 0, at: performance.now() };
    let frame = requestAnimationFrame(function tick(now) {
      const o = origin.current;
      // After the last scene the board starts again, empty.
      while (now - o.at >= TIMES[o.scene].end) {
        o.at += TIMES[o.scene].end;
        o.scene = (o.scene + 1) % SCENES.length;
      }
      // A frame's time can be from just before a dot was pressed.
      setClock({ scene: o.scene, t: Math.max(0, now - o.at) });
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [still]);

  // Starts scene i from its beginning (or, with reduced motion, shows its end).
  const goTo = (i: number) => {
    origin.current = { scene: i, at: performance.now() };
    if (still) setClock(endOf(i));
  };
  const goToRef = useRef(goTo);
  goToRef.current = goTo;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      goToRef.current((origin.current.scene + step + SCENES.length) % SCENES.length);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
  const backdrop = useDialog(onClose);

  const { typed } = SCENES[scene];
  const time = TIMES[scene];
  const finger = fingerAt(scene, t);
  const sent = t >= time.lift;
  const revealed = t >= time.reveal;
  const flying = time.moves && t >= time.fly && !revealed;
  // The word under the grid: as far as it is spelled, then sent; a hidden word's letters leave it for their row.
  const shownWord = sent ? typed : typed.slice(0, finger.joined);
  const lettersGone = time.moves && t >= time.fly;
  const lead = typed.length - typed.trimStart().length;
  // Spaces typed so far: the columns left of them are out of the word's reach.
  const shift = sent ? 0 : Math.min(lead, finger.joined);

  const done = scene + (revealed ? 1 : 0);
  const grid = revealedBy(done);
  const { unlocks, unlocked } = scoreOf(WORDS, grid, PLACED.slice(0, done));
  // Rows this word unlocks show "+1 fuel" and light up a moment after its letters, and give their fuel back then.
  const unlocking = unlocks[scene] ?? [];
  const bonus = t >= time.reveal + BONUS;
  const fuel = START_FUEL - (scene + (sent ? 1 : 0)) + unlocked - (bonus ? 0 : unlocking.length);
  const gaining = bonus && unlocking.length > 0 && t < time.reveal + BONUS + CHANGE;
  const found = BY_GUESS.flat().filter((g) => g === scene).length;
  const arrivalRow = time.moves ? WORDS.indexOf(typed.trimStart()) : -1;

  const cord = finger.pressed ? [...KEYS[scene].slice(0, finger.joined).map(keyPoint), finger.at] : [];

  return (
    <div className="how-backdrop" {...backdrop}>
      <section
        className="how-to"
        role="dialog"
        aria-modal="true"
        aria-label="How to play"
        // The letters' flight and the fuel change's rise, timed with the scene.
        style={{ '--fly': `${FLY}ms`, '--change': `${CHANGE}ms` } as CSSProperties}
      >
        <header>
          <h2>How to play</h2>
          <button type="button" className="close" aria-label="Close" title="Close" onClick={onClose}>
            ✕
          </button>
        </header>
        <div className="dialog-body">
          <div className="how-steps">
            {SCENES.map((_, i) => (
              <button
                key={i}
                type="button"
                className={i === scene ? 'current' : ''}
                aria-label={`Step ${i + 1}`}
                aria-current={i === scene ? 'step' : undefined}
                onClick={(e) => {
                  goTo(i);
                  e.currentTarget.blur();
                }}
              />
            ))}
          </div>

          {/* Read out as it changes; the text inside is keyed by scene, so each caption comes in. */}
          <p className="how-caption" aria-live="polite">
            <span key={scene}>{SCENES[scene].caption}</span>
          </p>

          <div className="how-board" aria-hidden="true">
            {/* Fuel, as the fuel gauge shows it (lying on its side); each word takes 1, and an unlocked row gives 1 back. */}
            <div className="how-gauge" style={{ '--level': `${Math.max(0, Math.min(1, fuel / START_FUEL)) * 100}%` } as CSSProperties}>
              <span key={fuel} className="fuel-number">
                {fuel}
              </span>
              <span className="fuel-track">
                <span className="fuel-fill" />
                <span className="fuel-word">FUEL</span>
              </span>
              {sent && t < time.lift + CHANGE && !gaining && <span className="how-change">−1</span>}
              {gaining && <span className="how-change gain">+{unlocking.length}</span>}
            </div>
            <div className="how-grid">
              {WORDS.map((word, r) => {
                const solved = grid[r].every((g) => g !== null);
                const lighting = bonus && unlocking.includes(r);
                return (
                  <div key={r} className={['grid-row', solved && 'solved', lighting && 'unlocking'].filter(Boolean).join(' ')}>
                    <span className="book-slot">{lighting && <span className="fuel-gain">+1 fuel</span>}</span>
                    {Array.from({ length: GRID_WIDTH }, (_, col) => {
                      const c = col - OFFSETS[r];
                      if (!word[c]) return <span key={col} className="grid-tile gap" />;
                      const by = grid[r][c];
                      const fresh = revealed && by === scene;
                      return (
                        <span
                          // Re-mounted as the word that uncovers it goes in, so its reveal plays.
                          key={fresh ? `${col}-${scene}` : col}
                          className={['grid-tile', by !== null && `shown ${guessFill(by)}`, fresh && 'fresh', col < shift && 'out-of-reach']
                            .filter(Boolean)
                            .join(' ')}
                        >
                          {by !== null && word[c]}
                          {flying && r === arrivalRow && (
                            <span
                              className={`how-fly ${guessFill(scene)}`}
                              style={{ '--dc': lead - OFFSETS[r], '--dr': WORDS.length - r } as CSSProperties}
                            >
                              {word[c]}
                            </span>
                          )}
                        </span>
                      );
                    })}
                    <span className="book-slot" />
                  </div>
                );
              })}
              {/* The word being swiped, in the columns it is matched against. */}
              <div className="grid-row how-word">
                <span className="book-slot" />
                {Array.from({ length: GRID_WIDTH }, (_, col) => (
                  <span key={col} className={`how-letter ${guessFill(scene)}`}>
                    {lettersGone ? '' : (shownWord[col] ?? '').trim()}
                  </span>
                ))}
                <span className="book-slot" />
              </div>
            </div>
            <p className="how-found">{revealed && `+${found}`}</p>

            <div className="how-wheel">
              <div className="wheel">
                <div className="wheel-disk" />
                {Array.from({ length: SPACE_COUNT }, (_, k) => {
                  const key = LETTERS.length + k;
                  const { x, y } = keyPoint(key);
                  const on = KEYS[scene].slice(0, finger.joined).includes(key) && !sent;
                  return (
                    <div
                      key={key}
                      className={on ? 'space-key how-space selected' : 'space-key how-space'}
                      style={{ left: `${x}%`, top: `${y}%` }}
                    >
                      <span>␣</span>
                    </div>
                  );
                })}
                {LETTERS.map((letter, i) => {
                  const angle = (i / LETTERS.length) * Math.PI * 2 - Math.PI / 2;
                  const on = KEYS[scene].slice(0, finger.joined).includes(i) && !sent;
                  return (
                    <div
                      key={i}
                      className={on ? 'letter selected' : 'letter'}
                      style={{ '--cx': Math.cos(angle), '--cy': Math.sin(angle) } as CSSProperties}
                    >
                      <span>{letter}</span>
                    </div>
                  );
                })}
                <svg className="how-cord" viewBox="0 0 100 100">
                  {cord.length > 1 && <polyline points={cord.map((p) => `${p.x},${p.y}`).join(' ')} />}
                </svg>
                <span
                  className={finger.pressed ? 'how-finger pressed' : 'how-finger'}
                  style={{ left: `${finger.at.x}%`, top: `${finger.at.y}%`, opacity: finger.shown }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
