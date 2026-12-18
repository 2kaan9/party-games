import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clapperboard,
  Clock,
  Home,
  Medal,
  MessageSquare,
  Play,
  Send,
  SkipForward,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  ActionResult,
  ClientRoomState,
  PantomimeClientState,
  PantomimeDifficulty,
} from '../../../../shared/types';

interface PantomimeViewProps {
  roomState: ClientRoomState;
  gameState: PantomimeClientState;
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

const DIFFICULTY_META: Record<
  PantomimeDifficulty,
  { label: string; badgeClass: string }
> = {
  easy: {
    label: 'Leicht',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  medium: {
    label: 'Mittel',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  hard: {
    label: 'Knifflig',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  },
};

export function PantomimeView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: PantomimeViewProps) {
  const [guessInput, setGuessInput] = useState('');
  const [remainingMs, setRemainingMs] = useState(0);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const isHost = roomState.hostId === roomState.myPlayerId;
  const guesserPlayers = roomState.players.filter(
    (p) => p.id !== gameState.actorId
  );

  useEffect(() => {
    setGuessInput('');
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
    gameState.phase === 'ACTING' && gameState.roundDurationMs > 0
      ? Math.min(100, Math.max(0, (remainingMs / gameState.roundDurationMs) * 100))
      : 0;

  const handleStartTurn = () => {
    setFeedbackError(null);
    onGameAction('start_turn', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Start fehlgeschlagen.');
    });
  };

  const handleSkipWord = () => {
    setFeedbackError(null);
    onGameAction('skip_word', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Überspringen fehlgeschlagen.');
    });
  };

  const handleSubmitGuess = (e: FormEvent) => {
    e.preventDefault();
    if (!guessInput.trim()) return;
    setFeedbackError(null);

    onGameAction('submit_guess', { text: guessInput.trim() }, (res) => {
      if (res.ok) {
        setGuessInput('');
      } else {
        setFeedbackError(res.error ?? 'Tipp konnte nicht gesendet werden.');
      }
    });
  };

  const handleMarkGuessed = (guesserId: string) => {
    setFeedbackError(null);
    onGameAction('mark_guessed', { guesserId }, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Auswahl fehlgeschlagen.');
    });
  };

  const handleMarkFailed = () => {
    setFeedbackError(null);
    onGameAction('mark_failed', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Aktion fehlgeschlagen.');
    });
  };

  const handleNextTurn = () => {
    setFeedbackError(null);
    onGameAction('next_turn', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Zugwechsel fehlgeschlagen.');
    });
  };

  const handlePlayAgain = () => {
    setFeedbackError(null);
    onGameAction('play_again', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Neustart fehlgeschlagen.');
    });
  };

  const top1 = gameState.roundSummary[0];
  const top2 = gameState.roundSummary[1];
  const top3 = gameState.roundSummary[2];

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-fuchsia-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-fuchsia-300">
            <Clapperboard className="h-3.5 w-3.5" />
            Pantomime
          </span>
          {gameState.phase !== 'RESULT' && (
            <span className="text-sm font-semibold text-slate-300">
              Zug {gameState.round} von {gameState.totalRounds}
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
      {/* PHASE 1: READY (Darsteller bereitmachen)          */}
      {/* ================================================= */}
      {gameState.phase === 'READY' && (
        <div className="space-y-5 rounded-3xl border border-fuchsia-500/40 bg-gradient-to-b from-fuchsia-500/15 via-slate-900 to-slate-950 p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-fuchsia-500/20 text-fuchsia-300">
            <Clapperboard className="h-8 w-8" />
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-fuchsia-300">
              Nächster Darsteller
            </p>
            <h2 className="mt-1 text-3xl font-black text-white">
              {gameState.actorName}
              {gameState.isActor && (
                <span className="ml-2 text-lg font-bold text-fuchsia-300">
                  (Du bist dran!)
                </span>
              )}
            </h2>
          </div>

          {gameState.isActor ? (
            <div className="mx-auto max-w-md space-y-4">
              <p className="text-sm text-slate-300">
                Kamera im Discord-Call an? Sobald du startest, siehst nur du den
                geheimen Begriff und der{' '}
                <strong>{gameState.settings.roundSeconds}-Sekunden-Timer</strong>{' '}
                läuft los.
              </p>
              <button
                type="button"
                onClick={handleStartTurn}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-fuchsia-600 px-6 py-4 text-base font-extrabold text-white transition hover:bg-fuchsia-500"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Runde starten</span>
              </button>
            </div>
          ) : (
            <div className="mx-auto max-w-md space-y-2">
              <p className="text-sm text-slate-300">
                Mach dich bereit zum Raten im Discord-Call (oder über den
                Live-Tipps-Feed)!
              </p>
              <p className="text-xs text-slate-500">
                Warte darauf, dass {gameState.actorName} die Runde startet…
              </p>
            </div>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 2: ACTING (Darsteller vs. Ratende)          */}
      {/* ================================================= */}
      {gameState.phase === 'ACTING' && (
        <div className="space-y-5">
          {/* Timer-Fortschrittsbalken */}
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 shadow-xl">
            <div className="h-2.5 w-full bg-slate-950">
              <div
                className={`h-full transition-[width] duration-75 ease-linear ${
                  secondsLeft <= 10
                    ? 'bg-rose-500'
                    : secondsLeft <= 20
                    ? 'bg-amber-400'
                    : 'bg-fuchsia-500'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {gameState.isActor ? (
              /* DARSTELLER-ANSICHT: Großes geheimes Zielwort + Überspringen */
              <div className="space-y-4 p-6 text-center">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {gameState.category && (
                    <span className="rounded-full border border-fuchsia-500/40 bg-fuchsia-500/15 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-fuchsia-300">
                      Kategorie: {gameState.category}
                    </span>
                  )}
                  {gameState.difficulty && (
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                        DIFFICULTY_META[gameState.difficulty].badgeClass
                      }`}
                    >
                      {DIFFICULTY_META[gameState.difficulty].label}
                    </span>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                    Dein geheimer Begriff (nur für dich sichtbar!)
                  </p>
                  <h2 className="mt-2 text-2xl font-black leading-snug text-white sm:text-4xl">
                    {gameState.secretWord}
                  </h2>
                </div>

                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    disabled={gameState.skipsLeft <= 0}
                    onClick={handleSkipWord}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200 transition hover:border-amber-400 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <SkipForward className="h-4 w-4" />
                    <span>Überspringen ({gameState.skipsLeft} übrig)</span>
                  </button>
                </div>
              </div>
            ) : (
              /* RATENDEN-ANSICHT: Nur Kategorie + Darsteller */
              <div className="space-y-3 p-6 text-center">
                <p className="text-xs font-bold uppercase tracking-widest text-fuchsia-300">
                  {gameState.actorName} spielt gerade vor!
                </p>
                {gameState.category && (
                  <div className="inline-block rounded-2xl border border-indigo-500/40 bg-indigo-500/15 px-5 py-2.5">
                    <span className="block text-[10px] font-bold uppercase tracking-widest text-indigo-300">
                      Hinweis · Kategorie
                    </span>
                    <span className="text-xl font-black text-white">
                      {gameState.category}
                    </span>
                  </div>
                )}
                <p className="text-xs text-slate-400">
                  Ruf deinen Tipp in den Discord-Call oder schick ihn unten in
                  den Live-Feed!
                </p>
              </div>
            )}
          </div>

          {/* DARSTELLER: „Richtig erraten! (Auswählen)“ + Niemand */}
          {gameState.isActor && (
            <div className="space-y-4 rounded-2xl border border-emerald-500/40 bg-slate-900/90 p-5">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Richtig erraten! Wer war zuerst?</span>
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Klicke auf den Spieler, der den Begriff erraten hat (+600 bis
                  +1000 Pkt. für den Errater, +500 Pkt. für dich).
                </p>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {guesserPlayers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleMarkGuessed(p.id)}
                    className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-left font-bold text-white transition hover:border-emerald-400 hover:bg-emerald-500/25"
                  >
                    <span>{p.name}</span>
                    <span className="text-xs font-semibold text-emerald-300">
                      Hat&apos;s erraten ✓
                    </span>
                  </button>
                ))}
              </div>

              <div className="border-t border-slate-800 pt-3">
                <button
                  type="button"
                  onClick={handleMarkFailed}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-300 transition hover:bg-rose-500/20"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Niemand hat es erraten (Aufgeben)</span>
                </button>
              </div>
            </div>
          )}

          {/* RATENDE: Live-Tipps-Eingabefeld */}
          {!gameState.isActor && (
            <form
              onSubmit={handleSubmitGuess}
              className="flex flex-col gap-2 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:flex-row"
            >
              <input
                type="text"
                maxLength={70}
                autoFocus
                placeholder="Optional: Deinen Tipp in den Live-Feed schreiben…"
                value={guessInput}
                onChange={(e) => setGuessInput(e.target.value)}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500"
              />
              <button
                type="submit"
                disabled={!guessInput.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
                <span>Tipp senden</span>
              </button>
            </form>
          )}

          {/* Live-Tipps-Feed (für alle sichtbar) */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
              <MessageSquare className="h-3.5 w-3.5 text-fuchsia-400" />
              <span>Live-Tipps-Feed</span>
            </h3>
            {gameState.liveGuesses.length > 0 ? (
              <div className="flex max-h-44 flex-col-reverse gap-1.5 overflow-y-auto">
                {[...gameState.liveGuesses].reverse().map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/75 px-3 py-2 text-sm"
                  >
                    <span>
                      <strong className="text-fuchsia-300">
                        {entry.playerName}:
                      </strong>{' '}
                      <span className="text-white">{entry.text}</span>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Noch keine schriftlichen Tipps – geraten wird im Call oder über
                das Eingabefeld.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 3: REVEAL (Auflösung + Punkte)              */}
      {/* ================================================= */}
      {gameState.phase === 'REVEAL' && (
        <div className="space-y-5">
          {gameState.winnerId ? (
            <div className="rounded-2xl border border-emerald-500/50 bg-emerald-500/15 p-6 text-center">
              <Sparkles className="mx-auto mb-2 h-8 w-8 text-emerald-400" />
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Richtig erraten!
              </p>
              <h2 className="mt-1 text-2xl font-black text-white">
                {gameState.winnerName} holt +{gameState.winnerPoints} Punkte!
              </h2>
              <p className="mt-1 text-sm text-emerald-200/80">
                Stark gespielt: {gameState.actorName} erhält +
                {gameState.actorPoints} Punkte als Darsteller.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-rose-500/50 bg-rose-500/15 p-6 text-center">
              <XCircle className="mx-auto mb-2 h-8 w-8 text-rose-400" />
              <p className="text-xs font-bold uppercase tracking-wider text-rose-300">
                {gameState.timeExpired ? 'Zeit abgelaufen!' : 'Nicht erraten!'}
              </p>
              <h2 className="mt-1 text-2xl font-black text-white">
                Diesmal 0 Punkte für diese Runde
              </h2>
            </div>
          )}

          {/* Aufgedecktes Zielwort */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Gesuchter Begriff ({gameState.category})
            </p>
            <p className="mt-1.5 text-2xl font-black text-fuchsia-300">
              {gameState.secretWord}
            </p>
          </div>

          {/* Zwischenstand */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Zwischenstand (Pantomime)
            </h3>
            <div className="space-y-2">
              {gameState.roundSummary.map((entry) => (
                <div
                  key={entry.playerId}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="font-semibold text-white">{entry.name}</span>
                  <div className="flex items-center gap-3 font-mono">
                    {entry.roundDelta > 0 && (
                      <span className="text-xs font-bold text-emerald-400">
                        +{entry.roundDelta}
                      </span>
                    )}
                    <span className="font-bold text-slate-200">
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
                onClick={handleNextTurn}
                className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
              >
                <span>
                  {gameState.round < gameState.totalRounds
                    ? 'Nächster Spieler'
                    : 'End-Rangliste anzeigen'}
                </span>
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
              Warte darauf, dass der Host weiterklickt…
            </p>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 4: RESULT (End-Rangliste mit Podium)        */}
      {/* ================================================= */}
      {gameState.phase === 'RESULT' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-800 bg-gradient-to-b from-fuchsia-500/15 via-slate-900 to-slate-950 p-6 text-center shadow-2xl">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Trophy className="h-8 w-8" />
            </div>
            <h2 className="text-2xl font-black text-white sm:text-3xl">
              Pantomime beendet!
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Jeder war einmal Darsteller – alle Punkte wurden zur Gesamtrangliste
              addiert.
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
              End-Rangliste
            </h3>
            <div className="space-y-2">
              {gameState.roundSummary.map((entry, idx) => (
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
                      {entry.guessedCount}× erraten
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
                type="button"
                onClick={handlePlayAgain}
                className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
              >
                <span>Neue Partie</span>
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
