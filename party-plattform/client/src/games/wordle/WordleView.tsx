import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Delete,
  Grid3X3,
  Home,
  Medal,
  Sparkles,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  ActionResult,
  ClientRoomState,
  WordleClientState,
  WordleLetterStatus,
} from '../../../../shared/types';

interface WordleViewProps {
  roomState: ClientRoomState;
  gameState: WordleClientState;
  onGameAction: (
    type: string,
    data?: unknown,
    callback?: (res: ActionResult) => void
  ) => void;
  onEndGame: () => void;
}

const THEME_LABELS = {
  normal: 'Normal',
  anime: 'Anime',
  gemischt: 'Gemischt',
} as const;

// Deutsche QWERTZ-On-Screen-Tastatur (A–Z, ohne Umlaute für exakte 5/6-Buchstaben)
const KEYBOARD_ROWS: string[][] = [
  ['Q', 'W', 'E', 'R', 'T', 'Z', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Y', 'X', 'C', 'V', 'B', 'N', 'M', 'BACKSPACE'],
];

const STATUS_PRIORITY: Record<WordleLetterStatus, number> = {
  absent: 1,
  present: 2,
  correct: 3,
};

function getTileStyle(status: WordleLetterStatus): string {
  switch (status) {
    case 'correct':
      return 'border-emerald-400 bg-emerald-600 text-white';
    case 'present':
      return 'border-amber-400 bg-amber-500 text-slate-950';
    default:
      return 'border-slate-700 bg-slate-800 text-slate-300';
  }
}

function getMiniDotStyle(status: WordleLetterStatus): string {
  switch (status) {
    case 'correct':
      return 'bg-emerald-500';
    case 'present':
      return 'bg-amber-400';
    default:
      return 'bg-slate-700';
  }
}

function getKeyStyle(status?: WordleLetterStatus): string {
  switch (status) {
    case 'correct':
      return 'border-emerald-500/70 bg-emerald-600 text-white hover:bg-emerald-500';
    case 'present':
      return 'border-amber-400/70 bg-amber-500 text-slate-950 hover:bg-amber-400';
    case 'absent':
      return 'border-slate-800 bg-slate-900/90 text-slate-500 hover:bg-slate-800';
    default:
      return 'border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700';
  }
}

export function WordleView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: WordleViewProps) {
  const [currentInput, setCurrentInput] = useState('');
  const [remainingMs, setRemainingMs] = useState(0);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const isHost = roomState.hostId === roomState.myPlayerId;
  const canType =
    gameState.phase === 'GUESS' && !gameState.mySolved && !gameState.myExhausted;

  useEffect(() => {
    setCurrentInput('');
    setFeedbackError(null);
  }, [gameState.round, gameState.phase]);

  useEffect(() => {
    if (!gameState.endsAt) {
      setRemainingMs(0);
      return;
    }

    const update = () => {
      setRemainingMs(Math.max(0, gameState.endsAt! - Date.now()));
    };

    update();
    const interval = setInterval(update, 50);
    return () => clearInterval(interval);
  }, [gameState.endsAt]);

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const progressPercent =
    gameState.phase === 'GUESS' && gameState.guessDurationMs > 0
      ? Math.min(100, Math.max(0, (remainingMs / gameState.guessDurationMs) * 100))
      : 0;

  // Beste bekannte Farbe pro Buchstabe für die On-Screen-Tastatur berechnen
  const keyboardStatuses = useMemo(() => {
    const map = new Map<string, WordleLetterStatus>();
    for (const row of gameState.myGuesses) {
      for (let i = 0; i < row.word.length; i++) {
        const ch = row.word[i];
        const st = row.statuses[i];
        const prev = map.get(ch);
        if (!prev || STATUS_PRIORITY[st] > STATUS_PRIORITY[prev]) {
          map.set(ch, st);
        }
      }
    }
    return map;
  }, [gameState.myGuesses]);

  const submitCurrentWord = useCallback(() => {
    if (!canType) return;
    if (currentInput.length !== gameState.wordLength) {
      setFeedbackError(`Bitte gib genau ${gameState.wordLength} Buchstaben ein.`);
      return;
    }

    setFeedbackError(null);
    onGameAction('submit_guess', { word: currentInput }, (res) => {
      if (res.ok) {
        setCurrentInput('');
      } else {
        setFeedbackError(res.error ?? 'Tipp konnte nicht gewertet werden.');
      }
    });
  }, [canType, currentInput, gameState.wordLength, onGameAction]);

  const handleVirtualKey = useCallback(
    (key: string) => {
      if (!canType) return;
      setFeedbackError(null);

      if (key === 'ENTER') {
        submitCurrentWord();
        return;
      }

      if (key === 'BACKSPACE') {
        setCurrentInput((prev) => prev.slice(0, -1));
        return;
      }

      if (/^[A-Z]$/.test(key)) {
        setCurrentInput((prev) =>
          prev.length < gameState.wordLength ? prev + key : prev
        );
      }
    },
    [canType, gameState.wordLength, submitCurrentWord]
  );

  // PC-Tastatur-Steuerung (A–Z, Backspace, Enter + Umlaut-Normalisierung)
  useEffect(() => {
    if (!canType) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        submitCurrentWord();
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        setFeedbackError(null);
        setCurrentInput((prev) => prev.slice(0, -1));
        return;
      }

      const upper = e.key.toUpperCase();
      if (/^[A-Z]$/.test(upper)) {
        e.preventDefault();
        setFeedbackError(null);
        setCurrentInput((prev) =>
          prev.length < gameState.wordLength ? prev + upper : prev
        );
        return;
      }

      // Falls auf deutscher Tastatur Ä/Ö/Ü/ß getippt wird -> sauber als AE/OE/UE/SS anhängen
      const umlautMap: Record<string, string> = {
        Ä: 'AE',
        Ö: 'OE',
        Ü: 'UE',
        ß: 'SS',
      };
      if (umlautMap[upper]) {
        e.preventDefault();
        setFeedbackError(null);
        setCurrentInput((prev) =>
          (prev + umlautMap[upper]).slice(0, gameState.wordLength)
        );
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canType, gameState.wordLength, submitCurrentWord]);

  const handleNextRound = () => {
    setFeedbackError(null);
    onGameAction('next_round', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Rundenwechsel fehlgeschlagen.');
    });
  };

  const handlePlayAgain = () => {
    setFeedbackError(null);
    onGameAction('play_again', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Neustart fehlgeschlagen.');
    });
  };

  const top1 = gameState.leaderboard[0];
  const top2 = gameState.leaderboard[1];
  const top3 = gameState.leaderboard[2];

  const otherPlayersProgress = gameState.playerProgress.filter(
    (p) => p.playerId !== roomState.myPlayerId
  );

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
            <Grid3X3 className="h-3.5 w-3.5" />
            Wordle
          </span>
          {gameState.phase !== 'RESULT' && (
            <span className="text-sm font-semibold text-slate-300">
              Runde {gameState.round} von {gameState.totalRounds}
            </span>
          )}
          <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-xs text-slate-400">
            {THEME_LABELS[gameState.settings.theme]} · {gameState.wordLength}{' '}
            Buchstaben
          </span>
        </div>

        {gameState.endsAt && (
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 font-mono text-sm font-bold ${
              secondsLeft <= 15
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                : 'border-slate-700 bg-slate-900 text-slate-200'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{secondsLeft}s</span>
          </div>
        )}
      </div>

      {feedbackError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-sm font-medium text-amber-200">
          {feedbackError}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 1: GUESS (Spielfeld + Tastatur + Live-Race) */}
      {/* ================================================= */}
      {gameState.phase === 'GUESS' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Linke/Hauptspalte: Wordle-Grid + Tastatur */}
          <div className="space-y-5 lg:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 shadow-xl">
              <div className="h-2 w-full bg-slate-950">
                <div
                  className={`h-full transition-[width] duration-75 ease-linear ${
                    secondsLeft <= 15
                      ? 'bg-rose-500'
                      : secondsLeft <= 35
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="p-5">
                {/* Status-Banner bei fertigem Spieler */}
                {gameState.mySolved && (
                  <div className="mb-4 flex items-center justify-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-4 py-2.5 text-sm font-extrabold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      Gelöst in {gameState.myGuesses.length}/{gameState.maxAttempts}!
                      Warte auf die anderen…
                    </span>
                  </div>
                )}

                {gameState.myExhausted && (
                  <div className="mb-4 flex items-center justify-center gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 px-4 py-2.5 text-sm font-extrabold text-rose-300">
                    <XCircle className="h-4 w-4" />
                    <span>
                      Alle {gameState.maxAttempts} Versuche aufgebraucht – warte auf
                      Auflösung…
                    </span>
                  </div>
                )}

                {/* 6 × N Kachel-Raster */}
                <div className="mx-auto flex max-w-sm flex-col gap-2">
                  {Array.from({ length: gameState.maxAttempts }).map((_, rowIdx) => {
                    const submitted = gameState.myGuesses[rowIdx];
                    const isActiveRow =
                      canType && rowIdx === gameState.myGuesses.length;

                    return (
                      <div
                        key={rowIdx}
                        className="grid gap-2"
                        style={{
                          gridTemplateColumns: `repeat(${gameState.wordLength}, minmax(0, 1fr))`,
                        }}
                      >
                        {Array.from({ length: gameState.wordLength }).map(
                          (__, colIdx) => {
                            if (submitted) {
                              return (
                                <div
                                  key={colIdx}
                                  className={`flex aspect-square items-center justify-center rounded-xl border-2 font-mono text-2xl font-black uppercase shadow-sm transition sm:text-3xl ${getTileStyle(
                                    submitted.statuses[colIdx]
                                  )}`}
                                >
                                  {submitted.word[colIdx]}
                                </div>
                              );
                            }

                            const char = isActiveRow
                              ? currentInput[colIdx] ?? ''
                              : '';

                            return (
                              <div
                                key={colIdx}
                                className={`flex aspect-square items-center justify-center rounded-xl border-2 font-mono text-2xl font-black uppercase transition sm:text-3xl ${
                                  char
                                    ? 'border-indigo-400 bg-slate-950 text-white'
                                    : isActiveRow
                                    ? 'border-slate-600 bg-slate-950/80 text-slate-600'
                                    : 'border-slate-800 bg-slate-950/40 text-slate-700'
                                }`}
                              >
                                {char}
                              </div>
                            );
                          }
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* On-Screen-Tastatur (PC + Mobile-friendly) */}
                <div className="mt-6 space-y-1.5 select-none">
                  {KEYBOARD_ROWS.map((row, rIdx) => (
                    <div
                      key={rIdx}
                      className="flex items-center justify-center gap-1 sm:gap-1.5"
                    >
                      {row.map((key) => {
                        const isAction = key === 'ENTER' || key === 'BACKSPACE';
                        const status = isAction
                          ? undefined
                          : keyboardStatuses.get(key);

                        return (
                          <button
                            key={key}
                            type="button"
                            disabled={!canType}
                            onClick={() => handleVirtualKey(key)}
                            className={`flex h-11 items-center justify-center rounded-lg border font-mono text-xs font-extrabold transition active:scale-95 disabled:opacity-45 sm:h-12 sm:text-sm ${
                              isAction
                                ? 'min-w-[46px] px-2 sm:min-w-[64px] sm:px-3'
                                : 'min-w-[28px] flex-1 max-w-[42px]'
                            } ${
                              key === 'ENTER'
                                ? 'border-indigo-500/70 bg-indigo-600 text-white hover:bg-indigo-500'
                                : getKeyStyle(status)
                            }`}
                          >
                            {key === 'BACKSPACE' ? (
                              <Delete className="h-4 w-4" />
                            ) : key === 'ENTER' ? (
                              'OK'
                            ) : (
                              key
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>

                <p className="mt-3 text-center text-[11px] text-slate-500">
                  Tippe direkt auf deiner Tastatur (A–Z, Backspace, Enter) oder nutze
                  die Tasten oben. Ohne Umlaute/ß.
                </p>
              </div>
            </div>
          </div>

          {/* Rechte Spalte: Live-Farbmuster der anderen Spieler (Anti-Cheat: ohne Buchstaben!) */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Live-Race ({gameState.playerProgress.length} Spieler)
              </h3>

              {otherPlayersProgress.length > 0 ? (
                <div className="space-y-3">
                  {otherPlayersProgress.map((p) => (
                    <div
                      key={p.playerId}
                      className={`rounded-xl border p-3 ${
                        p.solved
                          ? 'border-emerald-500/40 bg-emerald-500/10'
                          : p.exhausted
                          ? 'border-rose-500/35 bg-rose-500/10'
                          : 'border-slate-800 bg-slate-950/70'
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="truncate font-bold text-white">
                          {p.name}
                        </span>
                        <span className="font-mono font-bold text-slate-300">
                          {p.solved
                            ? `✅ ${p.attemptsUsed}/${gameState.maxAttempts}`
                            : p.exhausted
                            ? `❌ ${p.attemptsUsed}/${gameState.maxAttempts}`
                            : `${p.attemptsUsed}/${gameState.maxAttempts}`}
                        </span>
                      </div>

                      {p.patterns.length > 0 ? (
                        <div className="space-y-1">
                          {p.patterns.map((patternRow, idx) => (
                            <div key={idx} className="flex gap-1">
                              {patternRow.map((st, cIdx) => (
                                <span
                                  key={cIdx}
                                  className={`h-3 flex-1 rounded-sm ${getMiniDotStyle(
                                    st
                                  )}`}
                                />
                              ))}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500">
                          Überlegt noch beim 1. Versuch…
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Solo-Modus aktiv – schlage deine eigene Bestzeit und Versuchsquote!
                </p>
              )}

              <div className="mt-4 space-y-1.5 border-t border-slate-800 pt-3 text-[11px] text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-emerald-500" />
                  <span>Richtiger Buchstabe, richtige Stelle</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-amber-400" />
                  <span>Buchstabe im Wort, falsche Stelle</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-slate-700" />
                  <span>Buchstabe nicht (mehr) im Wort</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 2: REVEAL (Auflösung + Runden-Übersicht)    */}
      {/* ================================================= */}
      {gameState.phase === 'REVEAL' && gameState.revealedWord && (
        <div className="space-y-5">
          {/* Gesuchtes Zielwort */}
          <div className="rounded-3xl border border-emerald-500/50 bg-gradient-to-b from-emerald-500/20 via-slate-900 to-slate-950 p-6 text-center shadow-xl">
            <Sparkles className="mx-auto mb-1.5 h-7 w-7 text-emerald-400" />
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
              Gesuchtes Wort (Runde {gameState.round})
            </p>
            <div className="mt-3 flex justify-center gap-2">
              {gameState.revealedWord.split('').map((ch, idx) => (
                <span
                  key={idx}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-emerald-400 bg-emerald-600 font-mono text-2xl font-black text-white shadow sm:h-14 sm:w-14 sm:text-3xl"
                >
                  {ch}
                </span>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Rundenergebnis inkl. Farbmuster & Speed-Bonus */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Runden-Übersicht
              </h3>
              <div className="space-y-2.5">
                {gameState.playerReveals.map((entry) => (
                  <div
                    key={entry.playerId}
                    className="rounded-xl border border-slate-800 bg-slate-950/75 p-3 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {entry.solved ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                        )}
                        <span className="font-bold text-white">{entry.name}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
                          {entry.solved
                            ? `${entry.attemptsUsed}/${gameState.maxAttempts} · ${(
                                (entry.solveTimeMs ?? 0) / 1000
                              ).toFixed(1)}s`
                            : 'Nicht gelöst'}
                        </span>
                        {entry.gotSpeedBonus && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                            <Zap className="h-3 w-3" />
                            Speed +100
                          </span>
                        )}
                      </div>
                      <span
                        className={`font-mono text-xs font-extrabold ${
                          entry.points > 0 ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        +{entry.points}
                      </span>
                    </div>

                    {entry.patterns.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {entry.patterns.map((pRow, idx) => (
                          <div key={idx} className="flex gap-0.5">
                            {pRow.map((st, cIdx) => (
                              <span
                                key={cIdx}
                                className={`h-2.5 w-2.5 rounded-[2px] ${getMiniDotStyle(
                                  st
                                )}`}
                              />
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Aktuelle Rangliste */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Zwischenstand (Wordle)
              </h3>
              <div className="space-y-2">
                {gameState.leaderboard.map((entry, idx) => (
                  <div
                    key={entry.playerId}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 font-mono text-xs font-bold text-slate-500">
                        #{idx + 1}
                      </span>
                      <span className="font-semibold text-white">
                        {entry.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono">
                      {entry.roundDelta > 0 && (
                        <span className="text-xs font-bold text-emerald-400">
                          +{entry.roundDelta}
                        </span>
                      )}
                      <span className="font-bold text-emerald-300">
                        {entry.matchScore} Pkt.
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {isHost ? (
            <button
              type="button"
              onClick={handleNextRound}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
            >
              <span>
                {gameState.round < gameState.totalRounds
                  ? 'Nächste Runde'
                  : 'End-Podium anzeigen'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <p className="text-center text-sm text-slate-400">
              Warte darauf, dass der Host die nächste Runde startet…
            </p>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 3: RESULT (End-Podium + Ø-Versuche)         */}
      {/* ================================================= */}
      {gameState.phase === 'RESULT' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-800 bg-gradient-to-b from-emerald-500/15 via-slate-900 to-slate-950 p-6 text-center shadow-2xl">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Trophy className="h-8 w-8" />
            </div>
            <h2 className="text-2xl font-black text-white sm:text-3xl">
              Wordle beendet!
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Alle Punkte wurden automatisch zur Gesamtrangliste addiert.
            </p>

            {/* Siegerpodest Top 3 */}
            <div className="mx-auto mt-8 grid max-w-xl grid-cols-3 items-end gap-3">
              <div className="flex flex-col items-center">
                {top2 ? (
                  <>
                    <span className="max-w-full truncate text-sm font-extrabold text-slate-200">
                      {top2.name}
                    </span>
                    <span className="mt-0.5 font-mono text-xs font-bold text-slate-400">
                      {top2.matchScore} Pkt.
                    </span>
                    <div className="mt-2 flex h-24 w-full flex-col items-center justify-center rounded-t-2xl border border-slate-600/60 bg-slate-800/90">
                      <Medal className="h-6 w-6 text-slate-300" />
                      <span className="mt-1 font-mono text-lg font-black text-slate-200">
                        2.
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="h-24 w-full" />
                )}
              </div>

              <div className="flex flex-col items-center">
                {top1 && (
                  <>
                    <span className="max-w-full truncate text-base font-black text-amber-300">
                      {top1.name}
                    </span>
                    <span className="mt-0.5 font-mono text-xs font-extrabold text-amber-200">
                      {top1.matchScore} Pkt.
                    </span>
                    <div className="mt-2 flex h-32 w-full flex-col items-center justify-center rounded-t-2xl border border-amber-400/70 bg-amber-500/20">
                      <Trophy className="h-7 w-7 text-amber-400" />
                      <span className="mt-1 font-mono text-xl font-black text-amber-300">
                        1.
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-col items-center">
                {top3 ? (
                  <>
                    <span className="max-w-full truncate text-sm font-extrabold text-amber-600">
                      {top3.name}
                    </span>
                    <span className="mt-0.5 font-mono text-xs font-bold text-slate-400">
                      {top3.matchScore} Pkt.
                    </span>
                    <div className="mt-2 flex h-20 w-full flex-col items-center justify-center rounded-t-2xl border border-amber-700/60 bg-amber-950/50">
                      <Medal className="h-5 w-5 text-amber-600" />
                      <span className="mt-0.5 font-mono text-base font-black text-amber-500">
                        3.
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="h-20 w-full" />
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Endstand & Ø-Versuche
            </h3>
            <div className="space-y-2">
              {gameState.leaderboard.map((entry, idx) => (
                <div
                  key={entry.playerId}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 ${
                    idx === 0
                      ? 'border-amber-500/50 bg-amber-500/10'
                      : 'border-slate-800 bg-slate-950/70'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 font-mono text-sm font-bold text-slate-400">
                      #{idx + 1}
                    </span>
                    <span className="font-bold text-white">{entry.name}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
                    <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-slate-300">
                      {entry.solvedCount}/{entry.totalRounds} gelöst · Ø{' '}
                      {entry.avgAttempts !== null
                        ? entry.avgAttempts.toLocaleString('de-DE')
                        : '–'}{' '}
                      Versuche
                    </span>
                    <span className="font-mono text-base font-extrabold text-emerald-300">
                      {entry.matchScore} Pkt.
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {isHost ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={handlePlayAgain}
                className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
              >
                <span>Nochmal spielen</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onEndGame}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3.5 text-sm font-bold text-slate-200 transition hover:bg-slate-700"
              >
                <Home className="h-4 w-4" />
                <span>Zurück zur Lobby</span>
              </button>
            </div>
          ) : (
            <p className="text-center text-sm text-slate-400">
              Warte auf den Host für eine neue Partie oder Rückkehr zur Lobby…
            </p>
          )}
        </div>
      )}
    </main>
  );
}
