import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { FxCanvas } from './fx/FxCanvas';
import { StarField } from './fx/StarField';
import { ThemeBackdrop } from './fx/ThemeBackdrop';
import { THEMES } from './fx/themes';
import { History } from './game/History';
import { HowToPlay } from './game/HowToPlay';
import { prefetchMeanings } from './game/definitions';
import { DIFFICULTIES, DIFFICULTY_NAMES, type Difficulty } from './game/difficulty';
import { ScoreCard } from './game/ScoreCard';
import { WordCard } from './game/WordCard';
import { fuelText } from './game/score';
import { useScore } from './game/useScore';
import { WordGrid } from './game/WordGrid';
import { GearIcon } from './GearIcon';
import { useAppDispatch, useAppSelector } from './store';
import { layoutDifficultyChosen, replayed, vocabDifficultyChosen } from './store/thunks';
import { THEME_IDS, themeChosen } from './store/wheelSlice';
import { LetterWheel } from './wheel/LetterWheel';
import { useKeyboardInput } from './wheel/useKeyboardInput';
import { WordDisplay } from './wheel/WordDisplay';

function ThemePicker() {
  const dispatch = useAppDispatch();
  const current = useAppSelector((s) => s.wheel.theme);
  return (
    <div className="theme-picker" role="radiogroup" aria-label="Theme">
      {THEME_IDS.map((id) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={id === current}
          className={id === current ? 'active' : ''}
          style={{ '--chip': THEMES[id].palette.accent } as CSSProperties}
          onClick={(e) => {
            dispatch(themeChosen(id));
            e.currentTarget.blur();
          }}
        >
          {THEMES[id].label}
        </button>
      ))}
    </div>
  );
}

function DifficultySlider({ label, current, onChoose }: { label: string; current: Difficulty; onChoose: (d: Difficulty) => void }) {
  return (
    <label className="difficulty">
      <span className="difficulty-label">{label}</span>
      <input
        type="range"
        min={0}
        max={DIFFICULTIES.length - 1}
        step={1}
        value={DIFFICULTIES.indexOf(current)}
        aria-valuetext={DIFFICULTY_NAMES[current]}
        onChange={(e) => onChoose(DIFFICULTIES[Number(e.currentTarget.value)])}
        // Hand the keyboard back to the game once a level is picked.
        onPointerUp={(e) => e.currentTarget.blur()}
      />
      <span className="difficulty-name">{DIFFICULTY_NAMES[current]}</span>
    </label>
  );
}

function DifficultySliders() {
  const dispatch = useAppDispatch();
  const layout = useAppSelector((s) => s.game.layoutDifficulty);
  const vocab = useAppSelector((s) => s.game.vocabDifficulty);
  return (
    <div className="difficulties">
      <DifficultySlider label="Layout difficulty" current={layout} onChoose={(d) => dispatch(layoutDifficultyChosen(d))} />
      <DifficultySlider label="Vocab difficulty" current={vocab} onChoose={(d) => dispatch(vocabDifficultyChosen(d))} />
    </div>
  );
}

/** The themes behind a gear, in a panel under it; on small screens the sliders too. */
function Settings({ open, onToggle }: { open: boolean; onToggle: (open: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) onToggle(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onToggle(false);
    }
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onToggle]);
  return (
    <div className="settings" ref={ref}>
      <button
        type="button"
        className="open-settings"
        aria-label="Settings"
        title="Settings"
        aria-expanded={open}
        onClick={(e) => {
          onToggle(!open);
          e.currentTarget.blur();
        }}
      >
        <GearIcon />
      </button>
      {open && (
        <div className="settings-panel" role="dialog" aria-label="Settings">
          <DifficultySliders />
          <div className="settings-divider">Theme</div>
          <ThemePicker />
        </div>
      )}
    </div>
  );
}

/** Fetches the meanings of the words on the page ahead of time, so they show at once when asked for. */
function usePrefetchMeanings() {
  const words = useAppSelector((s) => s.game.words);
  const guesses = useAppSelector((s) => s.game.guesses);
  useEffect(() => {
    prefetchMeanings([...words, ...guesses.map((g) => g.trimStart())]);
  }, [words, guesses]);
}

export default function App() {
  const dispatch = useAppDispatch();
  const themeId = useAppSelector((s) => s.wheel.theme);
  const dayKey = useAppSelector((s) => s.wheel.dayKey);
  const solved = useAppSelector((s) => s.game.solved);
  const { words, unlocked, fuel } = useScore();
  const [historyOpen, setHistoryOpen] = useState(false);
  const closeHistory = useCallback(() => setHistoryOpen(false), []);
  // The completed word whose meanings are showing.
  const [cardWord, setCardWord] = useState<string | null>(null);
  const closeCard = useCallback(() => setCardWord(null), []);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [scoreOpen, setScoreOpen] = useState(false);
  const closeScore = useCallback(() => setScoreOpen(false), []);
  const [helpOpen, setHelpOpen] = useState(false);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  // A dialog is open over the page.
  const covered = historyOpen || cardWord !== null || scoreOpen || helpOpen;
  // Once won, no more words.
  useKeyboardInput(!covered && !settingsOpen && !solved);
  usePrefetchMeanings();

  const { palette } = THEMES[themeId];
  const themeVars = {
    '--accent': palette.accent,
    '--accent-2': palette.accent2,
    '--accent-deep': palette.deep,
    '--bg-1': palette.bg[0],
    '--bg-2': palette.bg[1],
    '--bg-3': palette.bg[2],
  } as CSSProperties;

  return (
    <div className={covered ? 'app covered' : 'app'} style={themeVars}>
      <ThemeBackdrop />
      <StarField />
      <FxCanvas paused={covered} />
      {/* Out of reach (no focus, no clicks) while a dialog is open over it. */}
      <header className="top-bar" inert={covered}>
        <div>
          <h1>Wordy Word</h1>
          <span className="day">{dayKey}</span>
          <DifficultySliders />
        </div>
        <div className="top-right">
          <p className={solved ? 'status solved' : 'status'}>
            Fuel {fuelText(fuel)}
            {words > 0 && (
              <span className="score-detail">
                {words} {words === 1 ? 'word' : 'words'}
                {unlocked > 0 && `, +${unlocked} bonus`}
              </span>
            )}
          </p>
          <div className="top-buttons">
            <button
              type="button"
              className="open-help"
              aria-label="How to play"
              title="How to play"
              onClick={(e) => {
                setHelpOpen(true);
                e.currentTarget.blur();
              }}
            >
              ?
            </button>
            <Settings open={settingsOpen} onToggle={setSettingsOpen} />
            {/* Start the level again: Restart while playing, Replay once solved. Either way the play so far stays in History. */}
            {words > 0 && (
              <button
                type="button"
                className="replay"
                aria-label={solved ? 'Replay' : 'Restart'}
                title={solved ? 'Replay' : 'Restart'}
                onClick={(e) => {
                  dispatch(replayed());
                  e.currentTarget.blur();
                }}
              >
                <span className="replay-label">{solved ? 'Replay' : 'Restart'}</span>
                <span className="replay-symbol">{solved ? '↻' : '↺'}</span>
              </button>
            )}
            <button
              type="button"
              className="open-history"
              onClick={(e) => {
                setHistoryOpen(true);
                e.currentTarget.blur();
              }}
            >
              History
            </button>
          </div>
        </div>
      </header>
      <main className="play-area" inert={covered}>
        <WordGrid onOpenWord={setCardWord} />
        <WordDisplay />
        <LetterWheel onSeeScore={() => setScoreOpen(true)} />
      </main>
      {historyOpen && <History onClose={closeHistory} onOpenWord={setCardWord} covered={cardWord !== null} />}
      {scoreOpen && <ScoreCard onClose={closeScore} />}
      {helpOpen && <HowToPlay onClose={closeHelp} />}
      {cardWord && <WordCard key={cardWord} word={cardWord} onClose={closeCard} />}
    </div>
  );
}
