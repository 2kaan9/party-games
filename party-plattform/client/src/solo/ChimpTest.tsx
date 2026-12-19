import { useCallback, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Eye,
  EyeOff,
  Heart,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';

type ChimpPhase = 'idle' | 'playing' | 'roundSuccess' | 'roundFail' | 'gameOver';

interface ChimpTestProps {
  bestLevel: number | null;
  onLevelCleared: (level: number) => boolean;
}

const GRID_ROWS = 5;
const GRID_COLS = 8;
const TOTAL_CELLS = GRID_ROWS * GRID_COLS;
const START_LEVEL = 4;
const MAX_LIVES = 3;

function buildRandomTiles(count: number): Record<number, number> {
  const safeCount = Math.min(TOTAL_CELLS, Math.max(1, count));
  const indices: number[] = [];
  for (let i = 0; i < TOTAL_CELLS; i += 1) {
    indices.push(i);
  }
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  const mapping: Record<number, number> = {};
  for (let n = 1; n <= safeCount; n += 1) {
    mapping[indices[n - 1]] = n;
  }
  return mapping;
}

export function ChimpTest({ bestLevel, onLevelCleared }: ChimpTestProps) {
  const [phase, setPhase] = useState<ChimpPhase>('idle');
  const [level, setLevel] = useState<number>(START_LEVEL);
  const [lives, setLives] = useState<number>(MAX_LIVES);
  const [tiles, setTiles] = useState<Record<number, number>>({});
  const [clearedCells, setClearedCells] = useState<number[]>([]);
  const [nextExpected, setNextExpected] = useState<number>(1);
  const [hiddenNumbers, setHiddenNumbers] = useState<boolean>(false);
  const [wrongCellIndex, setWrongCellIndex] = useState<number | null>(null);
  const [hideInLevel4, setHideInLevel4] = useState<boolean>(false);
  const [sessionBestLevel, setSessionBestLevel] = useState<number>(0);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);

  const startRound = useCallback((targetLevel: number) => {
    setTiles(buildRandomTiles(targetLevel));
    setClearedCells([]);
    setNextExpected(1);
    setHiddenNumbers(false);
    setWrongCellIndex(null);
    setPhase('playing');
  }, []);

  const handleStartNewGame = useCallback(() => {
    setLevel(START_LEVEL);
    setLives(MAX_LIVES);
    setSessionBestLevel(0);
    setIsNewBest(false);
    startRound(START_LEVEL);
  }, [startRound]);

  const handleNextLevel = () => {
    const nextLvl = level + 1;
    setLevel(nextLvl);
    setIsNewBest(false);
    startRound(nextLvl);
  };

  const handleRetrySameLevel = () => {
    setIsNewBest(false);
    startRound(level);
  };

  const handleCellClick = (cellIndex: number) => {
    if (phase !== 'playing') return;
    const value = tiles[cellIndex];
    if (value === undefined) return;
    if (clearedCells.includes(cellIndex)) return;

    if (value === nextExpected) {
      const updatedCleared = [...clearedCells, cellIndex];
      setClearedCells(updatedCleared);

      if (value === 1 && (level >= 5 || hideInLevel4)) {
        setHiddenNumbers(true);
      }

      if (value === level) {
        const improved = onLevelCleared(level);
        setIsNewBest(improved);
        setSessionBestLevel((prev) => Math.max(prev, level));
        setHiddenNumbers(false);

        if (level >= TOTAL_CELLS) {
          setPhase('gameOver');
        } else {
          setPhase('roundSuccess');
        }
        return;
      }

      setNextExpected(nextExpected + 1);
      return;
    }

    // Falscher Klick: Zahlen aufdecken und Leben abziehen
    setWrongCellIndex(cellIndex);
    setHiddenNumbers(false);
    const remainingLives = lives - 1;
    setLives(remainingLives);
    setPhase(remainingLives <= 0 ? 'gameOver' : 'roundFail');
  };

  const willHideAfterOne = level >= 5 || hideInLevel4;

  return (
    <div className="space-y-4">
      {/* Statusleiste */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Brain className="h-3.5 w-3.5 text-violet-400" />
            <span>Level</span>
          </div>
          <p className="mt-1 font-mono text-lg font-black text-white sm:text-xl">
            {level}{' '}
            <span className="text-xs font-semibold text-slate-400">Zahlen</span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Heart className="h-3.5 w-3.5 text-rose-400" />
            <span>Leben</span>
          </div>
          <div className="mt-1.5 flex items-center gap-1.5">
            {Array.from({ length: MAX_LIVES }, (_, idx) => {
              const alive = idx < lives;
              return (
                <Heart
                  key={idx}
                  className={`h-5 w-5 transition ${
                    alive
                      ? 'fill-rose-500 text-rose-400'
                      : 'text-slate-700'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span>Bestwert</span>
          </div>
          <p className="mt-1 font-mono text-lg font-black text-amber-200 sm:text-xl">
            {bestLevel !== null ? `Level ${bestLevel}` : '--'}
          </p>
        </div>
      </div>

      {/* Startansicht */}
      {phase === 'idle' && (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-violet-500/35 bg-violet-950/20 px-6 py-8 text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/20 text-violet-300">
            <Brain className="h-7 w-7" />
          </div>
          <h3 className="text-xl font-extrabold text-white">Chimp-Test</h3>
          <p className="mt-2 max-w-md text-sm text-slate-300">
            Klicke die nummerierten Kacheln in aufsteigender Reihenfolge (1 bis{' '}
            {START_LEVEL}, dann jede Runde +1) auf einem 5&times;8-Raster. Du
            hast {MAX_LIVES} Versuche.
          </p>

          <button
            type="button"
            onClick={() => setHideInLevel4((prev) => !prev)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:border-violet-400/60"
          >
            {hideInLevel4 ? (
              <>
                <EyeOff className="h-3.5 w-3.5 text-violet-300" />
                <span>Level 4: Zahlen nach Klick auf 1 sofort verdecken</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5 text-emerald-300" />
                <span>
                  Level 4: Aufw&auml;rmrunde sichtbar (ab Level 5 verdeckt)
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleStartNewGame}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-violet-500"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Test starten (Level {START_LEVEL})</span>
          </button>
        </div>
      )}

      {/* Aktives 5x8-Raster */}
      {phase !== 'idle' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              {phase === 'playing' && (
                <>
                  N&auml;chste Zahl:{' '}
                  <strong className="font-mono text-white">
                    {nextExpected}
                  </strong>{' '}
                  / {level}
                </>
              )}
              {phase === 'roundSuccess' && (
                <span className="font-bold text-emerald-300">
                  Level {level} geschafft!
                </span>
              )}
              {phase === 'roundFail' && (
                <span className="font-bold text-rose-300">
                  Falsch geklickt &ndash; gesuchte Zahl war {nextExpected}.
                </span>
              )}
              {phase === 'gameOver' && (
                <span className="font-bold text-amber-300">
                  Durchgang beendet.
                </span>
              )}
            </span>

            {phase === 'playing' && (
              <span className="rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold text-slate-300">
                {willHideAfterOne
                  ? hiddenNumbers
                    ? 'Zahlen verdeckt'
                    : 'Verdeckt nach Klick auf 1'
                  : 'Level 4: Zahlen bleiben sichtbar'}
              </span>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-2.5 sm:p-3">
            <div className="grid grid-cols-8 gap-1.5 sm:gap-2">
              {Array.from({ length: TOTAL_CELLS }, (_, cellIndex) => {
                const value = tiles[cellIndex];
                const isCleared = clearedCells.includes(cellIndex);

                if (value === undefined || isCleared) {
                  return (
                    <div
                      key={cellIndex}
                      className="aspect-square rounded-lg border border-slate-900/80 bg-slate-900/25"
                    />
                  );
                }

                const isWrong = wrongCellIndex === cellIndex;
                const isMissedTarget =
                  (phase === 'roundFail' || phase === 'gameOver') &&
                  value === nextExpected;
                const showNumber = !hiddenNumbers || phase !== 'playing';

                let tileStyle =
                  'border-violet-400/50 bg-slate-900 text-white hover:border-violet-300 hover:bg-violet-950/60';
                if (hiddenNumbers && phase === 'playing') {
                  tileStyle =
                    'border-slate-300/80 bg-slate-100 text-transparent hover:border-violet-400 hover:bg-violet-200';
                }
                if (isWrong) {
                  tileStyle = 'border-rose-400 bg-rose-600/40 text-rose-100';
                } else if (isMissedTarget) {
                  tileStyle =
                    'border-emerald-400 bg-emerald-500/30 text-emerald-100';
                }

                return (
                  <button
                    key={cellIndex}
                    type="button"
                    disabled={phase !== 'playing'}
                    onClick={() => handleCellClick(cellIndex)}
                    className={`flex aspect-square select-none items-center justify-center rounded-lg border-2 font-mono text-sm font-black transition sm:text-lg disabled:cursor-default ${tileStyle}`}
                  >
                    {showNumber ? value : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Aktionsleiste nach Rundenende */}
          {phase === 'roundSuccess' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-200">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                <span>
                  Level {level} gemeistert!
                  {isNewBest ? ' Neuer pers\u00f6nlicher Bestwert!' : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={handleNextLevel}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Weiter zu Level {level + 1}</span>
              </button>
            </div>
          )}

          {phase === 'roundFail' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3">
              <div className="text-sm font-semibold text-rose-200">
                Noch{' '}
                <strong className="font-mono text-white">
                  {lives} {lives === 1 ? 'Versuch' : 'Versuche'}
                </strong>{' '}
                &uuml;brig.
              </div>
              <button
                type="button"
                onClick={handleRetrySameLevel}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-rose-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Level {level} erneut starten</span>
              </button>
            </div>
          )}

          {phase === 'gameOver' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3">
              <div className="space-y-0.5">
                <p className="text-sm font-extrabold text-amber-200">
                  {level >= TOTAL_CELLS && lives > 0
                    ? 'Perfekt! Alle 40 Kacheln gemeistert!'
                    : 'Keine Leben mehr \u00fcbrig.'}
                </p>
                <p className="text-xs text-slate-300">
                  Geschafftes Level in dieser Runde:{' '}
                  <strong className="font-mono text-white">
                    {sessionBestLevel > 0 ? `Level ${sessionBestLevel}` : 'Keines'}
                  </strong>
                  {bestLevel !== null ? ` (Bestwert: Level ${bestLevel})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={handleStartNewGame}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-violet-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Neuer Durchgang</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
