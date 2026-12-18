import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Home,
  MessageSquare,
  Send,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Target,
  Vote,
} from 'lucide-react';
import {
  ActionResult,
  ChameleonClientState,
  ClientRoomState,
} from '../../../../shared/types';

interface ChameleonViewProps {
  roomState: ClientRoomState;
  gameState: ChameleonClientState;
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

export function ChameleonView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: ChameleonViewProps) {
  const [cardFlipped, setCardFlipped] = useState(false);
  const [hideSecret, setHideSecret] = useState(false);
  const [optionalClue, setOptionalClue] = useState('');
  const [guessInput, setGuessInput] = useState('');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const isHost = roomState.hostId === roomState.myPlayerId;
  const isMyTurn =
    gameState.phase === 'CLUES' &&
    gameState.currentTurnPlayerId === roomState.myPlayerId;
  const canAdvanceTurn = isMyTurn || isHost;

  const activeTurnPlayer = roomState.players.find(
    (p) => p.id === gameState.currentTurnPlayerId
  );

  // Reveal-Animation bei jeder neuen Runde sauber auslösen
  useEffect(() => {
    setCardFlipped(false);
    setHideSecret(false);
    setOptionalClue('');
    setGuessInput('');
    setFeedbackError(null);

    const t = setTimeout(() => setCardFlipped(true), 120);
    return () => clearTimeout(t);
  }, [gameState.round]);

  // Eingabefelder & Fehler bei Phasen-/Zugwechsel zurücksetzen
  useEffect(() => {
    setOptionalClue('');
    setGuessInput('');
    setFeedbackError(null);
  }, [gameState.phase, gameState.currentTurnPlayerId]);

  // Live-Countdown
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

  const handleAcknowledge = () => {
    setFeedbackError(null);
    onGameAction('acknowledge_reveal', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Aktion fehlgeschlagen.');
    });
  };

  const handleNextTurn = (e?: FormEvent) => {
    e?.preventDefault();
    setFeedbackError(null);
    onGameAction(
      'next_turn',
      { clue: isMyTurn ? optionalClue.trim() : '' },
      (res) => {
        if (!res.ok) {
          setFeedbackError(res.error ?? 'Konnte nicht zum nächsten Zug wechseln.');
        }
      }
    );
  };

  const handleVote = (targetPlayerId: string) => {
    setFeedbackError(null);
    onGameAction('submit_vote', { targetPlayerId }, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Abstimmung fehlgeschlagen.');
    });
  };

  const handleSubmitGuess = (e: FormEvent) => {
    e.preventDefault();
    if (!guessInput.trim()) return;
    setFeedbackError(null);

    onGameAction('submit_guess', { guess: guessInput.trim() }, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Tipp konnte nicht gesendet werden.');
    });
  };

  const handleNextRound = () => {
    setFeedbackError(null);
    onGameAction('next_round', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Rundenwechsel fehlgeschlagen.');
    });
  };

  const renderOutcomeBanner = () => {
    if (gameState.outcome === 'CHAMELEON_ESCAPED') {
      return (
        <div className="rounded-2xl border border-amber-500/50 bg-amber-500/15 p-5 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
            {gameState.wasTie ? 'Gleichstand bei der Abstimmung!' : 'Falsche Fährte!'}
          </p>
          <h3 className="mt-1 text-2xl font-black text-white">
            {gameState.chameleonName} entkommt! (+1000 Pkt.)
          </h3>
          <p className="mt-1 text-sm text-amber-200/80">
            Die Gruppe konnte das Chamäleon nicht eindeutig enttarnen.
          </p>
        </div>
      );
    }

    if (gameState.outcome === 'CHAMELEON_GUESSED_WORD') {
      return (
        <div className="rounded-2xl border border-amber-500/50 bg-amber-500/15 p-5 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Enttarnt – aber Runde gestohlen!
          </p>
          <h3 className="mt-1 text-2xl font-black text-white">
            {gameState.chameleonName} errät das Wort! (+1000 Pkt.)
          </h3>
          <p className="mt-1 text-sm text-amber-200/80">
            Letzte-Chance-Tipp: „{gameState.chameleonGuess}“ – Treffer!
          </p>
        </div>
      );
    }

    return (
      <div className="rounded-2xl border border-emerald-500/50 bg-emerald-500/15 p-5 text-center">
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
          Chamäleon überführt!
        </p>
        <h3 className="mt-1 text-2xl font-black text-white">
          Alle anderen erhalten +1000 Punkte!
        </h3>
        <p className="mt-1 text-sm text-emerald-200/80">
          {gameState.chameleonGuess
            ? `${gameState.chameleonName} tippte auf „${gameState.chameleonGuess}“ – daneben.`
            : `${gameState.chameleonName} wurde erfolgreich enttarnt.`}
        </p>
      </div>
    );
  };

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-emerald-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
            Das Chamäleon
          </span>
          <span className="text-sm font-semibold text-slate-300">
            Runde {gameState.round}
          </span>
          <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-xs text-slate-400">
            Theme: {THEME_LABELS[gameState.settings.theme]}
          </span>
        </div>

        {gameState.endsAt && (
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 font-mono text-sm font-bold ${
              secondsLeft <= 8
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                : 'border-slate-700 bg-slate-900 text-slate-200'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{secondsLeft}s</span>
          </div>
        )}
      </div>

      {/* ================================================= */}
      {/* PHASE 1: REVEAL (Große Rollenkarte mit Effekt)    */}
      {/* ================================================= */}
      {gameState.phase === 'REVEAL' && (
        <div className="space-y-5">
          <div
            className={`transform rounded-3xl border p-8 text-center shadow-2xl transition-all duration-500 ${
              cardFlipped ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
            } ${
              gameState.isChameleon
                ? 'border-amber-500/60 bg-gradient-to-b from-amber-500/20 via-slate-900 to-slate-950'
                : 'border-indigo-500/50 bg-gradient-to-b from-indigo-500/20 via-slate-900 to-slate-950'
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Kategorie
            </p>
            <p className="mt-1 text-2xl font-black text-white">
              {gameState.category}
            </p>

            <div className="my-6 border-t border-slate-800" />

            {gameState.isChameleon ? (
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  <EyeOff className="h-4 w-4" />
                  Geheime Rolle
                </span>
                <h2 className="text-3xl font-black text-amber-300 sm:text-4xl">
                  Du bist das Chamäleon!
                </h2>
                <p className="mx-auto max-w-md text-sm text-slate-300">
                  Du kennst das geheime Wort nicht. Hör genau auf die Hinweise im
                  Call und blende dich unauffällig ein.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-indigo-300">
                  <Eye className="h-4 w-4" />
                  Dein geheimes Wort
                </span>
                <h2 className="text-3xl font-black text-white sm:text-4xl">
                  {gameState.secretWord}
                </h2>
                <p className="mx-auto max-w-md text-sm text-slate-300">
                  Gib gleich einen Hinweis, der beweist, dass du das Wort kennst –
                  ohne es dem Chamäleon zu leicht zu machen.
                </p>
              </div>
            )}
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 text-center">
            {!gameState.hasAcknowledged ? (
              <button
                onClick={handleAcknowledge}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
              >
                <CheckCircle2 className="h-5 w-5" />
                <span>Verstanden – ich bin bereit</span>
              </button>
            ) : (
              <p className="text-sm font-semibold text-emerald-300">
                Bereit! Warte auf die anderen Spieler…
              </p>
            )}

            <div className="flex flex-wrap justify-center gap-2">
              {roomState.players.map((p) => {
                const ready = gameState.readyPlayerIds.includes(p.id);
                return (
                  <span
                    key={p.id}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                      ready
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-800 bg-slate-950 text-slate-500'
                    }`}
                  >
                    {p.name} {ready ? '✓' : '…'}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Kompakte Rollen-Leiste während CLUES / VOTING / LAST_CHANCE */}
      {gameState.phase !== 'REVEAL' && gameState.phase !== 'RESULT' && (
        <div
          className={`rounded-2xl border p-4 ${
            gameState.isChameleon
              ? 'border-amber-500/40 bg-amber-500/10'
              : 'border-indigo-500/40 bg-indigo-500/10'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Kategorie: <span className="text-white">{gameState.category}</span>
              </p>
              {hideSecret ? (
                <p className="mt-0.5 text-sm font-semibold text-slate-400">
                  Rolle ausgeblendet
                </p>
              ) : gameState.isChameleon ? (
                <p className="mt-0.5 text-lg font-black text-amber-300">
                  Du bist das Chamäleon (Wort unbekannt)
                </p>
              ) : (
                <p className="mt-0.5 text-lg font-black text-white">
                  Geheimes Wort:{' '}
                  <span className="text-indigo-300">{gameState.secretWord}</span>
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setHideSecret((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:text-white"
            >
              {hideSecret ? (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>Anzeigen</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>Verbergen</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {feedbackError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-sm font-medium text-amber-200">
          {feedbackError}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 2: CLUES (Discord-Call + optional Tippen)   */}
      {/* ================================================= */}
      {gameState.phase === 'CLUES' && (
        <div className="space-y-5">
          {/* Aktiver Zug */}
          <div className="rounded-2xl border border-indigo-500/40 bg-slate-900/90 p-5 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-400">
                  Jetzt an der Reihe
                </p>
                <h2 className="mt-0.5 text-2xl font-black text-white">
                  {activeTurnPlayer?.name ?? 'Spieler'}
                  {isMyTurn && (
                    <span className="ml-2 text-base font-bold text-indigo-300">
                      (Du!)
                    </span>
                  )}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Sag deinen Hinweis im Discord-Call (oder tippe ihn optional unten ein).
                </p>
              </div>
            </div>

            {canAdvanceTurn && (
              <form onSubmit={handleNextTurn} className="mt-4 flex flex-col gap-2 sm:flex-row">
                {isMyTurn && (
                  <input
                    type="text"
                    maxLength={40}
                    placeholder="Optional: Hinweis eintippen…"
                    value={optionalClue}
                    onChange={(e) => setOptionalClue(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500"
                  />
                )}
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-500 sm:ml-auto"
                >
                  <SkipForward className="h-4 w-4" />
                  <span>
                    {gameState.clues.length + 1 >= gameState.turnOrder.length
                      ? 'Weiter zur Abstimmung'
                      : 'Nächster Zug'}
                  </span>
                </button>
              </form>
            )}
          </div>

          {/* Spielerliste mit Zugreihenfolge & aktivem Highlight */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <MessageSquare className="h-4 w-4 text-indigo-400" />
              <span>Reihenfolge der Hinweise</span>
            </div>

            <div className="space-y-2">
              {gameState.turnOrder.map((pid, idx) => {
                const player = roomState.players.find((p) => p.id === pid);
                const clueEntry = gameState.clues.find((c) => c.playerId === pid);
                const isActive = pid === gameState.currentTurnPlayerId;

                return (
                  <div
                    key={pid}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 transition ${
                      isActive
                        ? 'border-indigo-400 bg-indigo-500/20 ring-1 ring-indigo-400/40'
                        : clueEntry
                        ? 'border-slate-800 bg-slate-950/80'
                        : 'border-slate-800/60 bg-slate-950/40 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs text-slate-500">
                        {idx + 1}.
                      </span>
                      <span className="font-bold text-white">
                        {player?.name ?? 'Unbekannt'}
                      </span>
                      {isActive && (
                        <span className="rounded-full bg-indigo-500 px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">
                          Dran
                        </span>
                      )}
                    </div>

                    {clueEntry ? (
                      <span className="rounded-lg bg-slate-800 px-3 py-1 text-xs font-semibold text-indigo-200">
                        {clueEntry.text ?? 'Im Call gesagt ✓'}
                      </span>
                    ) : isActive ? (
                      <span className="text-xs font-semibold text-indigo-300">
                        gibt Hinweis…
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">wartet</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 3: VOTING                                   */}
      {/* ================================================= */}
      {gameState.phase === 'VOTING' && (
        <div className="space-y-5">
          {gameState.clues.some((c) => c.text) && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                Eingetippte Hinweise
              </p>
              <div className="flex flex-wrap gap-2">
                {gameState.clues.map((c) => (
                  <span
                    key={c.playerId}
                    className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-slate-300"
                  >
                    <span className="text-slate-500">{c.playerName}:</span>{' '}
                    <strong className="text-white">{c.text ?? 'Im Call'}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
              <Vote className="h-4 w-4 text-indigo-400" />
              <span>
                {gameState.hasVoted
                  ? 'Deine geheime Stimme ist abgegeben. Warte auf den Rest…'
                  : 'Wer ist das Chamäleon? Stimme geheim ab!'}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {roomState.players.map((player) => {
                const isMe = player.id === roomState.myPlayerId;
                const isSelected = gameState.myVoteTargetId === player.id;
                const clue = gameState.clues.find((c) => c.playerId === player.id);

                return (
                  <button
                    key={player.id}
                    disabled={isMe || gameState.hasVoted}
                    onClick={() => handleVote(player.id)}
                    className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                      isSelected
                        ? 'border-rose-400 bg-rose-500/20 text-white ring-2 ring-rose-500/40'
                        : isMe
                        ? 'cursor-not-allowed border-slate-800 bg-slate-900/40 text-slate-500'
                        : gameState.hasVoted
                        ? 'cursor-default border-slate-800 bg-slate-900/60 text-slate-400'
                        : 'border-slate-700 bg-slate-900 text-white hover:border-rose-400 hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-base font-bold">{player.name}</span>
                      {clue?.text && (
                        <span className="rounded-md bg-slate-950/80 px-2 py-0.5 text-xs text-slate-300">
                          „{clue.text}“
                        </span>
                      )}
                    </div>
                    {isMe && (
                      <span className="mt-1 text-xs text-slate-500">
                        Du selbst (gesperrt)
                      </span>
                    )}
                    {isSelected && (
                      <span className="mt-1 text-xs font-semibold text-rose-300">
                        Dein Verdacht
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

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
      {/* PHASE 4: LAST CHANCE                              */}
      {/* ================================================= */}
      {gameState.phase === 'LAST_CHANCE' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-rose-500/50 bg-rose-500/15 p-5 text-center">
            <ShieldAlert className="mx-auto mb-2 h-8 w-8 text-rose-400" />
            <h2 className="text-xl font-black text-white">
              {gameState.chameleonName} wurde enttarnt!
            </h2>
            <p className="mt-1 text-sm text-rose-200/80">
              Letzte Chance: Errät das Chamäleon jetzt das geheime Wort aus „
              {gameState.category}“, stiehlt es die Runde (+1000 Pkt.).
            </p>
          </div>

          {gameState.isChameleon ? (
            <form
              onSubmit={handleSubmitGuess}
              className="space-y-4 rounded-2xl border border-amber-500/40 bg-slate-900 p-6"
            >
              <label className="flex items-center gap-2 text-sm font-bold text-amber-300">
                <Target className="h-4 w-4" />
                <span>Dein einziger Rateversuch (Tippfehler werden toleriert):</span>
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  maxLength={60}
                  autoFocus
                  placeholder="Was war das geheime Wort?"
                  value={guessInput}
                  onChange={(e) => setGuessInput(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-base text-white placeholder-slate-500 outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={!guessInput.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                  <span>Antwort einloggen</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center">
              <p className="text-base font-semibold text-white">
                <span className="text-amber-300">{gameState.chameleonName}</span>{' '}
                tippt gerade seinen letzten Rateversuch ein…
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Ruhe im Discord-Call – nichts verraten!
              </p>
            </div>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 5: RESULT                                   */}
      {/* ================================================= */}
      {gameState.phase === 'RESULT' && (
        <div className="space-y-5">
          {renderOutcomeBanner()}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Das Chamäleon war
              </p>
              <p className="mt-1 text-xl font-black text-amber-300">
                {gameState.chameleonName}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Geheimes Wort ({gameState.category})
              </p>
              <p className="mt-1 flex items-center gap-2 text-xl font-black text-emerald-300">
                <Sparkles className="h-5 w-5" />
                <span>{gameState.secretWord}</span>
              </p>
            </div>
          </div>

          {/* Stimmenübersicht */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Stimmenübersicht
            </h3>
            <div className="space-y-2">
              {gameState.voteBreakdown.map((row) => (
                <div
                  key={row.targetPlayerId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-bold text-white">
                    {row.targetName}
                    {row.targetPlayerId === gameState.chameleonId && (
                      <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] text-amber-300">
                        Chamäleon
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-slate-400">
                    {row.voterNames.length > 0
                      ? `${row.voterNames.length} Stimme(n): ${row.voterNames.join(', ')}`
                      : '0 Stimmen'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Punkteübersicht */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Punktestand (Chamäleon-Session)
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