import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  HelpCircle,
  Home,
  Medal,
  Send,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Trophy,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  ActionResult,
  ClientRoomState,
  JustOneCancelReason,
  JustOneClientState,
} from '../../../../shared/types';

interface JustOneViewProps {
  roomState: ClientRoomState;
  gameState: JustOneClientState;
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

const CANCEL_REASON_LABELS: Record<JustOneCancelReason, string> = {
  DUPLICATE: 'Auto-Duplikat',
  MATCHES_WORD: 'Ist das Zielwort',
  MANUAL: 'Manuell gestrichen',
};

function getTeamRating(score: number, total: number): string {
  const ratio = total > 0 ? score / total : 0;
  if (ratio >= 0.9) return 'Legendäre Gedankenleser!';
  if (ratio >= 0.75) return 'Starkes Team-Ergebnis!';
  if (ratio >= 0.5) return 'Solide Runde – da geht noch mehr!';
  return 'Viele doppelte Gedanken – Revanche!';
}

export function JustOneView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: JustOneViewProps) {
  const [clueInput, setClueInput] = useState('');
  const [guessInput, setGuessInput] = useState('');
  const [remainingMs, setRemainingMs] = useState(0);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const isHost = roomState.hostId === roomState.myPlayerId;
  const isGuesser = gameState.myRole === 'guesser';
  const isClueGiver = gameState.myRole === 'clueGiver';

  useEffect(() => {
    setClueInput('');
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
    gameState.phase === 'CLUE' && gameState.clueDurationMs > 0
      ? Math.min(100, Math.max(0, (remainingMs / gameState.clueDurationMs) * 100))
      : 0;

  const handleSubmitClue = (e: FormEvent) => {
    e.preventDefault();
    if (!clueInput.trim()) return;
    setFeedbackError(null);

    onGameAction('submit_clue', { clue: clueInput.trim() }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Hinweis konnte nicht gesendet werden.');
      }
    });
  };

  const handleToggleCancel = (targetPlayerId: string) => {
    setFeedbackError(null);
    onGameAction('toggle_cancel', { targetPlayerId }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Status konnte nicht geändert werden.');
      }
    });
  };

  const handleReleaseClues = () => {
    setFeedbackError(null);
    onGameAction('release_clues', {}, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Freigabe fehlgeschlagen.');
      }
    });
  };

  const handleSubmitGuess = (e: FormEvent) => {
    e.preventDefault();
    if (!guessInput.trim()) return;
    setFeedbackError(null);

    onGameAction('submit_guess', { guess: guessInput.trim() }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Tipp konnte nicht gesendet werden.');
      }
    });
  };

  const handlePassGuess = () => {
    setFeedbackError(null);
    onGameAction('pass_guess', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Passen fehlgeschlagen.');
    });
  };

  const handleOverrideCorrect = () => {
    setFeedbackError(null);
    onGameAction('override_correct', {}, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Wertung konnte nicht angepasst werden.');
      }
    });
  };

  const handleNextCard = () => {
    setFeedbackError(null);
    onGameAction('next_card', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Kartenwechsel fehlgeschlagen.');
    });
  };

  const handlePlayAgain = () => {
    setFeedbackError(null);
    onGameAction('play_again', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Neustart fehlgeschlagen.');
    });
  };

  const validCluesCount =
    gameState.totalSubmittedClues - gameState.cancelledCluesCount;
  const top1 = gameState.leaderboard[0];
  const top2 = gameState.leaderboard[1];
  const top3 = gameState.leaderboard[2];

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-lime-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-lime-300">
            <Sparkles className="h-3.5 w-3.5" />
            Just One
          </span>
          {gameState.phase !== 'RESULT' && (
            <span className="text-sm font-semibold text-slate-300">
              Karte {gameState.round} von {gameState.totalRounds}
            </span>
          )}
          <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-xs text-slate-400">
            {THEME_LABELS[gameState.settings.theme]} · Team:{' '}
            <strong className="font-mono text-lime-300">
              {gameState.teamScore}/{gameState.totalRounds}
            </strong>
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

      {/* Rollen- & Zielwort-Banner (außer REVEAL & RESULT) */}
      {gameState.phase !== 'REVEAL' && gameState.phase !== 'RESULT' && (
        <div
          className={`rounded-2xl border p-5 shadow-xl ${
            isGuesser
              ? 'border-amber-500/40 bg-gradient-to-br from-amber-500/15 via-slate-900 to-slate-950'
              : 'border-lime-500/40 bg-gradient-to-br from-lime-500/15 via-slate-900 to-slate-950'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Aktiver Rater
              </p>
              <p className="mt-0.5 text-xl font-black text-white">
                {gameState.guesserName}
                {isGuesser && (
                  <span className="ml-2 text-sm font-bold text-amber-300">
                    (Du!)
                  </span>
                )}
              </p>
            </div>

            <div className="text-left sm:text-right">
              {isClueGiver && gameState.secretWord ? (
                <>
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-lime-300 sm:justify-end">
                    <Eye className="h-3.5 w-3.5" />
                    <span>Geheimes Zielwort</span>
                  </p>
                  <p className="mt-0.5 text-2xl font-black text-white sm:text-3xl">
                    {gameState.secretWord}
                  </p>
                </>
              ) : (
                <>
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300 sm:justify-end">
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Deine Rolle: Rater</span>
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-amber-200/90">
                    Zielwort geheim – gleich kommen deine Hinweise!
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {feedbackError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-sm font-medium text-amber-200">
          {feedbackError}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 1: CLUE (Hinweisgeber tippen 1 Wort ein)    */}
      {/* ================================================= */}
      {gameState.phase === 'CLUE' && (
        <div className="space-y-5">
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 shadow-xl">
            <div className="h-2 w-full bg-slate-950">
              <div
                className={`h-full transition-[width] duration-75 ease-linear ${
                  secondsLeft <= 10
                    ? 'bg-rose-500'
                    : secondsLeft <= 20
                    ? 'bg-amber-400'
                    : 'bg-lime-400'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="p-6">
              {isClueGiver ? (
                !gameState.hasSubmittedClue ? (
                  <form onSubmit={handleSubmitClue} className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-lime-300">
                        Dein kreativer Ein-Wort-Hinweis (ohne Absprache!)
                      </label>
                      <input
                        type="text"
                        maxLength={24}
                        autoFocus
                        placeholder="Genau 1 Wort (max. 24 Zeichen)…"
                        value={clueInput}
                        onChange={(e) => setClueInput(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-base font-bold text-white placeholder-slate-500 outline-none focus:border-lime-400 focus:ring-2 focus:ring-lime-500/25"
                      />
                      <p className="mt-1.5 text-xs text-slate-400">
                        Achtung: Doppelte Hinweise werden gleich gestrichen! Sei
                        kreativ, aber für {gameState.guesserName} verständlich.
                      </p>
                    </div>
                    <button
                      type="submit"
                      disabled={!clueInput.trim()}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime-600 px-5 py-3.5 text-sm font-extrabold text-slate-950 transition hover:bg-lime-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Send className="h-4 w-4" />
                      <span>Hinweis geheim absenden</span>
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-col items-center gap-2 py-4 text-center">
                    <CheckCircle2 className="h-10 w-10 text-emerald-400" />
                    <h3 className="text-lg font-extrabold text-white">
                      Hinweis eingeloggt!
                    </h3>
                    {gameState.myClueText && (
                      <span className="rounded-lg border border-slate-800 bg-slate-950 px-3.5 py-1.5 text-sm font-bold text-lime-300">
                        „{gameState.myClueText}“
                      </span>
                    )}
                    <p className="text-xs text-slate-400">
                      Warte auf die anderen Hinweisgeber…
                    </p>
                  </div>
                )
              ) : (
                <div className="flex flex-col items-center gap-2 py-4 text-center">
                  <HelpCircle className="h-10 w-10 text-amber-400" />
                  <h3 className="text-lg font-extrabold text-white">
                    Deine Mitspieler denken sich Hinweise aus…
                  </h3>
                  <p className="text-sm text-slate-300">
                    Eingegangene Hinweise:{' '}
                    <strong className="font-mono text-lime-300">
                      {gameState.submittedCluePlayerIds.length}/
                      {gameState.expectedClueGiverIds.length}
                    </strong>
                  </p>
                </div>
              )}

              {/* Live-Status der Hinweisgeber */}
              <div className="mt-5 border-t border-slate-800 pt-4">
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Hinweisgeber-Status
                </p>
                <div className="flex flex-wrap gap-2">
                  {gameState.expectedClueGiverIds.map((pid) => {
                    const player = roomState.players.find((p) => p.id === pid);
                    const done = gameState.submittedCluePlayerIds.includes(pid);
                    return (
                      <span
                        key={pid}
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
                        {player?.name ?? 'Spieler'}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 2: FILTER (Duplikate streichen)             */}
      {/* ================================================= */}
      {gameState.phase === 'FILTER' && (
        <div className="space-y-5">
          {isClueGiver ? (
            <>
              <div className="rounded-2xl border border-lime-500/40 bg-slate-900/90 p-5">
                <div className="mb-4">
                  <h2 className="text-lg font-black text-white">
                    Duplikate prüfen & streichen
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Identische Hinweise wurden automatisch gestrichen. Klicke
                    ähnliche Wortstämme (z. B. „Auto“ & „Autos“) kurz an, um sie
                    ebenfalls zu streichen oder wieder freizugeben.
                  </p>
                </div>

                {gameState.clues.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {gameState.clues.map((clue) => (
                      <button
                        key={clue.playerId}
                        type="button"
                        onClick={() => handleToggleCancel(clue.playerId)}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-left transition ${
                          clue.isCancelled
                            ? 'border-rose-500/50 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20'
                            : 'border-emerald-500/40 bg-emerald-500/10 text-white hover:bg-emerald-500/20'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block text-xs font-semibold text-slate-400">
                            {clue.playerName}
                          </span>
                          <span
                            className={`mt-0.5 block truncate text-lg font-black ${
                              clue.isCancelled ? 'line-through opacity-75' : ''
                            }`}
                          >
                            {clue.text}
                          </span>
                          {clue.cancelReason && (
                            <span className="mt-1 inline-block rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                              {CANCEL_REASON_LABELS[clue.cancelReason]}
                            </span>
                          )}
                        </div>

                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            clue.isCancelled
                              ? 'bg-rose-500/25 text-rose-300'
                              : 'bg-emerald-500/25 text-emerald-300'
                          }`}
                        >
                          {clue.isCancelled ? (
                            <X className="h-5 w-5" />
                          ) : (
                            <Check className="h-5 w-5" />
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-center text-sm text-slate-400">
                    Niemand hat rechtzeitig einen Hinweis abgegeben.
                  </p>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
                  <span className="text-xs text-slate-300">
                    Freigegeben für {gameState.guesserName}:{' '}
                    <strong className="font-mono text-emerald-300">
                      {validCluesCount}
                    </strong>{' '}
                    · Gestrichen:{' '}
                    <strong className="font-mono text-rose-300">
                      {gameState.cancelledCluesCount}
                    </strong>
                  </span>

                  <button
                    type="button"
                    onClick={handleReleaseClues}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-500"
                  >
                    <span>Hinweise freigeben</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-8 text-center">
              <Users className="mx-auto h-10 w-10 text-amber-400" />
              <h2 className="text-xl font-black text-white">
                Doppelte Hinweise werden gerade aussortiert…
              </h2>
              <p className="mx-auto max-w-md text-sm text-slate-400">
                Die Hinweisgeber prüfen im Geheimen auf Duplikate. Gleich siehst
                du alle übrig gebliebenen Hinweise!
              </p>
              {isHost && (
                <button
                  type="button"
                  onClick={handleReleaseClues}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200 transition hover:bg-slate-700"
                >
                  <span>Host-Override: Hinweise jetzt freigeben</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 3: GUESS (Rater sieht gültige Hinweise)     */}
      {/* ================================================= */}
      {gameState.phase === 'GUESS' && (
        <div className="space-y-5">
          {/* Sichtbare gültige Hinweise */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-lime-300">
                Freigegebene Hinweise ({validCluesCount})
              </h3>
              {gameState.cancelledCluesCount > 0 && (
                <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-xs font-bold text-rose-300">
                  {gameState.cancelledCluesCount} Hinweis
                  {gameState.cancelledCluesCount === 1 ? '' : 'e'} wegen Duplikat
                  gestrichen
                </span>
              )}
            </div>

            {validCluesCount > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                {gameState.clues
                  .filter((c) => !c.isCancelled)
                  .map((clue) => (
                    <div
                      key={clue.playerId}
                      className="rounded-2xl border border-lime-500/40 bg-lime-500/10 p-4 text-center shadow"
                    >
                      <p className="text-[11px] font-semibold text-slate-400">
                        {clue.playerName}
                      </p>
                      <p className="mt-1 text-xl font-black text-white">
                        {clue.text}
                      </p>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-center text-sm text-rose-200">
                Alle Hinweise wurden gestrichen! Du kannst blind raten oder
                passen.
              </div>
            )}
          </div>

          {/* Eingabefeld nur für den Rater */}
          {isGuesser ? (
            <form
              onSubmit={handleSubmitGuess}
              className="space-y-4 rounded-2xl border border-amber-500/40 bg-slate-900/90 p-6"
            >
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-amber-300">
                  Wie lautet das gesuchte Wort?
                </label>
                <input
                  type="text"
                  maxLength={60}
                  autoFocus
                  placeholder="Deinen Tipp eintippen…"
                  value={guessInput}
                  onChange={(e) => setGuessInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-base font-bold text-white placeholder-slate-500 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/25"
                />
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <button
                  type="submit"
                  disabled={!guessInput.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40 sm:col-span-2"
                >
                  <Send className="h-4 w-4" />
                  <span>Antwort einloggen</span>
                </button>
                <button
                  type="button"
                  onClick={handlePassGuess}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3.5 text-sm font-bold text-slate-200 transition hover:border-rose-500/50 hover:text-rose-300"
                >
                  <SkipForward className="h-4 w-4" />
                  <span>Passen</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center">
              <p className="text-base font-bold text-white">
                <span className="text-amber-300">{gameState.guesserName}</span>{' '}
                grübelt gerade über die Hinweise…
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Psst im Discord-Call – nichts mehr verraten!
              </p>
            </div>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 4: REVEAL (Auflösung + Typo-Override)       */}
      {/* ================================================= */}
      {gameState.phase === 'REVEAL' && (
        <div className="space-y-5">
          {gameState.wasCorrect ? (
            <div className="rounded-2xl border border-emerald-500/50 bg-emerald-500/15 p-6 text-center">
              <CheckCircle2 className="mx-auto mb-1.5 h-8 w-8 text-emerald-400" />
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                {gameState.overriddenByHost
                  ? 'Vom Host als richtig gewertet!'
                  : 'Volltreffer!'}
              </p>
              <h2 className="mt-1 text-2xl font-black text-white">
                {gameState.guesserName} hat es erraten! (+1 Team-Punkt)
              </h2>
              <p className="mt-1 text-sm text-emerald-200/80">
                +500 Pkt. für {gameState.guesserName} · +250 Pkt. für jeden
                gültigen Hinweis.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-rose-500/50 bg-rose-500/15 p-6 text-center">
              <XCircle className="mx-auto mb-1.5 h-8 w-8 text-rose-400" />
              <p className="text-xs font-bold uppercase tracking-wider text-rose-300">
                {gameState.didPass ? 'Gepasst!' : 'Leider daneben!'}
              </p>
              <h2 className="mt-1 text-2xl font-black text-white">
                Diesmal 0 Punkte
              </h2>

              {isHost && !gameState.didPass && (
                <button
                  type="button"
                  onClick={handleOverrideCorrect}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-400/60 bg-emerald-500/20 px-4 py-2 text-xs font-extrabold text-emerald-200 transition hover:bg-emerald-500/35"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Doch als richtig werten (z. B. Tippfehler)</span>
                </button>
              )}
            </div>
          )}

          {/* Zielwort vs. Tipp */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-lime-500/40 bg-slate-900/90 p-5 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-lime-300">
                Gesuchtes Zielwort
              </p>
              <p className="mt-1 text-2xl font-black text-white">
                {gameState.secretWord}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Tipp von {gameState.guesserName}
              </p>
              <p
                className={`mt-1 text-2xl font-black ${
                  gameState.wasCorrect
                    ? 'text-emerald-300'
                    : gameState.didPass
                    ? 'text-slate-500'
                    : 'text-rose-300'
                }`}
              >
                {gameState.didPass
                  ? '— Gepasst —'
                  : gameState.guesserInput ?? '—'}
              </p>
            </div>
          </div>

          {/* Alle Hinweise inkl. gestrichener */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Alle abgegebenen Hinweise
            </h3>
            {gameState.clues.length > 0 ? (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {gameState.clues.map((clue) => (
                  <div
                    key={clue.playerId}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm ${
                      clue.isCancelled
                        ? 'border-rose-500/30 bg-rose-950/20 text-slate-400'
                        : 'border-emerald-500/30 bg-emerald-950/20 text-white'
                    }`}
                  >
                    <div>
                      <span className="text-xs text-slate-400">
                        {clue.playerName}:{' '}
                      </span>
                      <strong
                        className={clue.isCancelled ? 'line-through' : ''}
                      >
                        {clue.text}
                      </strong>
                    </div>
                    {clue.isCancelled ? (
                      <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                        Gestrichen
                      </span>
                    ) : (
                      <span className="font-mono text-xs font-bold text-emerald-300">
                        {gameState.wasCorrect ? '+250' : 'Gültig'}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Keine Hinweise abgegeben.</p>
            )}
          </div>

          {/* Zwischenstand */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Zwischenstand (Einzelpunkte)
              </h3>
              <span className="rounded-md bg-lime-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-lime-300">
                Team-Score: {gameState.teamScore}/{gameState.round}
              </span>
            </div>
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
                    <span className="font-bold text-lime-300">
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
              onClick={handleNextCard}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
            >
              <span>
                {gameState.round < gameState.totalRounds
                  ? 'Nächste Karte'
                  : 'Endergebnis anzeigen'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <p className="text-center text-sm text-slate-400">
              Warte darauf, dass der Host weiterklickt…
            </p>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 5: RESULT (Team-Score + Einzelrangliste)    */}
      {/* ================================================= */}
      {gameState.phase === 'RESULT' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-lime-500/40 bg-gradient-to-b from-lime-500/20 via-slate-900 to-slate-950 p-6 text-center shadow-2xl">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-500/20 text-lime-300">
              <Trophy className="h-8 w-8" />
            </div>
            <p className="text-xs font-bold uppercase tracking-widest text-lime-300">
              Gemeinsamer Team-Score
            </p>
            <h2 className="mt-1 font-mono text-4xl font-black text-white sm:text-5xl">
              {gameState.teamScore} / {gameState.totalRounds}
            </h2>
            <p className="mt-1.5 text-sm font-semibold text-lime-200">
              {getTeamRating(gameState.teamScore, gameState.totalRounds)}
            </p>

            {/* Siegerpodest Top 3 Einzelpunkte */}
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
              Einzelrangliste (alle Punkte zur Lobby addiert)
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
                      {entry.guessedCorrectCount}× erraten ·{' '}
                      {entry.validCluesCount} gültige Hinweise
                    </span>
                    <span className="font-mono text-base font-extrabold text-lime-300">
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
