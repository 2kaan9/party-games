import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Home,
  Medal,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  ActionResult,
  ClientRoomState,
  QuizDuellClientState,
} from '../../../../shared/types';

interface QuizDuellViewProps {
  roomState: ClientRoomState;
  gameState: QuizDuellClientState;
  onGameAction: (
    type: string,
    data?: unknown,
    callback?: (res: ActionResult) => void
  ) => void;
  onEndGame: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const THEME_LABELS = {
  normal: 'Normal',
  anime: 'Anime',
  gemischt: 'Gemischt',
} as const;

export function QuizDuellView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: QuizDuellViewProps) {
  const [remainingMs, setRemainingMs] = useState(0);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const isHost = roomState.hostId === roomState.myPlayerId;

  useEffect(() => {
    setFeedbackError(null);
  }, [gameState.round, gameState.phase]);

  // Feiner 50ms-Tick für flüssigen Timer-Fortschrittsbalken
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
    gameState.phase === 'QUESTION' && gameState.questionDurationMs > 0
      ? Math.min(100, Math.max(0, (remainingMs / gameState.questionDurationMs) * 100))
      : 0;

  const handleSelectOption = (optionIndex: number) => {
    if (gameState.phase !== 'QUESTION' || gameState.hasAnswered) return;
    setFeedbackError(null);

    onGameAction('submit_answer', { optionIndex }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Antwort konnte nicht gesendet werden.');
      }
    });
  };

  const handleNextQuestion = () => {
    setFeedbackError(null);
    onGameAction('next_question', {}, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Weiter-Aktion fehlgeschlagen.');
      }
    });
  };

  const handlePlayAgain = () => {
    setFeedbackError(null);
    onGameAction('play_again', {}, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Neue Runde konnte nicht gestartet werden.');
      }
    });
  };

  // Top 3 für das Siegerpodest
  const top1 = gameState.leaderboard[0];
  const top2 = gameState.leaderboard[1];
  const top3 = gameState.leaderboard[2];

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Zap className="h-3.5 w-3.5" />
            Quiz-Duell
          </span>
          {gameState.phase !== 'RESULT' && (
            <span className="text-sm font-semibold text-slate-300">
              Frage {gameState.round} von {gameState.totalRounds}
            </span>
          )}
          <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-xs text-slate-400">
            {gameState.phase !== 'RESULT' && gameState.category
              ? `${gameState.category} · `
              : ''}
            {THEME_LABELS[gameState.settings.theme]}
          </span>
        </div>

        {gameState.endsAt && (
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 font-mono text-sm font-bold ${
              gameState.phase === 'QUESTION' && secondsLeft <= 5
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
      {/* PHASE 1 & 2: FRAGE & AUFLÖSUNG                    */}
      {/* ================================================= */}
      {(gameState.phase === 'QUESTION' || gameState.phase === 'REVEAL') && (
        <div className="space-y-5">
          {/* Fragen-Karte + 15s-Fortschrittsbalken */}
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 shadow-xl">
            {gameState.phase === 'QUESTION' && (
              <div className="h-2 w-full bg-slate-950">
                <div
                  className={`h-full transition-[width] duration-75 ease-linear ${
                    secondsLeft <= 5
                      ? 'bg-rose-500'
                      : secondsLeft <= 10
                      ? 'bg-amber-400'
                      : 'bg-indigo-500'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            )}

            <div className="p-6 text-center">
              <span className="inline-block rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-indigo-300">
                {gameState.category}
              </span>
              <h2 className="mt-3 text-xl font-black leading-snug text-white sm:text-2xl">
                {gameState.question}
              </h2>
            </div>
          </div>

          {/* 4 Antwortmöglichkeiten (A–D) */}
          <div className="grid gap-3 sm:grid-cols-2">
            {gameState.options.map((optionText, idx) => {
              const isSelected = gameState.myOptionIndex === idx;
              const isReveal = gameState.phase === 'REVEAL';
              const isCorrectOption = isReveal && gameState.correctIndex === idx;
              const isWrongChoice =
                isReveal && isSelected && gameState.correctIndex !== idx;
              const voteCount = isReveal ? gameState.optionVoteCounts[idx] ?? 0 : 0;

              let cardStyle =
                'border-slate-700 bg-slate-900 text-white hover:border-indigo-400 hover:bg-slate-800';
              if (isReveal) {
                if (isCorrectOption) {
                  cardStyle =
                    'border-emerald-400 bg-emerald-500/20 text-white ring-2 ring-emerald-500/40';
                } else if (isWrongChoice) {
                  cardStyle =
                    'border-rose-500 bg-rose-500/20 text-rose-100 ring-2 ring-rose-500/40';
                } else {
                  cardStyle = 'border-slate-800 bg-slate-900/50 text-slate-400';
                }
              } else if (isSelected) {
                cardStyle =
                  'border-indigo-400 bg-indigo-500/20 text-white ring-2 ring-indigo-500/40';
              } else if (gameState.hasAnswered) {
                cardStyle = 'border-slate-800 bg-slate-900/50 text-slate-400';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={gameState.phase !== 'QUESTION' || gameState.hasAnswered}
                  onClick={() => handleSelectOption(idx)}
                  className={`flex min-h-[76px] items-center justify-between gap-3 rounded-2xl border p-4 text-left transition ${cardStyle} disabled:cursor-default`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-black ${
                        isCorrectOption
                          ? 'bg-emerald-500 text-slate-950'
                          : isWrongChoice
                          ? 'bg-rose-500 text-white'
                          : isSelected
                          ? 'bg-indigo-500 text-white'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="text-base font-bold leading-snug">
                      {optionText}
                    </span>
                  </div>

                  {isReveal && (
                    <span className="shrink-0 rounded-lg bg-slate-950/70 px-2 py-1 font-mono text-xs font-bold text-slate-300">
                      {voteCount}×
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Live-Antwortstatus während QUESTION */}
          {gameState.phase === 'QUESTION' && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-slate-400">
                  {gameState.hasAnswered
                    ? 'Antwort eingeloggt! Warte auf die anderen…'
                    : 'Je schneller du richtig klickst, desto mehr Bonuspunkte!'}
                </span>
                <span className="font-mono font-bold text-indigo-300">
                  {gameState.answeredPlayerIds.length}/{roomState.players.length}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {roomState.players.map((p) => {
                  const done = gameState.answeredPlayerIds.includes(p.id);
                  return (
                    <span
                      key={p.id}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                        done
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-slate-800 bg-slate-950 text-slate-500'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          done ? 'bg-emerald-400' : 'animate-pulse bg-slate-600'
                        }`}
                      />
                      {p.name}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Rundenauswertung + Rangliste während REVEAL */}
          {gameState.phase === 'REVEAL' && (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                {/* Wer lag richtig? */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                    Ergebnis dieser Frage
                  </h3>
                  <div className="space-y-2">
                    {gameState.playerReveals.map((entry) => (
                      <div
                        key={entry.playerId}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm"
                      >
                        <div className="flex items-center gap-2">
                          {entry.isCorrect ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                          ) : (
                            <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                          )}
                          <span className="font-semibold text-white">
                            {entry.name}
                          </span>
                          {entry.chosenIndex !== null ? (
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
                              {OPTION_LETTERS[entry.chosenIndex]}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-500">
                              Zeit um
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
                    ))}
                  </div>
                </div>

                {/* Aktuelle Zwischenrangliste */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                    Aktuelle Rangliste
                  </h3>
                  <div className="space-y-2">
                    {gameState.leaderboard.map((entry, idx) => (
                      <div
                        key={entry.playerId}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-5 font-mono text-xs font-bold text-slate-500">
                            #{idx + 1}
                          </span>
                          <span className="font-semibold text-white">
                            {entry.name}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-indigo-300">
                          {entry.matchScore} Pkt.
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Auto-Countdown + Optionaler Host-Weiter-Button */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-3.5">
                <span className="text-xs font-semibold text-slate-300">
                  {gameState.round < gameState.totalRounds
                    ? `Nächste Frage automatisch in ${secondsLeft}s…`
                    : `Endergebnis automatisch in ${secondsLeft}s…`}
                </span>

                {isHost && (
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-500"
                  >
                    <span>
                      {gameState.round < gameState.totalRounds
                        ? 'Sofort weiter'
                        : 'Zum Podium'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 3: END-RANGLISTE MIT PODIUM (TOP 3)         */}
      {/* ================================================= */}
      {gameState.phase === 'RESULT' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-800 bg-gradient-to-b from-amber-500/15 via-slate-900 to-slate-950 p-6 text-center shadow-2xl">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Trophy className="h-8 w-8" />
            </div>
            <h2 className="text-2xl font-black text-white sm:text-3xl">
              Quiz-Duell beendet!
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Alle Punkte wurden automatisch zur Gesamtrangliste addiert.
            </p>

            {/* Siegerpodest Top 3 */}
            <div className="mx-auto mt-8 grid max-w-xl grid-cols-3 items-end gap-3">
              {/* Platz 2 */}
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

              {/* Platz 1 */}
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

              {/* Platz 3 */}
              <div className="flex flex-col items-center">
                {top3 ? (
                  <>
                    <span className="max-w-full truncate text-sm font-extrabold text-amber-600">
                      {top3.name}
                    </span>
                    <span className="mt-0.5 font-mono text-xs font-bold text-slate-400">
                      {top3.matchScore} Pkt.
                    </span>
                    <div className="mt-2 flex h-18 w-full flex-col items-center justify-center rounded-t-2xl border border-amber-700/60 bg-amber-950/50 py-3">
                      <Medal className="h-5 w-5 text-amber-600" />
                      <span className="mt-0.5 font-mono text-base font-black text-amber-500">
                        3.
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="h-18 w-full" />
                )}
              </div>
            </div>
          </div>

          {/* Vollständige Tabelle inkl. Trefferquote */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Endstand & Trefferquote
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

                  <div className="flex items-center gap-4 text-xs sm:text-sm">
                    <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-slate-300">
                      {entry.correctCount}/{entry.totalQuestions} richtig (
                      {entry.accuracyPercent}%)
                    </span>
                    <span className="font-mono text-base font-extrabold text-indigo-300">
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
                onClick={handlePlayAgain}
                className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
              >
                <span>Nächste Runde</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={onEndGame}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3.5 text-sm font-bold text-slate-200 transition hover:bg-slate-700"
              >
                <Home className="h-4 w-4" />
                <span>Zurück zur Lobby</span>
              </button>
            </div>
          ) : (
            <p className="text-center text-sm text-slate-400">
              Warte auf den Host für eine neue Runde oder Rückkehr zur Lobby…
            </p>
          )}
        </div>
      )}
    </main>
  );
}
