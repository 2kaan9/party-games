import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Home,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  SkipForward,
  Skull,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  ActionResult,
  ClientRoomState,
  CodenamesCardColor,
  CodenamesClientCard,
  CodenamesClientState,
} from '../../../../shared/types';

interface CodenamesViewProps {
  roomState: ClientRoomState;
  gameState: CodenamesClientState;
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

function getCardClasses(
  card: CodenamesClientCard,
  canClick: boolean,
  hideSpymasterColors: boolean
): string {
  const effectiveColor: CodenamesCardColor | null =
    !card.revealed && hideSpymasterColors ? null : card.color;

  if (card.revealed) {
    switch (card.color) {
      case 'red':
        return 'border-rose-400 bg-rose-600 text-white shadow-inner';
      case 'blue':
        return 'border-sky-400 bg-sky-600 text-white shadow-inner';
      case 'assassin':
        return 'border-slate-500 bg-black text-rose-400 ring-2 ring-rose-500';
      default:
        return 'border-amber-200/30 bg-amber-100/20 text-amber-100/80';
    }
  }

  const hover = canClick
    ? 'cursor-pointer hover:-translate-y-0.5 hover:border-indigo-400 hover:bg-slate-800'
    : 'cursor-default';

  // Unaufgedeckte Karte – Spymaster (oder RESULT) sieht farbigen Rahmen & Tint
  switch (effectiveColor) {
    case 'red':
      return `border-rose-500/80 bg-rose-950/75 text-rose-100 ${hover}`;
    case 'blue':
      return `border-sky-500/80 bg-sky-950/75 text-sky-100 ${hover}`;
    case 'assassin':
      return `border-slate-400 bg-slate-950 text-white ring-1 ring-rose-500/70 ${hover}`;
    case 'neutral':
      return `border-amber-500/30 bg-amber-950/35 text-amber-100/90 ${hover}`;
    default:
      return `border-slate-700 bg-slate-900 text-slate-100 ${hover}`;
  }
}

export function CodenamesView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: CodenamesViewProps) {
  const [clueWord, setClueWord] = useState('');
  const [clueCount, setClueCount] = useState(2);
  const [hideSpymasterColors, setHideSpymasterColors] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const isHost = roomState.hostId === roomState.myPlayerId;
  const isMyTeamActive = gameState.myTeam === gameState.activeTeam;
  const isMyClueTurn =
    gameState.phase === 'CLUE' &&
    isMyTeamActive &&
    gameState.myRole === 'spymaster';
  const canPickCards =
    gameState.phase === 'GUESS' &&
    isMyTeamActive &&
    gameState.myRole === 'operative';

  const redPlayers = gameState.players.filter((p) => p.team === 'red');
  const bluePlayers = gameState.players.filter((p) => p.team === 'blue');

  useEffect(() => {
    setClueWord('');
    setClueCount(2);
    setFeedbackError(null);
  }, [gameState.round, gameState.phase, gameState.activeTeam]);

  const handleSubmitClue = (e: FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);

    onGameAction(
      'submit_clue',
      { word: clueWord.trim(), count: clueCount },
      (res) => {
        if (!res.ok) {
          setFeedbackError(res.error ?? 'Hinweis konnte nicht gesendet werden.');
        }
      }
    );
  };

  const handlePickCard = (cardIndex: number) => {
    if (!canPickCards) return;
    setFeedbackError(null);

    onGameAction('pick_card', { cardIndex }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Karte konnte nicht aufgedeckt werden.');
      }
    });
  };

  const handleEndTurn = () => {
    setFeedbackError(null);
    onGameAction('end_turn', {}, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Zug konnte nicht beendet werden.');
      }
    });
  };

  const handleNextRound = (rotateSpymasters: boolean) => {
    setFeedbackError(null);
    onGameAction('next_round', { rotateSpymasters }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Neue Runde konnte nicht gestartet werden.');
      }
    });
  };

  const activeTeamName = gameState.activeTeam === 'red' ? 'Team Rot' : 'Team Blau';

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-5">
      {/* Kopfzeile mit Team-Score & eigener Rolle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-rose-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-300">
            Codenames
          </span>
          <span className="text-sm font-semibold text-slate-300">
            Runde {gameState.round}
          </span>
          <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-xs text-slate-400">
            {THEME_LABELS[gameState.settings.theme]} · Attentäter{' '}
            {gameState.settings.assassinEnabled ? 'An' : 'Aus'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
              gameState.myTeam === 'red'
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                : 'border-sky-500/50 bg-sky-500/15 text-sky-200'
            }`}
          >
            {gameState.myRole === 'spymaster' ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
            <span>
              Du: {gameState.myTeam === 'red' ? 'Rot' : 'Blau'} ·{' '}
              {gameState.myRole === 'spymaster' ? 'Geheimdienstchef' : 'Ermittler'}
            </span>
          </span>

          {gameState.myRole === 'spymaster' && gameState.phase !== 'RESULT' && (
            <button
              type="button"
              onClick={() => setHideSpymasterColors((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:text-white"
            >
              {hideSpymasterColors ? (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>Farbkarte zeigen</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>Farbkarte tarnen</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Team-Zähler (Verbleibende Karten) */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 transition ${
            gameState.phase !== 'RESULT' && gameState.activeTeam === 'red'
              ? 'border-rose-400 bg-rose-500/20 ring-2 ring-rose-500/30'
              : 'border-rose-500/30 bg-rose-950/30'
          }`}
        >
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-rose-300">
              Team Rot
              {gameState.phase !== 'RESULT' && gameState.activeTeam === 'red' && (
                <span className="ml-2 rounded bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">
                  Am Zug
                </span>
              )}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              {redPlayers
                .map((p) => (p.role === 'spymaster' ? `${p.name} (Chef)` : p.name))
                .join(' · ')}
            </p>
          </div>
          <div className="text-right">
            <span className="font-mono text-3xl font-black text-rose-300">
              {gameState.redRemaining}
            </span>
            <p className="text-[10px] uppercase text-rose-200/70">übrig</p>
          </div>
        </div>

        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 transition ${
            gameState.phase !== 'RESULT' && gameState.activeTeam === 'blue'
              ? 'border-sky-400 bg-sky-500/20 ring-2 ring-sky-500/30'
              : 'border-sky-500/30 bg-sky-950/30'
          }`}
        >
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
              Team Blau
              {gameState.phase !== 'RESULT' && gameState.activeTeam === 'blue' && (
                <span className="ml-2 rounded bg-sky-500 px-1.5 py-0.5 text-[10px] text-white">
                  Am Zug
                </span>
              )}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              {bluePlayers
                .map((p) => (p.role === 'spymaster' ? `${p.name} (Chef)` : p.name))
                .join(' · ')}
            </p>
          </div>
          <div className="text-right">
            <span className="font-mono text-3xl font-black text-sky-300">
              {gameState.blueRemaining}
            </span>
            <p className="text-[10px] uppercase text-sky-200/70">übrig</p>
          </div>
        </div>
      </div>

      {feedbackError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-sm font-medium text-amber-200">
          {feedbackError}
        </div>
      )}

      {/* ================================================= */}
      {/* STATUS- & AKTIONSLEISTE (CLUE / GUESS / RESULT)   */}
      {/* ================================================= */}
      {gameState.phase === 'CLUE' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
          {isMyClueTurn ? (
            <form onSubmit={handleSubmitClue} className="space-y-4">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  Du bist Geheimdienstchef ({activeTeamName})!
                </h2>
                <p className="text-xs text-slate-400">
                  Gib ein einzelnes Hinweiswort + Zahl ein (oder sag das Wort im
                  Discord-Call und logge nur die Zahl ein).
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  maxLength={30}
                  placeholder="Optional: Ein-Wort-Hinweis (z. B. OZEAN)"
                  value={clueWord}
                  onChange={(e) => setClueWord(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm font-bold uppercase text-white placeholder-slate-500 outline-none focus:border-indigo-500"
                />

                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold uppercase text-slate-400">
                    Zahl:
                  </span>
                  <select
                    value={clueCount}
                    onChange={(e) => setClueCount(Number(e.target.value))}
                    className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 font-mono text-sm font-black text-white outline-none focus:border-indigo-500"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-500"
                >
                  <Send className="h-4 w-4" />
                  <span>Hinweis senden</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="flex items-center justify-center gap-3 py-1 text-center">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-indigo-400" />
              <p className="text-sm font-semibold text-white">
                Der Geheimdienstchef von{' '}
                <strong
                  className={
                    gameState.activeTeam === 'red' ? 'text-rose-300' : 'text-sky-300'
                  }
                >
                  {activeTeamName}
                </strong>{' '}
                überlegt sich gerade einen Hinweis…
              </p>
            </div>
          )}
        </div>
      )}

      {gameState.phase === 'GUESS' && gameState.currentClue && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-500/40 bg-indigo-500/10 px-5 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
              Aktueller Hinweis ({activeTeamName}):
            </span>
            <span className="rounded-xl bg-slate-950 px-4 py-1.5 font-mono text-lg font-black tracking-wide text-white">
              {gameState.currentClue.word ?? 'IM CALL ANGESAGT'} ·{' '}
              <span className="text-indigo-300">{gameState.currentClue.count}</span>
            </span>
            <span className="text-xs font-semibold text-slate-300">
              (noch max. {gameState.guessesRemaining} Tipp
              {gameState.guessesRemaining === 1 ? '' : 's'})
            </span>
          </div>

          {(canPickCards || isHost) && (
            <button
              type="button"
              onClick={handleEndTurn}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:border-amber-400 hover:text-amber-300"
            >
              <SkipForward className="h-4 w-4" />
              <span>Zug beenden</span>
            </button>
          )}
        </div>
      )}

      {gameState.phase === 'RESULT' && gameState.winnerTeam && (
        <div
          className={`space-y-4 rounded-2xl border p-5 text-center ${
            gameState.winnerTeam === 'red'
              ? 'border-rose-500/60 bg-rose-500/15'
              : 'border-sky-500/60 bg-sky-500/15'
          }`}
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950/60">
            {gameState.winReason === 'ASSASSIN' ? (
              <Skull className="h-7 w-7 text-rose-400" />
            ) : (
              <Trophy className="h-7 w-7 text-amber-400" />
            )}
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {gameState.winReason === 'ASSASSIN'
                ? 'Attentäter getroffen – Sofortiger Sieg!'
                : gameState.winReason === 'OPPONENT_COMPLETED'
                ? 'Gegner hat eure letzte Karte aufgedeckt!'
                : 'Alle Agenten gefunden!'}
            </p>
            <h2 className="mt-1 text-2xl font-black text-white">
              Team {gameState.winnerTeam === 'red' ? 'Rot' : 'Blau'} gewinnt! (+1000
              Pkt.)
            </h2>
          </div>

          {isHost ? (
            <div className="mx-auto flex max-w-2xl flex-wrap justify-center gap-3 pt-1">
              <button
                onClick={() => handleNextRound(false)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-500"
              >
                <span>Nächste Runde</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => handleNextRound(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/50 bg-indigo-500/20 px-4 py-3 text-sm font-bold text-indigo-200 transition hover:bg-indigo-500/30"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Chefs wechseln & neue Runde</span>
              </button>
              <button
                onClick={onEndGame}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-bold text-slate-200 transition hover:bg-slate-700"
              >
                <Home className="h-4 w-4" />
                <span>Zurück zur Lobby</span>
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-300">
              Warte auf den Host für die nächste Runde oder Rückkehr zur Lobby…
            </p>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* 5×5 SPIELFELD                                     */}
      {/* ================================================= */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {gameState.board.map((card) => {
          const clickable = canPickCards && !card.revealed;
          const showAssassinBadge =
            card.color === 'assassin' &&
            (card.revealed || !hideSpymasterColors || gameState.phase === 'RESULT');

          return (
            <button
              key={card.index}
              type="button"
              disabled={!clickable}
              onClick={() => handlePickCard(card.index)}
              className={`relative flex min-h-[76px] flex-col items-center justify-center rounded-xl border-2 px-2 py-3 text-center transition sm:min-h-[92px] ${getCardClasses(
                card,
                clickable,
                hideSpymasterColors && gameState.phase !== 'RESULT'
              )}`}
            >
              <span className="break-words text-xs font-extrabold uppercase tracking-wide sm:text-sm">
                {card.word}
              </span>

              {showAssassinBadge && (
                <span className="mt-1 inline-flex items-center gap-1 rounded bg-rose-600/30 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                  <ShieldAlert className="h-3 w-3" />
                  Attentäter
                </span>
              )}

              {card.revealed && card.color !== 'assassin' && (
                <span className="mt-1 text-[10px] font-bold uppercase opacity-80">
                  {card.color === 'red'
                    ? 'Rot'
                    : card.color === 'blue'
                    ? 'Blau'
                    : 'Neutral'}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ================================================= */}
      {/* VERLAUF + PUNKTEÜBERSICHT                         */}
      {/* ================================================= */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
          <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            <span>Spielverlauf</span>
          </h3>
          {gameState.logs.length > 0 ? (
            <ul className="space-y-1.5 text-xs text-slate-300">
              {[...gameState.logs].reverse().map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-lg bg-slate-950/70 px-3 py-1.5"
                >
                  {entry.text}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">Noch keine Züge.</p>
          )}
        </div>

        {gameState.phase === 'RESULT' && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
              Punktestand (Codenames-Session)
            </h3>
            <div className="space-y-2">
              {gameState.roundSummary.map((entry) => (
                <div
                  key={entry.playerId}
                  className="flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        entry.team === 'red' ? 'bg-rose-400' : 'bg-sky-400'
                      }`}
                    />
                    <span className="font-semibold text-white">{entry.name}</span>
                  </div>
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
        )}
      </div>
    </main>
  );
}
