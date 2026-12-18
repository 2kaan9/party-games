import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Clock,
  Flame,
  Home,
  Medal,
  Scale,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  ActionResult,
  ClientRoomState,
  HigherLowerCard,
  HigherLowerChoice,
  HigherLowerClientState,
} from '../../../../shared/types';

interface HigherLowerViewProps {
  roomState: ClientRoomState;
  gameState: HigherLowerClientState;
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

function formatCardValue(card: HigherLowerCard): string {
  if (card.value === null) return '?';
  const formattedNumber =
    card.metricGroup === 'release_year'
      ? String(card.value)
      : card.value.toLocaleString('de-DE');

  return card.unit ? `${formattedNumber} ${card.unit}` : formattedNumber;
}

export function HigherLowerView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: HigherLowerViewProps) {
  const [remainingMs, setRemainingMs] = useState(0);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const isHost = roomState.hostId === roomState.myPlayerId;

  useEffect(() => {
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

  const handleGuess = (choice: HigherLowerChoice) => {
    if (gameState.phase !== 'GUESS' || gameState.hasGuessed) return;
    setFeedbackError(null);

    onGameAction('submit_guess', { choice }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Tipp konnte nicht gespeichert werden.');
      }
    });
  };

  const handleNextCard = () => {
    setFeedbackError(null);
    onGameAction('next_card', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Weiter-Aktion fehlgeschlagen.');
    });
  };

  const handlePlayAgain = () => {
    setFeedbackError(null);
    onGameAction('play_again', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Neue Runde fehlgeschlagen.');
    });
  };

  const top1 = gameState.leaderboard[0];
  const top2 = gameState.leaderboard[1];
  const top3 = gameState.leaderboard[2];

  const myReveal =
    gameState.phase === 'REVEAL'
      ? gameState.playerReveals.find((r) => r.playerId === roomState.myPlayerId)
      : null;

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-teal-300">
            <Scale className="h-3.5 w-3.5" />
            Higher / Lower
          </span>
          {gameState.phase !== 'RESULT' && (
            <span className="text-sm font-semibold text-slate-300">
              Vergleich {gameState.round} von {gameState.totalRounds}
            </span>
          )}
          <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-xs text-slate-400">
            {gameState.leftCard && gameState.phase !== 'RESULT'
              ? `${gameState.leftCard.metricLabel} · `
              : ''}
            {THEME_LABELS[gameState.settings.theme]}
          </span>
        </div>

        {gameState.endsAt && (
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 font-mono text-sm font-bold ${
              gameState.phase === 'GUESS' && secondsLeft <= 4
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
      {/* PHASE 1 & 2: VERGLEICH & AUFLÖSUNG                */}
      {/* ================================================= */}
      {(gameState.phase === 'GUESS' || gameState.phase === 'REVEAL') &&
        gameState.leftCard &&
        gameState.rightCard && (
          <div className="space-y-5">
            {/* Timer-Balken während GUESS */}
            {gameState.phase === 'GUESS' && (
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900">
                <div
                  className={`h-full transition-[width] duration-75 ease-linear ${
                    secondsLeft <= 4
                      ? 'bg-rose-500'
                      : secondsLeft <= 7
                      ? 'bg-amber-400'
                      : 'bg-teal-400'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            )}

            {/* Vergleichs-Karten (Links Referenz vs. Rechts Ziel) */}
            <div className="relative grid gap-4 md:grid-cols-2">
              {/* LINKE KARTE (Referenz mit sichtbarem Wert) */}
              <div className="flex flex-col justify-between rounded-3xl border border-slate-700 bg-gradient-to-b from-slate-800/70 to-slate-900 p-6 text-center shadow-xl">
                <div>
                  <span className="inline-block rounded-full border border-slate-600/60 bg-slate-950/60 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    Referenz · {gameState.leftCard.metricLabel}
                  </span>
                  <h2 className="mt-4 text-2xl font-black text-white sm:text-3xl">
                    {gameState.leftCard.title}
                  </h2>
                </div>

                <div className="mt-6 rounded-2xl border border-slate-700/80 bg-slate-950/80 px-4 py-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {gameState.leftCard.metricLabel}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-black text-teal-300 sm:text-3xl">
                    {formatCardValue(gameState.leftCard)}
                  </p>
                </div>
              </div>

              {/* RECHTE KARTE (Unbekannt in GUESS, aufgedeckt in REVEAL) */}
              <div
                className={`flex flex-col justify-between rounded-3xl border p-6 text-center shadow-xl transition ${
                  gameState.phase === 'REVEAL'
                    ? myReveal?.isCorrect
                      ? 'border-emerald-400/70 bg-gradient-to-b from-emerald-500/20 via-slate-900 to-slate-950'
                      : 'border-rose-500/70 bg-gradient-to-b from-rose-500/20 via-slate-900 to-slate-950'
                    : 'border-teal-500/40 bg-gradient-to-b from-teal-500/15 via-slate-900 to-slate-950'
                }`}
              >
                <div>
                  <span className="inline-block rounded-full border border-teal-500/40 bg-teal-500/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-teal-300">
                    Höher oder Tiefer?
                  </span>
                  <h2 className="mt-4 text-2xl font-black text-white sm:text-3xl">
                    {gameState.rightCard.title}
                  </h2>
                </div>

                {gameState.phase === 'GUESS' ? (
                  <div className="mt-6 space-y-3">
                    <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/70 py-3">
                      <span className="font-mono text-3xl font-black text-slate-400">
                        ?
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        disabled={gameState.hasGuessed}
                        onClick={() => handleGuess('higher')}
                        className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-4 text-base font-extrabold transition ${
                          gameState.myGuess === 'higher'
                            ? 'border-emerald-400 bg-emerald-500/25 text-white ring-2 ring-emerald-500/40'
                            : gameState.hasGuessed
                            ? 'cursor-default border-slate-800 bg-slate-900/50 text-slate-500'
                            : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:border-emerald-400 hover:bg-emerald-500/25'
                        }`}
                      >
                        <ArrowUp className="h-5 w-5" />
                        <span>Höher</span>
                      </button>

                      <button
                        type="button"
                        disabled={gameState.hasGuessed}
                        onClick={() => handleGuess('lower')}
                        className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-4 text-base font-extrabold transition ${
                          gameState.myGuess === 'lower'
                            ? 'border-rose-400 bg-rose-500/25 text-white ring-2 ring-rose-500/40'
                            : gameState.hasGuessed
                            ? 'cursor-default border-slate-800 bg-slate-900/50 text-slate-500'
                            : 'border-rose-500/50 bg-rose-500/15 text-rose-200 hover:border-rose-400 hover:bg-rose-500/25'
                        }`}
                      >
                        <ArrowDown className="h-5 w-5" />
                        <span>Tiefer</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-6 rounded-2xl border border-slate-700/80 bg-slate-950/85 px-4 py-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Ergebnis:{' '}
                      <span
                        className={
                          gameState.correctChoice === 'higher'
                            ? 'text-emerald-300'
                            : 'text-rose-300'
                        }
                      >
                        {gameState.correctChoice === 'higher'
                          ? 'HÖHER ▲'
                          : 'TIEFER ▼'}
                      </span>
                    </p>
                    <p className="mt-1 font-mono text-2xl font-black text-white sm:text-3xl">
                      {formatCardValue(gameState.rightCard)}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Abgabestatus während GUESS */}
            {gameState.phase === 'GUESS' && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                <div className="mb-2.5 flex items-center justify-between text-xs">
                  <span className="font-bold uppercase tracking-wider text-slate-400">
                    {gameState.hasGuessed
                      ? `Eingeloggt (${
                          gameState.myGuess === 'higher' ? 'Höher' : 'Tiefer'
                        }) – warte auf die anderen…`
                      : 'Richtig bringt 500 Pkt. + Streak-Bonus bis +600 Pkt.!'}
                  </span>
                  <span className="font-mono font-bold text-teal-300">
                    {gameState.guessedPlayerIds.length}/{roomState.players.length}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {roomState.players.map((p) => {
                    const done = gameState.guessedPlayerIds.includes(p.id);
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

            {/* Auswertung & Zwischenrangliste während REVEAL */}
            {gameState.phase === 'REVEAL' && (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  {/* Runden-Ergebnisse */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                      Ergebnis dieser Karte
                    </h3>
                    <div className="space-y-2">
                      {gameState.playerReveals.map((entry) => (
                        <div
                          key={entry.playerId}
                          className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            {entry.isCorrect ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                            ) : (
                              <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                            )}
                            <span className="font-semibold text-white">
                              {entry.name}
                            </span>
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-300">
                              {entry.choice === 'higher'
                                ? 'Höher'
                                : entry.choice === 'lower'
                                ? 'Tiefer'
                                : 'Zeit um'}
                            </span>
                            {entry.currentStreak >= 2 && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
                                <Flame className="h-3 w-3" />
                                {entry.currentStreak}×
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

                  {/* Aktuelle Rangliste */}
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
                            {entry.currentStreak >= 2 && (
                              <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-300">
                                <Flame className="h-3.5 w-3.5" />
                                {entry.currentStreak}
                              </span>
                            )}
                          </div>
                          <span className="font-mono font-bold text-teal-300">
                            {entry.matchScore} Pkt.
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Auto-Countdown + Host-Button */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-3.5">
                  <span className="text-xs font-semibold text-slate-300">
                    {gameState.round < gameState.totalRounds
                      ? `Nächste Karte automatisch in ${secondsLeft}s…`
                      : `Endergebnis automatisch in ${secondsLeft}s…`}
                  </span>

                  {isHost && (
                    <button
                      type="button"
                      onClick={handleNextCard}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-500"
                    >
                      <span>
                        {gameState.round < gameState.totalRounds
                          ? 'Nächste Karte'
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
      {/* PHASE 3: END-RANGLISTE MIT TOP-3-PODIUM           */}
      {/* ================================================= */}
      {gameState.phase === 'RESULT' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-800 bg-gradient-to-b from-teal-500/15 via-slate-900 to-slate-950 p-6 text-center shadow-2xl">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Trophy className="h-8 w-8" />
            </div>
            <h2 className="text-2xl font-black text-white sm:text-3xl">
              Higher / Lower beendet!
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

          {/* Endtabelle inkl. bester Streak */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Endstand & Beste Streak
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
                      {entry.correctCount}/{gameState.totalRounds} richtig
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 font-mono font-bold text-amber-300">
                      <Flame className="h-3.5 w-3.5" />
                      Beste Streak: {entry.bestStreak}
                    </span>
                    <span className="font-mono text-base font-extrabold text-teal-300">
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
