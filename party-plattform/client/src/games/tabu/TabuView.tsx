import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  Eye,
  Home,
  Medal,
  MessageSquare,
  Mic,
  Play,
  Send,
  ShieldAlert,
  SkipForward,
  Trophy,
} from 'lucide-react';
import {
  ActionResult,
  ClientRoomState,
  TabuCardOutcome,
  TabuClientState,
} from '../../../../shared/types';

interface TabuViewProps {
  roomState: ClientRoomState;
  gameState: TabuClientState;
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

const OUTCOME_BADGE: Record<
  TabuCardOutcome,
  { label: string; badgeClass: string }
> = {
  GUESSED: {
    label: 'Erraten',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  TABU: {
    label: 'TABU-Verstoß',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
  },
  SKIPPED: {
    label: 'Übersprungen',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  EXPIRED: {
    label: 'Zeit abgelaufen',
    badgeClass: 'bg-slate-800 text-slate-400 border-slate-700',
  },
};

export function TabuView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: TabuViewProps) {
  const [guessInput, setGuessInput] = useState('');
  const [remainingMs, setRemainingMs] = useState(0);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const isHost = roomState.hostId === roomState.myPlayerId;
  const isDescriber = gameState.myRole === 'describer';
  const isWatchdog = gameState.myRole === 'watchdog';
  const isGuesser = gameState.myRole === 'guesser';

  const guesserPlayers = roomState.players.filter(
    (p) => p.id !== gameState.describerId && p.id !== gameState.watchdogId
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
    gameState.phase === 'PLAYING' && gameState.roundDurationMs > 0
      ? Math.min(100, Math.max(0, (remainingMs / gameState.roundDurationMs) * 100))
      : 0;

  const handleStartTurn = () => {
    setFeedbackError(null);
    onGameAction('start_turn', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Start fehlgeschlagen.');
    });
  };

  const handleMarkGuessed = (guesserId: string) => {
    setFeedbackError(null);
    onGameAction('mark_guessed', { guesserId }, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Aktion fehlgeschlagen.');
    });
  };

  const handleSkipCard = () => {
    setFeedbackError(null);
    onGameAction('skip_card', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Überspringen fehlgeschlagen.');
    });
  };

  const handleReportTabu = () => {
    setFeedbackError(null);
    onGameAction('report_tabu', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Tabu-Meldung fehlgeschlagen.');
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

  const top1 = gameState.leaderboard[0];
  const top2 = gameState.leaderboard[1];
  const top3 = gameState.leaderboard[2];

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-orange-300">
            <Ban className="h-3.5 w-3.5" />
            Tabu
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

      {/* Rollen-Leiste (außer RESULT) */}
      {gameState.phase !== 'RESULT' && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs ${
              isDescriber
                ? 'border-orange-400/60 bg-orange-500/15 text-orange-200'
                : 'border-slate-800 bg-slate-900/80 text-slate-300'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider">
              <Mic className="h-3.5 w-3.5 text-orange-400" />
              Erklärer
            </span>
            <span className="font-extrabold text-white">
              {gameState.describerName}
              {isDescriber ? ' (Du)' : ''}
            </span>
          </div>

          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs ${
              isWatchdog
                ? 'border-rose-400/60 bg-rose-500/15 text-rose-200'
                : 'border-slate-800 bg-slate-900/80 text-slate-300'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider">
              <Eye className="h-3.5 w-3.5 text-rose-400" />
              Wächter
            </span>
            <span className="font-extrabold text-white">
              {gameState.watchdogName}
              {isWatchdog ? ' (Du)' : ''}
            </span>
          </div>
        </div>
      )}

      {feedbackError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-sm font-medium text-amber-200">
          {feedbackError}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 1: READY                                    */}
      {/* ================================================= */}
      {gameState.phase === 'READY' && (
        <div className="space-y-5 rounded-3xl border border-orange-500/40 bg-gradient-to-b from-orange-500/15 via-slate-900 to-slate-950 p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-500/20 text-orange-300">
            <Ban className="h-8 w-8" />
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-orange-300">
              {isDescriber
                ? 'Du bist der Erklärer!'
                : isWatchdog
                ? 'Du bist der Tabu-Wächter!'
                : 'Du gehörst zum Rateteam!'}
            </p>
            <h2 className="mt-1 text-2xl font-black text-white sm:text-3xl">
              {gameState.describerName} erklärt · {gameState.watchdogName} wacht
            </h2>
          </div>

          {isDescriber ? (
            <div className="mx-auto max-w-md space-y-4">
              <p className="text-sm text-slate-300">
                Erkläre so viele Begriffe wie möglich in{' '}
                <strong>{gameState.settings.roundSeconds} Sekunden</strong> – aber
                sag keines der 5 roten Tabu-Wörter!
              </p>
              <button
                type="button"
                onClick={handleStartTurn}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-6 py-4 text-base font-extrabold text-white transition hover:bg-orange-500"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Zug starten</span>
              </button>
            </div>
          ) : isWatchdog ? (
            <p className="mx-auto max-w-md text-sm text-slate-300">
              Du siehst gleich dieselbe Tabu-Karte wie {gameState.describerName}.
              Hör im Discord-Call ganz genau hin und drücke sofort den roten{' '}
              <strong className="text-rose-300">TABU!</strong>-Button bei einem
              Verstoß!
            </p>
          ) : (
            <p className="mx-auto max-w-md text-sm text-slate-300">
              Hör im Discord-Call auf {gameState.describerName} und ruf (oder
              tippe) den gesuchten Begriff zuerst rein (+300 Pkt. pro Treffer).
              Warte auf den Start…
            </p>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 2: PLAYING                                  */}
      {/* ================================================= */}
      {gameState.phase === 'PLAYING' && (
        <div className="space-y-5">
          {/* Timer-Balken + Live-Zug-Statistik */}
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 shadow-xl">
            <div className="h-2.5 w-full bg-slate-950">
              <div
                className={`h-full transition-[width] duration-75 ease-linear ${
                  secondsLeft <= 10
                    ? 'bg-rose-500'
                    : secondsLeft <= 20
                    ? 'bg-amber-400'
                    : 'bg-orange-500'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-bold text-emerald-300">
                  Erraten: {gameState.turnGuessedCount}
                </span>
                <span className="font-bold text-rose-300">
                  Tabu: {gameState.turnTabuCount}
                </span>
                <span className="font-bold text-amber-300">
                  Skip: {gameState.turnSkippedCount}
                </span>
              </div>
              <span className="rounded-lg bg-slate-950 px-2.5 py-1 font-mono font-extrabold text-orange-300">
                Zugpunkte: {gameState.turnScore >= 0 ? `+${gameState.turnScore}` : gameState.turnScore}
              </span>
            </div>

            {/* Letztes Ereignis (Feedback-Banner) */}
            {gameState.lastEventText && (
              <div className="border-b border-slate-800 bg-slate-950/80 px-4 py-2 text-center text-xs font-bold text-slate-200">
                {gameState.lastEventText}
              </div>
            )}

            {/* TABU-KARTE (nur für Erklärer & Wächter sichtbar!) */}
            {(isDescriber || isWatchdog) && gameState.currentCard ? (
              <div className="p-6">
                <div className="mx-auto max-w-md overflow-hidden rounded-2xl border-2 border-orange-500/60 bg-slate-950 shadow-2xl">
                  <div className="bg-orange-600/25 px-5 py-4 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-orange-300">
                      Gesuchtes Wort
                    </p>
                    <h2 className="mt-1 text-2xl font-black text-white sm:text-3xl">
                      {gameState.currentCard.word}
                    </h2>
                  </div>

                  <div className="divide-y divide-slate-800/80 px-5 py-2">
                    <p className="py-1.5 text-center text-[10px] font-extrabold uppercase tracking-widest text-rose-400">
                      Verbotene Tabu-Wörter
                    </p>
                    {gameState.currentCard.forbidden.map((word, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-center gap-2 py-2 text-base font-bold text-rose-200"
                      >
                        <Ban className="h-4 w-4 text-rose-500" />
                        <span>{word}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* RATER-ANSICHT */
              <div className="space-y-2 p-7 text-center">
                <p className="text-xs font-bold uppercase tracking-widest text-orange-300">
                  {gameState.describerName} erklärt gerade!
                </p>
                <p className="text-xl font-black text-white">
                  Hör genau zu und rate mit!
                </p>
                <p className="text-xs text-slate-400">
                  Ruf deinen Tipp in den Discord-Call oder tipp ihn unten in den
                  Live-Feed.
                </p>
              </div>
            )}
          </div>

          {/* ERKLÄRER-STEUERUNG: Erraten (Spieler wählen) + Überspringen */}
          {isDescriber && (
            <div className="space-y-4 rounded-2xl border border-emerald-500/40 bg-slate-900/90 p-5">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Richtig erraten! Wer war zuerst? (+300 Pkt. für beide)</span>
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Klicke auf den Rater – danach kommt sofort die nächste Karte.
                </p>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {guesserPlayers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleMarkGuessed(p.id)}
                    className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-left font-bold text-white transition hover:border-emerald-400 hover:bg-emerald-500/30"
                  >
                    <span>{p.name}</span>
                    <span className="text-xs font-bold text-emerald-300">
                      Erraten (+300) ✓
                    </span>
                  </button>
                ))}
              </div>

              <div className="border-t border-slate-800 pt-3">
                <button
                  type="button"
                  onClick={handleSkipCard}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20"
                >
                  <SkipForward className="h-4 w-4" />
                  <span>Überspringen (-50 Pkt. · nächste Karte)</span>
                </button>
              </div>
            </div>
          )}

          {/* WÄCHTER-STEUERUNG: Großer roter TABU-Button */}
          {isWatchdog && (
            <div className="rounded-2xl border border-rose-500/50 bg-rose-950/30 p-5 text-center">
              <button
                type="button"
                onClick={handleReportTabu}
                className="flex w-full items-center justify-center gap-3 rounded-2xl bg-rose-600 px-6 py-5 text-lg font-black uppercase tracking-wider text-white shadow-xl transition hover:bg-rose-500 active:scale-[0.99]"
              >
                <ShieldAlert className="h-6 w-6" />
                <span>TABU! Verstoß melden (-100 Pkt.)</span>
              </button>
              <p className="mt-2.5 text-xs text-rose-200/80">
                Drücken, wenn {gameState.describerName} ein Tabu-Wort, einen
                Wortteil davon oder das Zielwort selbst sagt.
              </p>
            </div>
          )}

          {/* RATER: Live-Tipps-Eingabefeld */}
          {isGuesser && (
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
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-orange-500"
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

          {/* Live-Tipps-Feed */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
              <MessageSquare className="h-3.5 w-3.5 text-orange-400" />
              <span>Live-Tipps-Feed</span>
            </h3>
            {gameState.liveGuesses.length > 0 ? (
              <div className="flex max-h-40 flex-col-reverse gap-1.5 overflow-y-auto">
                {[...gameState.liveGuesses].reverse().map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-lg bg-slate-950/75 px-3 py-2 text-sm"
                  >
                    <strong className="text-orange-300">{entry.playerName}:</strong>{' '}
                    <span className="text-white">{entry.text}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Noch keine schriftlichen Tipps für die aktuelle Karte.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 3: TURN_END (Zug-Zusammenfassung)           */}
      {/* ================================================= */}
      {gameState.phase === 'TURN_END' && (
        <div className="space-y-5">
          <div className="rounded-3xl border border-orange-500/40 bg-gradient-to-b from-orange-500/15 via-slate-900 to-slate-950 p-6 text-center shadow-xl">
            <p className="text-xs font-bold uppercase tracking-widest text-orange-300">
              Zeit abgelaufen · Zug-Zusammenfassung
            </p>
            <h2 className="mt-1 text-2xl font-black text-white">
              {gameState.describerName}:{' '}
              <span className="font-mono text-orange-300">
                {gameState.turnScore >= 0
                  ? `+${gameState.turnScore}`
                  : gameState.turnScore}{' '}
                Pkt.
              </span>
            </h2>

            <div className="mx-auto mt-4 grid max-w-md grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <p className="font-mono text-2xl font-black text-emerald-300">
                  {gameState.turnGuessedCount}
                </p>
                <p className="text-[11px] font-bold text-emerald-200/80">Erraten</p>
              </div>
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
                <p className="font-mono text-2xl font-black text-rose-300">
                  {gameState.turnTabuCount}
                </p>
                <p className="text-[11px] font-bold text-rose-200/80">Tabu</p>
              </div>
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                <p className="font-mono text-2xl font-black text-amber-300">
                  {gameState.turnSkippedCount}
                </p>
                <p className="text-[11px] font-bold text-amber-200/80">
                  Übersprungen
                </p>
              </div>
            </div>
          </div>

          {/* Gespielte Karten dieses Zugs */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Karten in diesem Zug
            </h3>
            <div className="space-y-2">
              {gameState.turnCards.map((item, idx) => {
                const badge = OUTCOME_BADGE[item.outcome];
                return (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">{item.word}</span>
                      {item.guesserName && (
                        <span className="text-xs text-emerald-300">
                          (erraten von {item.guesserName})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${badge.badgeClass}`}
                      >
                        {badge.label}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-300">
                        {item.describerDelta > 0
                          ? `+${item.describerDelta}`
                          : item.describerDelta}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Zwischenstand */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Zwischenstand (Tabu)
            </h3>
            <div className="space-y-2">
              {gameState.leaderboard.map((entry, idx) => (
                <div
                  key={entry.playerId}
                  className="flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 font-mono text-xs font-bold text-slate-500">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-white">{entry.name}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono">
                    {entry.turnDelta !== 0 && (
                      <span
                        className={`text-xs font-bold ${
                          entry.turnDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {entry.turnDelta > 0 ? `+${entry.turnDelta}` : entry.turnDelta}
                      </span>
                    )}
                    <span className="font-bold text-orange-300">
                      {entry.matchScore} Pkt.
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {isHost || isDescriber ? (
            <button
              type="button"
              onClick={handleNextTurn}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
            >
              <span>
                {gameState.round < gameState.totalRounds
                  ? 'Nächster Spieler'
                  : 'End-Rangliste anzeigen'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <p className="text-center text-sm text-slate-400">
              Warte darauf, dass der Host oder {gameState.describerName} weiterklickt…
            </p>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 4: RESULT (Top-3-Podium & Endstand)         */}
      {/* ================================================= */}
      {gameState.phase === 'RESULT' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-800 bg-gradient-to-b from-orange-500/15 via-slate-900 to-slate-950 p-6 text-center shadow-2xl">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Trophy className="h-8 w-8" />
            </div>
            <h2 className="text-2xl font-black text-white sm:text-3xl">
              Tabu beendet!
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Jeder war einmal Erklärer – alle Punkte wurden zur Gesamtrangliste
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
              Endstand & Karten-Statistik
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
                      {entry.explainedCount} erklärt · {entry.guessedCount} erraten
                    </span>
                    <span className="font-mono text-base font-extrabold text-orange-300">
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
