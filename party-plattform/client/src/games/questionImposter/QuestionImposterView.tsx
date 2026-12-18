import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  HelpCircle,
  Home,
  Send,
  ShieldAlert,
  Sparkles,
  Vote,
} from 'lucide-react';
import {
  ActionResult,
  ClientRoomState,
  QuestionImposterClientState,
} from '../../../../shared/types';

interface QuestionImposterViewProps {
  roomState: ClientRoomState;
  gameState: QuestionImposterClientState;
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

export function QuestionImposterView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: QuestionImposterViewProps) {
  const [answerInput, setAnswerInput] = useState('');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const isHost = roomState.hostId === roomState.myPlayerId;

  useEffect(() => {
    setAnswerInput('');
    setFeedbackError(null);
  }, [gameState.round, gameState.phase]);

  useEffect(() => {
    if (!gameState.endsAt) {
      setSecondsLeft(0);
      return;
    }

    const update = () => {
      setSecondsLeft(
        Math.max(0, Math.ceil((gameState.endsAt! - Date.now()) / 1000))
      );
    };

    update();
    const interval = setInterval(update, 250);
    return () => clearInterval(interval);
  }, [gameState.endsAt]);

  const handleSubmitAnswer = (e: FormEvent) => {
    e.preventDefault();
    if (!answerInput.trim()) return;
    setFeedbackError(null);

    onGameAction('submit_answer', { answer: answerInput.trim() }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Antwort konnte nicht gesendet werden.');
      }
    });
  };

  const handleVote = (targetPlayerId: string) => {
    setFeedbackError(null);
    onGameAction('submit_vote', { targetPlayerId }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Abstimmung fehlgeschlagen.');
      }
    });
  };

  const handleNextRound = () => {
    setFeedbackError(null);
    onGameAction('next_round', {}, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Rundenwechsel fehlgeschlagen.');
      }
    });
  };

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-violet-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-violet-300">
            Fragen-Imposter
          </span>
          <span className="text-sm font-semibold text-slate-300">
            Runde {gameState.round}
          </span>
          <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-xs text-slate-400">
            {gameState.category} · {THEME_LABELS[gameState.settings.theme]}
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
      {/* PHASE 1: GEHEIM ANTWORTEN                         */}
      {/* ================================================= */}
      {gameState.phase === 'ANSWER' && (
        <div className="space-y-5">
          {/* Neutrale Fragen-Karte (niemand weiß, ob er der Imposter ist!) */}
          <div className="rounded-2xl border border-violet-500/40 bg-gradient-to-b from-violet-500/15 via-slate-900 to-slate-900 p-6 text-center shadow-xl">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-violet-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-violet-300">
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Deine Frage</span>
            </div>
            <h2 className="mt-1 text-xl font-black leading-snug text-white sm:text-2xl">
              {gameState.myQuestion}
            </h2>
            <p className="mt-2 text-xs text-slate-400">
              Antworte ehrlich und knapp – niemand weiß, ob er gerade eine andere
              Frage sieht.
            </p>
          </div>

          <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
            {!gameState.hasAnswered ? (
              <form onSubmit={handleSubmitAnswer} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Deine geheime Antwort
                  </label>
                  <input
                    type="text"
                    maxLength={90}
                    autoFocus
                    placeholder="Kurz und knackig antworten…"
                    value={answerInput}
                    onChange={(e) => setAnswerInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-base text-white placeholder-slate-500 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!answerInput.trim()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                  <span>Antwort geheim absenden</span>
                </button>
              </form>
            ) : (
              <div className="flex flex-col items-center gap-2 py-4 text-center">
                <CheckCircle2 className="h-10 w-10 text-emerald-400" />
                <h3 className="text-lg font-bold text-white">
                  Antwort eingeloggt!
                </h3>
                {gameState.myAnswer && (
                  <p className="rounded-lg border border-slate-800 bg-slate-950 px-3.5 py-1.5 text-sm font-semibold text-indigo-300">
                    „{gameState.myAnswer}“
                  </p>
                )}
                <p className="text-xs text-slate-400">
                  Warte auf die anderen Spieler…
                </p>
              </div>
            )}

            {/* Abgabestatus */}
            <div className="border-t border-slate-800 pt-4">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Abgabestatus
              </p>
              <div className="flex flex-wrap gap-2">
                {roomState.players.map((p) => {
                  const done = gameState.answeredPlayerIds.includes(p.id);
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
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 2: ECHTE FRAGE + ANTWORTEN + ABSTIMMUNG     */}
      {/* ================================================= */}
      {gameState.phase === 'REVEAL_AND_VOTE' && (
        <div className="space-y-5">
          {/* Aufgedeckte echte Frage */}
          <div className="rounded-2xl border border-indigo-500/50 bg-gradient-to-b from-indigo-500/20 via-slate-900 to-slate-900 p-6 text-center shadow-xl">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-300">
              Die echte Frage lautete
            </p>
            <h2 className="mt-1.5 text-xl font-black text-white sm:text-2xl">
              {gameState.normalQuestion}
            </h2>
            {gameState.myQuestion !== gameState.normalQuestion && (
              <p className="mt-3 inline-block rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
                Psst – du hattest eine andere Frage! Verkaufe deine Antwort im Call so gut du kannst.
              </p>
            )}
          </div>

          {/* Alle Antworten nebeneinander + direkt anklickbar zum Voten */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
              <Vote className="h-4 w-4 text-indigo-400" />
              <span>
                {gameState.hasVoted
                  ? 'Deine geheime Stimme ist abgegeben. Warte auf die anderen…'
                  : 'Diskutiert im Call und klickt an, wer der Imposter ist!'}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {gameState.answers.map((entry) => {
                const isMe = entry.playerId === roomState.myPlayerId;
                const isSelected = gameState.myVoteTargetId === entry.playerId;

                return (
                  <button
                    key={entry.playerId}
                    disabled={isMe || gameState.hasVoted}
                    onClick={() => handleVote(entry.playerId)}
                    className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                      isSelected
                        ? 'border-rose-400 bg-rose-500/20 text-white ring-2 ring-rose-500/40'
                        : isMe
                        ? 'cursor-not-allowed border-slate-800 bg-slate-900/50 text-slate-400'
                        : gameState.hasVoted
                        ? 'cursor-default border-slate-800 bg-slate-900/70 text-slate-300'
                        : 'border-slate-700 bg-slate-900 text-white hover:border-rose-400 hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                          {entry.playerName}
                          {isMe ? ' (Du)' : ''}
                        </span>
                      </div>
                      <p className="mt-2 text-lg font-extrabold leading-snug text-white">
                        „{entry.answer}“
                      </p>
                    </div>

                    <div className="mt-4 border-t border-slate-800/80 pt-2.5 text-xs">
                      {isSelected ? (
                        <span className="font-bold text-rose-300">
                          Dein Verdacht ✓
                        </span>
                      ) : isMe ? (
                        <span className="text-slate-500">
                          Eigene Antwort (nicht wählbar)
                        </span>
                      ) : gameState.hasVoted ? (
                        <span className="text-slate-500">Stimme abgegeben</span>
                      ) : (
                        <span className="font-semibold text-slate-400">
                          Als Imposter wählen
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Abstimmungsstatus */}
            <div className="flex flex-wrap gap-2 pt-1">
              {roomState.players.map((p) => {
                const voted = gameState.votedPlayerIds.includes(p.id);
                return (
                  <span
                    key={p.id}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${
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
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 3: AUFLÖSUNG                                */}
      {/* ================================================= */}
      {gameState.phase === 'RESULT' && (
        <div className="space-y-5">
          {/* Ergebnis-Banner */}
          {gameState.outcome === 'IMPOSTER_CAUGHT' ? (
            <div className="rounded-2xl border border-emerald-500/50 bg-emerald-500/15 p-5 text-center">
              <Sparkles className="mx-auto mb-1.5 h-7 w-7 text-emerald-400" />
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Imposter enttarnt!
              </p>
              <h2 className="mt-1 text-2xl font-black text-white">
                {gameState.imposterName} war der Imposter!
              </h2>
              <p className="mt-1 text-sm text-emerald-200/80">
                Alle Spieler mit richtigem Tipp erhalten +1000 Punkte.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-500/50 bg-amber-500/15 p-5 text-center">
              <ShieldAlert className="mx-auto mb-1.5 h-7 w-7 text-amber-400" />
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                {gameState.wasTie ? 'Gleichstand!' : 'Falscher Verdacht!'}
              </p>
              <h2 className="mt-1 text-2xl font-black text-white">
                {gameState.imposterName} ist entkommen! (+1000 Pkt.)
              </h2>
              <p className="mt-1 text-sm text-amber-200/80">
                Trotzdem erhalten alle, die richtig lagen, +1000 Punkte.
              </p>
            </div>
          )}

          {/* Gegenüberstellung beider Fragen */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-indigo-500/40 bg-slate-900/90 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                Echte Frage (Gruppe)
              </p>
              <p className="mt-2 text-base font-bold text-white">
                {gameState.normalQuestion}
              </p>
            </div>

            <div className="rounded-2xl border border-amber-500/50 bg-amber-500/10 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Imposter-Frage ({gameState.imposterName})
              </p>
              <p className="mt-2 text-base font-bold text-white">
                {gameState.imposterQuestion}
              </p>
              <p className="mt-3 text-xs text-amber-200/90">
                Antwort von {gameState.imposterName}:{' '}
                <strong className="text-white">
                  „
                  {gameState.answers.find(
                    (a) => a.playerId === gameState.imposterId
                  )?.answer ?? '–'}
                  “
                </strong>
              </p>
            </div>
          </div>

          {/* Stimmenverteilung */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Stimmenverteilung
            </h3>
            <div className="space-y-2">
              {gameState.voteBreakdown.map((row) => {
                const isImp = row.targetPlayerId === gameState.imposterId;
                const answer = gameState.answers.find(
                  (a) => a.playerId === row.targetPlayerId
                )?.answer;

                return (
                  <div
                    key={row.targetPlayerId}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
                      isImp
                        ? 'border-amber-500/50 bg-amber-500/10'
                        : 'border-slate-800 bg-slate-950/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">
                        {row.targetName}
                      </span>
                      {isImp && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
                          Imposter
                        </span>
                      )}
                      {answer && (
                        <span className="text-xs text-slate-400">
                          „{answer}“
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-300">
                      {row.voterNames.length > 0
                        ? `${row.voterNames.length} Stimme(n): ${row.voterNames.join(', ')}`
                        : '0 Stimmen'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Punktestand */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Punktestand (Fragen-Imposter)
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
                onClick={handleNextRound}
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
              Warte auf den Host für die nächste Runde oder Rückkehr zur Lobby…
            </p>
          )}
        </div>
      )}
    </main>
  );
}