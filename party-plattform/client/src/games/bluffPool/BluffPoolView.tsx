import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Send,
  Sparkles,
  Trophy,
  Vote,
} from 'lucide-react';
import {
  ActionResult,
  BluffPoolClientState,
  ClientRoomState,
} from '../../../../shared/types';

interface BluffPoolViewProps {
  roomState: ClientRoomState;
  gameState: BluffPoolClientState;
  onGameAction: (
    type: string,
    data?: unknown,
    callback?: (res: ActionResult) => void
  ) => void;
  onEndGame: () => void;
}

export function BluffPoolView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: BluffPoolViewProps) {
  const [lieInput, setLieInput] = useState('');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const isHost = roomState.hostId === roomState.myPlayerId;

  // Eingabefeld und Fehlermeldung bei Runden-/Phasenwechsel zurücksetzen
  useEffect(() => {
    setLieInput('');
    setFeedbackError(null);
  }, [gameState.round, gameState.phase]);

  // Live-Countdown basierend auf dem Server-Timestamp
  useEffect(() => {
    if (!gameState.endsAt) {
      setSecondsLeft(0);
      return;
    }

    const updateTimer = () => {
      const diff = Math.max(0, Math.ceil((gameState.endsAt! - Date.now()) / 1000));
      setSecondsLeft(diff);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 250);
    return () => clearInterval(interval);
  }, [gameState.endsAt]);

  const handleSubmitLie = (e: FormEvent) => {
    e.preventDefault();
    if (!lieInput.trim()) return;
    setFeedbackError(null);

    onGameAction('submit_lie', { text: lieInput.trim() }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Antwort konnte nicht gesendet werden.');
      }
    });
  };

  const handleVote = (optionId: string) => {
    setFeedbackError(null);
    onGameAction('submit_vote', { optionId }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Abstimmung fehlgeschlagen.');
      }
    });
  };

  const handleNextRound = () => {
    onGameAction('next_round', {}, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Rundenwechsel fehlgeschlagen.');
      }
    });
  };

  // Hebt die Lücke "_____" optisch im Fragetext hervor
  const renderPrompt = (prompt: string) => {
    const parts = prompt.split('_____');
    if (parts.length === 1) return prompt;
    return (
      <>
        {parts[0]}
        <span className="mx-1 inline-block rounded-md border-b-2 border-indigo-400 bg-indigo-500/20 px-3 py-0.5 font-mono text-indigo-300">
          ?????
        </span>
        {parts.slice(1).join('_____')}
      </>
    );
  };

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      {/* Kopfzeile mit Rundenanzeige und Timer */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="rounded-lg bg-indigo-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-300">
            Bluff-Pool
          </span>
          <span className="text-sm font-semibold text-slate-300">
            Runde {gameState.round} von {gameState.totalRounds}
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

      {/* Fragen-Karte (in allen Phasen außer FINISHED) */}
      {gameState.phase !== 'FINISHED' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-xl">
          <p className="text-center text-xl font-bold leading-relaxed text-white sm:text-2xl">
            {renderPrompt(gameState.prompt)}
          </p>
        </div>
      )}

      {feedbackError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-sm font-medium text-amber-200">
          {feedbackError}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 1: LÜGE EINGEBEN                            */}
      {/* ================================================= */}
      {gameState.phase === 'SUBMIT' && (
        <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
          {!gameState.hasSubmitted ? (
            <form onSubmit={handleSubmitLie} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Deine glaubwürdige Fake-Antwort
                </label>
                <input
                  type="text"
                  maxLength={80}
                  autoFocus
                  placeholder="Was könnte echt klingen?"
                  value={lieInput}
                  onChange={(e) => setLieInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-base text-white placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25"
                />
              </div>

              <button
                type="submit"
                disabled={!lieInput.trim()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
                <span>Lüge geheim abgeben</span>
              </button>
            </form>
          ) : (
            <div className="flex flex-col items-center gap-2 py-4 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-400" />
              <h3 className="text-lg font-bold text-white">Antwort eingeloggt!</h3>
              <p className="text-sm text-slate-400">
                Warte auf die anderen Spieler…
              </p>
            </div>
          )}

          {/* Live-Status: Wer hat schon abgegeben? */}
          <div className="border-t border-slate-800 pt-4">
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Abgabestatus
            </p>
            <div className="flex flex-wrap gap-2">
              {roomState.players.map((p) => {
                const done = gameState.submittedPlayerIds.includes(p.id);
                return (
                  <span
                    key={p.id}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                      done
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-700 bg-slate-950 text-slate-400'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        done ? 'bg-emerald-400' : 'animate-pulse bg-slate-500'
                      }`}
                    />
                    {p.name}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 2: ABSTIMMEN                                */}
      {/* ================================================= */}
      {gameState.phase === 'VOTE' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-300">
            <Vote className="h-4 w-4 text-indigo-400" />
            <span>
              {gameState.hasVoted
                ? 'Stimme abgegeben! Warte auf die anderen…'
                : 'Welche Antwort ist die ECHTE Wahrheit?'}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {gameState.voteOptions.map((option) => {
              const isSelected = gameState.myVoteOptionId === option.id;
              const disabled = option.isOwn || gameState.hasVoted;

              return (
                <button
                  key={option.id}
                  disabled={disabled}
                  onClick={() => handleVote(option.id)}
                  className={`flex min-h-[76px] flex-col items-start justify-center rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? 'border-indigo-400 bg-indigo-500/20 text-white ring-2 ring-indigo-500/40'
                      : option.isOwn
                      ? 'cursor-not-allowed border-slate-800 bg-slate-900/40 text-slate-500'
                      : gameState.hasVoted
                      ? 'cursor-default border-slate-800 bg-slate-900/60 text-slate-400'
                      : 'border-slate-700 bg-slate-900 text-white hover:border-indigo-400 hover:bg-slate-800'
                  }`}
                >
                  <span className="text-base font-bold">{option.text}</span>
                  {option.isOwn && (
                    <span className="mt-1 text-xs font-medium text-slate-500">
                      Deine eigene Lüge (nicht wählbar)
                    </span>
                  )}
                  {isSelected && (
                    <span className="mt-1 text-xs font-semibold text-indigo-300">
                      Deine Wahl
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {roomState.players.map((p) => {
              const voted = gameState.votedPlayerIds.includes(p.id);
              return (
                <span
                  key={p.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                    voted
                      ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300'
                      : 'border-slate-800 bg-slate-950 text-slate-500'
                  }`}
                >
                  {p.name} {voted ? '✓' : '…'}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 3: AUFLÖSUNG                                */}
      {/* ================================================= */}
      {gameState.phase === 'REVEAL' && (
        <div className="space-y-5">
          <div className="space-y-3">
            {gameState.revealOptions.map((opt) => (
              <div
                key={opt.id}
                className={`rounded-2xl border p-4 ${
                  opt.isCorrect
                    ? 'border-emerald-500/60 bg-emerald-500/15'
                    : 'border-slate-800 bg-slate-900/90'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-lg font-extrabold text-white">
                    {opt.text}
                  </span>

                  {opt.isCorrect ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-3 py-0.5 text-xs font-bold text-emerald-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      Echte Antwort (+1000)
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-800 px-3 py-0.5 text-xs font-semibold text-slate-300">
                      Lüge von {opt.authorNames.join(' & ')}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  {opt.voterNames.length > 0 ? (
                    <>
                      <span className="text-slate-400">
                        {opt.isCorrect ? 'Erraten von:' : 'Reingefallen:'}
                      </span>
                      {opt.voterNames.map((voter) => (
                        <span
                          key={voter}
                          className={`rounded-md px-2 py-0.5 font-semibold ${
                            opt.isCorrect
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : 'bg-rose-500/20 text-rose-200'
                          }`}
                        >
                          {voter}
                        </span>
                      ))}
                      {!opt.isCorrect && (
                        <span className="font-bold text-amber-300">
                          (+{opt.voterNames.length * 500} für {opt.authorNames.join(' & ')})
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-500">Niemand hat hierfür gestimmt.</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Runden-Punkteübersicht */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Zwischenstand (Bluff-Pool)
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
                    <span className="font-bold text-slate-200">{entry.matchScore} Pkt.</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {isHost ? (
            <button
              onClick={handleNextRound}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
            >
              <span>
                {gameState.round < gameState.totalRounds
                  ? 'Nächste Runde starten'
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
      {/* PHASE 4: SPIELENDE                                */}
      {/* ================================================= */}
      {gameState.phase === 'FINISHED' && (
        <div className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
            <Trophy className="h-8 w-8" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-white">Bluff-Pool beendet!</h2>
            <p className="mt-1 text-sm text-slate-400">
              Alle Punkte wurden automatisch zur Gesamtrangliste addiert.
            </p>
          </div>

          <div className="space-y-2 text-left">
            {gameState.roundSummary.map((entry, idx) => (
              <div
                key={entry.playerId}
                className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                  idx === 0
                    ? 'border-amber-500/50 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-950/70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-slate-400">
                    #{idx + 1}
                  </span>
                  <span className="font-bold text-white">{entry.name}</span>
                </div>
                <span className="font-mono text-base font-extrabold text-indigo-300">
                  {entry.matchScore} Pkt.
                </span>
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              onClick={onEndGame}
              className="w-full rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
            >
              Zurück zur Lobby
            </button>
          ) : (
            <p className="text-sm text-slate-400">
              Der Host bringt euch gleich zurück in die Lobby…
            </p>
          )}
        </div>
      )}
    </main>
  );
}