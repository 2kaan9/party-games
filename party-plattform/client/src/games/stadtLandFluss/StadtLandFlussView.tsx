import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  Home,
  Medal,
  PenLine,
  Send,
  ThumbsDown,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  ActionResult,
  ClientRoomState,
  StadtLandFlussClientState,
  StadtLandFlussScoreReason,
} from '../../../../shared/types';

interface StadtLandFlussViewProps {
  roomState: ClientRoomState;
  gameState: StadtLandFlussClientState;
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

const SCORE_REASON_META: Record<
  StadtLandFlussScoreReason,
  { label: string; badgeClass: string }
> = {
  SOLE: {
    label: 'Einzige Antwort (+200)',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  UNIQUE: {
    label: 'Einzigartig (+100)',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  DUPLICATE: {
    label: 'Doppelt (+50)',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  },
  EMPTY: {
    label: 'Leer (0)',
    badgeClass: 'bg-slate-800 text-slate-500 border-slate-700',
  },
  WRONG_LETTER: {
    label: 'Falscher Buchstabe (0)',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  },
  VETOED: {
    label: 'Per Veto abgelehnt (0)',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
  },
};

export function StadtLandFlussView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: StadtLandFlussViewProps) {
  const [drafts, setDrafts] = useState<string[]>(['', '', '', '', '']);
  const [remainingMs, setRemainingMs] = useState(0);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const syncedRoundRef = useRef<number | null>(null);
  const syncTimeoutRef = useRef<number | null>(null);

  const isHost = roomState.hostId === roomState.myPlayerId;
  const allFilled = drafts.every((val) => val.trim().length > 0);
  const canSubmit =
    gameState.phase === 'FILL' &&
    !gameState.hasSubmitted &&
    (allFilled || Boolean(gameState.stoppedByName));

  // Initialisiert/restauriert eigene Antworten bei Rundenwechsel oder Reconnect (F5)
  useEffect(() => {
    if (syncedRoundRef.current !== gameState.round) {
      syncedRoundRef.current = gameState.round;
      setDrafts(
        gameState.myAnswers.length === 5
          ? [...gameState.myAnswers]
          : ['', '', '', '', '']
      );
      setFeedbackError(null);
    }
  }, [gameState.round, gameState.myAnswers]);

  useEffect(() => {
    setFeedbackError(null);
    return () => {
      if (syncTimeoutRef.current !== null) {
        window.clearTimeout(syncTimeoutRef.current);
      }
    };
  }, [gameState.phase, gameState.round]);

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
    gameState.phase === 'FILL' && gameState.roundDurationMs > 0
      ? Math.min(100, Math.max(0, (remainingMs / gameState.roundDurationMs) * 100))
      : 0;

  const scheduleDraftSync = (nextDrafts: string[]) => {
    if (syncTimeoutRef.current !== null) {
      window.clearTimeout(syncTimeoutRef.current);
    }
    syncTimeoutRef.current = window.setTimeout(() => {
      onGameAction('sync_draft', { answers: nextDrafts });
    }, 220);
  };

  const handleDraftChange = (index: number, value: string) => {
    if (gameState.hasSubmitted) return;
    const next = [...drafts];
    next[index] = value;
    setDrafts(next);
    scheduleDraftSync(next);
  };

  const handleSubmitAnswers = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setFeedbackError(null);

    if (syncTimeoutRef.current !== null) {
      window.clearTimeout(syncTimeoutRef.current);
    }

    onGameAction(
      'submit_answers',
      { answers: drafts, triggerStop: !gameState.stoppedByName },
      (res) => {
        if (!res.ok) {
          setFeedbackError(res.error ?? 'Abgabe fehlgeschlagen.');
        }
      }
    );
  };

  const handleToggleVeto = (categoryIndex: number, targetPlayerId: string) => {
    setFeedbackError(null);
    onGameAction('toggle_veto', { categoryIndex, targetPlayerId }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Veto konnte nicht gespeichert werden.');
      }
    });
  };

  const handleConfirmReview = () => {
    setFeedbackError(null);
    onGameAction('confirm_review', {}, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Runde konnte nicht ausgewertet werden.');
      }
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

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-cyan-300">
            <PenLine className="h-3.5 w-3.5" />
            Stadt, Land, Fluss
          </span>
          {gameState.phase !== 'RESULT' && (
            <span className="text-sm font-semibold text-slate-300">
              Runde {gameState.round} von {gameState.totalRounds}
            </span>
          )}
          <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-xs text-slate-400">
            {THEME_LABELS[gameState.settings.theme]} · {gameState.settings.roundSeconds}s
          </span>
        </div>

        {gameState.endsAt && (
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 font-mono text-sm font-bold ${
              secondsLeft <= 10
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
      {/* PHASE 1: FILL (5 Kategorien mit Buchstabe)        */}
      {/* ================================================= */}
      {gameState.phase === 'FILL' && (
        <div className="space-y-5">
          {/* Buchstaben-Banner + Timer */}
          <div className="overflow-hidden rounded-2xl border border-cyan-500/40 bg-gradient-to-b from-cyan-500/15 via-slate-900 to-slate-950 shadow-xl">
            <div className="h-2.5 w-full bg-slate-950">
              <div
                className={`h-full transition-[width] duration-75 ease-linear ${
                  secondsLeft <= 10
                    ? 'bg-rose-500'
                    : secondsLeft <= 20
                    ? 'bg-amber-400'
                    : 'bg-cyan-400'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-cyan-300">
                  Aktueller Anfangsbuchstabe
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Fülle alle 5 Kategorien aus – wer zuerst fertig ist, drückt STOPP!
                </p>
              </div>
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-cyan-400/70 bg-cyan-500/20 font-mono text-4xl font-black text-white shadow-lg">
                {gameState.letter}
              </div>
            </div>

            {gameState.stoppedByName && (
              <div className="flex items-center justify-center gap-2 border-t border-rose-500/40 bg-rose-500/20 px-4 py-2 text-xs font-extrabold text-rose-200">
                <Flag className="h-4 w-4" />
                <span>
                  {gameState.stoppedByName} hat STOPP gedrückt – Endspurt ({secondsLeft}s)!
                </span>
              </div>
            )}
          </div>

          {/* Eingabeformular */}
          {!gameState.hasSubmitted ? (
            <form
              onSubmit={handleSubmitAnswers}
              className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5"
            >
              <div className="space-y-3">
                {gameState.categories.map((catName, idx) => {
                  const val = drafts[idx] ?? '';
                  const trimmed = val.trim();
                  const wrongStart =
                    trimmed.length > 0 &&
                    trimmed.charAt(0).toUpperCase() !== gameState.letter;

                  return (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor={`slf-cat-${idx}`}
                          className="text-xs font-bold uppercase tracking-wider text-slate-300"
                        >
                          {idx + 1}. {catName}
                        </label>
                        {wrongStart && (
                          <span className="text-[11px] font-semibold text-rose-400">
                            Muss mit „{gameState.letter}“ beginnen!
                          </span>
                        )}
                      </div>
                      <input
                        id={`slf-cat-${idx}`}
                        type="text"
                        maxLength={60}
                        autoComplete="off"
                        placeholder={`${catName} mit ${gameState.letter}…`}
                        value={val}
                        onChange={(e) => handleDraftChange(idx, e.target.value)}
                        className={`w-full rounded-xl border bg-slate-950 px-4 py-3 text-base text-white placeholder-slate-600 outline-none transition focus:ring-2 ${
                          wrongStart
                            ? 'border-rose-500/70 focus:border-rose-400 focus:ring-rose-500/25'
                            : 'border-slate-700 focus:border-cyan-500 focus:ring-cyan-500/25'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>

              <button
                type="submit"
                disabled={!canSubmit}
                className={`flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-extrabold text-white transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  !gameState.stoppedByName
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-cyan-600 hover:bg-cyan-500'
                }`}
              >
                {!gameState.stoppedByName ? (
                  <>
                    <Flag className="h-4 w-4" />
                    <span>
                      {allFilled
                        ? 'STOPP! Abgeben (10s für alle)'
                        : 'Alle 5 Felder ausfüllen für STOPP!'}
                    </span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>Antworten jetzt einloggen</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/90 p-8 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-400" />
              <h3 className="text-lg font-extrabold text-white">
                Deine Antworten sind abgegeben!
              </h3>
              <p className="text-xs text-slate-400">
                Warte auf die restlichen Spieler…
              </p>
            </div>
          )}

          {/* Live-Status: Wer tippt noch / hat abgegeben? */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <div className="mb-2.5 flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-slate-400">
                Abgabestatus
              </span>
              <span className="font-mono font-bold text-cyan-300">
                {gameState.submittedPlayerIds.length}/{roomState.players.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {roomState.players.map((p) => {
                const done = gameState.submittedPlayerIds.includes(p.id);
                return (
                  <span
                    key={p.id}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                      done
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        done ? 'bg-emerald-400' : 'animate-pulse bg-slate-500'
                      }`}
                    />
                    {p.name} ({done ? 'abgegeben' : 'tippt noch…'})
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 2: REVIEW (Auflösung + Live-Veto-System)    */}
      {/* ================================================= */}
      {gameState.phase === 'REVIEW' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-500/40 bg-cyan-500/10 px-5 py-4">
            <div>
              <h2 className="text-lg font-black text-white">
                Auswertung · Buchstabe „{gameState.letter}“
              </h2>
              <p className="text-xs text-slate-300">
                Prüft gemeinsam im Discord-Call: Bei über 50 % Veto-Stimmen der
                anderen zählt eine Antwort 0 Punkte.
              </p>
            </div>
            <span className="rounded-xl bg-slate-950 px-4 py-2 font-mono text-2xl font-black text-cyan-300">
              {gameState.letter}
            </span>
          </div>

          {/* Alle 5 Kategorien nebeneinander / übersichtlich gestapelt */}
          <div className="space-y-4">
            {gameState.reviewCategories.map((cat) => (
              <div
                key={cat.categoryIndex}
                className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5"
              >
                <h3 className="mb-3 text-sm font-extrabold uppercase tracking-wider text-cyan-300">
                  {cat.categoryIndex + 1}. {cat.categoryName}
                </h3>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {cat.cells.map((cell) => {
                    const isMe = cell.playerId === roomState.myPlayerId;
                    const myVetoed = cell.vetoVoterIds.includes(
                      roomState.myPlayerId
                    );
                    const meta = SCORE_REASON_META[cell.scoreReason];
                    const canVeto = !isMe && !cell.autoInvalid;

                    return (
                      <div
                        key={cell.playerId}
                        className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                          cell.points > 0
                            ? 'border-slate-700 bg-slate-950/80'
                            : 'border-rose-500/25 bg-slate-950/40 opacity-80'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-400">
                              {cell.playerName}
                              {isMe ? ' (Du)' : ''}
                            </span>
                            <span className="font-mono text-xs font-black text-white">
                              +{cell.points}
                            </span>
                          </div>

                          <p
                            className={`mt-1.5 break-words text-base font-extrabold ${
                              cell.points > 0
                                ? 'text-white'
                                : 'text-slate-500 line-through'
                            }`}
                          >
                            {cell.rawText || '—'}
                          </p>
                        </div>

                        <div className="mt-3 space-y-2 border-t border-slate-800/80 pt-2.5">
                          <span
                            className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>

                          {!cell.autoInvalid && (
                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="text-[11px] text-slate-400">
                                Veto: {cell.vetoVoterIds.length}/{cell.vetoThreshold}
                              </span>

                              {canVeto && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleVeto(
                                      cat.categoryIndex,
                                      cell.playerId
                                    )
                                  }
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                                    myVetoed
                                      ? 'border-rose-400 bg-rose-500/25 text-rose-200'
                                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-rose-500/60 hover:text-rose-300'
                                  }`}
                                >
                                  <ThumbsDown className="h-3 w-3" />
                                  <span>{myVetoed ? 'Veto aktiv' : 'Ungültig'}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Live-Zwischenstand (inkl. Vorschau dieser Runde) */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Zwischenstand (Live-Vorschau inkl. dieser Runde)
            </h3>
            <div className="space-y-2">
              {gameState.leaderboard.map((entry, idx) => (
                <div
                  key={entry.playerId}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 font-mono text-xs font-bold text-slate-500">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-white">{entry.name}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono">
                    {entry.roundDelta > 0 ? (
                      <span className="text-xs font-bold text-emerald-400">
                        +{entry.roundDelta}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">+0</span>
                    )}
                    <span className="font-bold text-cyan-300">
                      {entry.matchScore} Pkt.
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {isHost ? (
            <button
              type="button"
              onClick={handleConfirmReview}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
            >
              <span>
                {gameState.round < gameState.totalRounds
                  ? 'Runde auswerten & nächster Buchstabe'
                  : 'Runde auswerten & Endergebnis anzeigen'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <p className="text-center text-sm text-slate-400">
              Warte darauf, dass der Host die Auswertung bestätigt…
            </p>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 3: RESULT (Top-3-Podium & Endstand)         */}
      {/* ================================================= */}
      {gameState.phase === 'RESULT' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-800 bg-gradient-to-b from-cyan-500/15 via-slate-900 to-slate-950 p-6 text-center shadow-2xl">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Trophy className="h-8 w-8" />
            </div>
            <h2 className="text-2xl font-black text-white sm:text-3xl">
              Stadt, Land, Fluss beendet!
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
              Endstand & Antwort-Statistik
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
                      {entry.validCount} gültig · {entry.uniqueCount} einzigartig
                    </span>
                    <span className="font-mono text-base font-extrabold text-cyan-300">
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
                <span>Nächste Runde</span>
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
              Warte auf den Host für die nächste Runde oder Rückkehr zur Lobby…
            </p>
          )}
        </div>
      )}
    </main>
  );
}
