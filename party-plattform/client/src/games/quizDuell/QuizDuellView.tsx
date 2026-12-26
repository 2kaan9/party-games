import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Flag,
  Home,
  Medal,
  Sparkles,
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

// 6 froehliche Pastell-Farbwelten fuer die 6 Jeopardy-Kategorien
const COLUMN_PALETTES = [
  {
    header: 'border-sky-300 border-b-sky-400 bg-sky-100 text-sky-900',
    tile: 'border-sky-200 border-b-sky-400 bg-sky-50 text-sky-900 hover:bg-sky-100 hover:border-sky-300',
  },
  {
    header: 'border-amber-300 border-b-amber-400 bg-amber-100 text-amber-900',
    tile: 'border-amber-200 border-b-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100 hover:border-amber-300',
  },
  {
    header: 'border-rose-300 border-b-rose-400 bg-rose-100 text-rose-900',
    tile: 'border-rose-200 border-b-rose-400 bg-rose-50 text-rose-900 hover:bg-rose-100 hover:border-rose-300',
  },
  {
    header: 'border-teal-300 border-b-teal-400 bg-teal-100 text-teal-900',
    tile: 'border-teal-200 border-b-teal-400 bg-teal-50 text-teal-900 hover:bg-teal-100 hover:border-teal-300',
  },
  {
    header: 'border-violet-300 border-b-violet-400 bg-violet-100 text-violet-900',
    tile: 'border-violet-200 border-b-violet-400 bg-violet-50 text-violet-900 hover:bg-violet-100 hover:border-violet-300',
  },
  {
    header: 'border-orange-300 border-b-orange-400 bg-orange-100 text-orange-900',
    tile: 'border-orange-200 border-b-orange-400 bg-orange-50 text-orange-900 hover:bg-orange-100 hover:border-orange-300',
  },
];

export function QuizDuellView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: QuizDuellViewProps) {
  const [remainingMs, setRemainingMs] = useState(0);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);

  const myId = roomState.myPlayerId;
  const isHost = roomState.hostId === myId;
  const myPlayer = roomState.players.find((p) => p.id === myId);
  const isSpectator = Boolean(myPlayer?.isSpectator);

  const isMyTurn = myId === gameState.activePlayerId && !isSpectator;
  const isMySteal = myId === gameState.stealPlayerId && !isSpectator;
  const canBuzz =
    gameState.phase === 'STEAL_BUZZ' &&
    !isSpectator &&
    myId !== gameState.activePlayerId;

  const activePlayerObj = roomState.players.find(
    (p) => p.id === gameState.activePlayerId
  );
  const canPickBoardCell =
    gameState.phase === 'BOARD' &&
    !isSpectator &&
    (isMyTurn || (isHost && (!activePlayerObj || !activePlayerObj.connected)));

  useEffect(() => {
    setFeedbackError(null);
    setConfirmFinish(false);
  }, [gameState.phase, gameState.round, gameState.selectedCol, gameState.selectedRow]);

  // Fluessiger 50ms-Countdown
  useEffect(() => {
    if (!gameState.endsAt) {
      setRemainingMs(0);
      return;
    }

    const update = () => {
      setRemainingMs(Math.max(0, gameState.endsAt! - Date.now()));
    };

    update();
    const interval = window.setInterval(update, 50);
    return () => window.clearInterval(interval);
  }, [gameState.endsAt]);

  const handleBuzzSteal = () => {
    if (!canBuzz) return;
    setFeedbackError(null);
    onGameAction('buzz_steal', {}, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Buzzer fehlgeschlagen.');
      }
    });
  };

  // Leertaste zum schnellen Buzzern waehrend STEAL_BUZZ
  useEffect(() => {
    if (!canBuzz) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        handleBuzzSteal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const durationRef =
    gameState.phaseDurationMs > 0
      ? gameState.phaseDurationMs
      : gameState.questionDurationMs;
  const progressPercent =
    gameState.endsAt && durationRef > 0
      ? Math.min(100, Math.max(0, (remainingMs / durationRef) * 100))
      : 0;

  const handleSelectCell = (col: number, row: number) => {
    if (!canPickBoardCell) return;
    setFeedbackError(null);
    onGameAction('select_cell', { col, row }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Feld konnte nicht gewählt werden.');
      }
    });
  };

  const handleSelectOption = (optionIndex: number) => {
    const canAnswer =
      (gameState.phase === 'QUESTION' && isMyTurn && !gameState.hasAnswered) ||
      (gameState.phase === 'STEAL_ANSWER' &&
        isMySteal &&
        !gameState.hasAnswered);

    if (!canAnswer) return;
    if (gameState.eliminatedOptionIndices.includes(optionIndex)) return;

    setFeedbackError(null);
    onGameAction('submit_answer', { optionIndex }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Antwort konnte nicht gesendet werden.');
      }
    });
  };

  const handleNextTurn = () => {
    setFeedbackError(null);
    onGameAction('next_question', {}, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Weiterschalten fehlgeschlagen.');
      }
    });
  };

  const handleFinishGame = () => {
    if (!confirmFinish) {
      setConfirmFinish(true);
      return;
    }
    setFeedbackError(null);
    setConfirmFinish(false);
    onGameAction('finish_game', {}, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Spiel konnte nicht beendet werden.');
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

  const top1 = gameState.leaderboard[0];
  const top2 = gameState.leaderboard[1];
  const top3 = gameState.leaderboard[2];

  const isQuestionView =
    gameState.phase === 'QUESTION' ||
    gameState.phase === 'STEAL_BUZZ' ||
    gameState.phase === 'STEAL_ANSWER' ||
    gameState.phase === 'REVEAL';

  const canAnswerNow =
    (gameState.phase === 'QUESTION' && isMyTurn && !gameState.hasAnswered) ||
    (gameState.phase === 'STEAL_ANSWER' && isMySteal && !gameState.hasAnswered);

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      {/* Kopfzeile im hellen PartyBox-Look */}
      <div className="nb-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="nb-badge nb-badge-amber px-3 py-1 text-xs uppercase tracking-wider">
            <Zap className="h-3.5 w-3.5" />
            <span>Quiz-Duell &middot; Jeopardy</span>
          </span>

          <span className="nb-badge nb-badge-dark font-mono text-xs">
            {gameState.round}/{gameState.totalRounds} Felder
          </span>

          <span className="nb-badge nb-badge-cyan text-xs">
            {THEME_LABELS[gameState.settings.theme]}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {gameState.endsAt && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 font-mono text-sm font-black ${
                secondsLeft <= 4
                  ? 'border-rose-400 bg-rose-100 text-rose-700'
                  : 'border-sky-300 bg-sky-50 text-slate-800'
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{secondsLeft}s</span>
            </div>
          )}

          {isHost && gameState.phase !== 'RESULT' && (
            confirmFinish ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleFinishGame}
                  className="nb-btn nb-btn-coral px-3 py-1.5 text-xs"
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>Jetzt auswerten</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmFinish(false)}
                  className="nb-btn nb-btn-dark px-2.5 py-1.5 text-xs"
                >
                  Abbrechen
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleFinishGame}
                className="nb-btn nb-btn-dark px-3 py-1.5 text-xs"
              >
                <Flag className="h-3.5 w-3.5 text-rose-500" />
                <span>Spiel beenden</span>
              </button>
            )
          )}
        </div>
      </div>

      {feedbackError && (
        <div className="nb-alert-box text-sm shadow-sm">{feedbackError}</div>
      )}

      {/* Kompakte Live-Punkteleiste (in BOARD & Fragen-Phasen) */}
      {gameState.phase !== 'RESULT' && gameState.leaderboard.length > 0 && (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {gameState.leaderboard.map((entry, idx) => {
            const isActiveTurn = entry.playerId === gameState.activePlayerId;
            const isStealing = entry.playerId === gameState.stealPlayerId;
            const isMe = entry.playerId === myId;

            return (
              <div
                key={entry.playerId}
                className={`flex items-center justify-between gap-2 rounded-2xl border-2 border-b-4 px-3.5 py-2.5 shadow-xs transition ${
                  isStealing
                    ? 'border-orange-400 border-b-orange-500 bg-orange-50'
                    : isActiveTurn
                    ? 'border-amber-400 border-b-amber-500 bg-amber-50'
                    : isMe
                    ? 'border-sky-300 border-b-sky-400 bg-sky-50/90'
                    : 'border-[#E2DCD0] border-b-[#CFC8BA] bg-[#F6F3EC]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {idx === 0 && entry.matchScore > 0 ? (
                      <Crown className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                    ) : (
                      <span className="font-mono text-xs font-extrabold text-slate-400">
                        #{idx + 1}
                      </span>
                    )}
                    <span className="truncate text-sm font-extrabold text-slate-800">
                      {entry.name}
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1">
                    {isStealing && (
                      <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                        STEAL!
                      </span>
                    )}
                    {isActiveTurn && !isStealing && (
                      <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-extrabold text-slate-900">
                        Am Zug
                      </span>
                    )}
                    {!isActiveTurn && !isStealing && (
                      <span className="text-[11px] font-semibold text-slate-500">
                        {entry.correctCount} richtig
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right">
                  <span
                    className={`font-mono text-base font-black ${
                      entry.matchScore < 0 ? 'text-rose-600' : 'text-slate-900'
                    }`}
                  >
                    {entry.matchScore}
                  </span>
                  <span className="block text-[10px] font-bold uppercase text-slate-500">
                    Punkte
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 1: JEOPARDY-BOARD (6 KATEGORIEN x 5 STUFEN) */}
      {/* ================================================= */}
      {gameState.phase === 'BOARD' && (
        <div className="nb-card space-y-4 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-800 sm:text-2xl">
                {canPickBoardCell ? (
                  <>
                    Du bist dran &ndash; w&auml;hle ein Feld!
                  </>
                ) : (
                  <>
                    <span className="text-indigo-600">
                      {gameState.activePlayerName}
                    </span>{' '}
                    w&auml;hlt das n&auml;chste Feld&hellip;
                  </>
                )}
              </h2>
              <p className="text-xs font-semibold text-slate-500">
                Richtig: volle Punkte &middot; Falsch: &minus;50 % &amp;
                Steal-Buzzer f&uuml;r alle anderen (+50 % / &minus;50 %).
              </p>
            </div>

            {canPickBoardCell && (
              <span className="nb-badge nb-badge-amber px-3 py-1 text-xs">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Feld anklicken</span>
              </span>
            )}
          </div>

          {/* 6x5 Jeopardy-Raster (horizontal scrollbar auf sehr schmalen Handys) */}
          <div className="overflow-x-auto pb-1">
            <div className="grid min-w-[680px] grid-cols-6 gap-2.5">
              {gameState.categories.map((catName, colIdx) => {
                const palette = COLUMN_PALETTES[colIdx % COLUMN_PALETTES.length];
                const colCells = gameState.board[colIdx] ?? [];

                return (
                  <div key={`${colIdx}-${catName}`} className="flex flex-col gap-2">
                    {/* Kategorie-Kopf */}
                    <div
                      className={`flex min-h-[58px] items-center justify-center rounded-2xl border-2 border-b-4 px-2 py-2 text-center shadow-xs ${palette.header}`}
                    >
                      <span className="font-display text-xs font-bold leading-tight sm:text-sm">
                        {catName}
                      </span>
                    </div>

                    {/* 5 Stufen (200 - 1000) */}
                    {colCells.map((cell) => {
                      if (cell.used) {
                        return (
                          <div
                            key={`${cell.col}-${cell.row}`}
                            className="flex h-[68px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D8D0C2] bg-[#EFEAE0]/80 px-1.5 text-center"
                          >
                            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-400">
                              <Check className="h-3.5 w-3.5" />
                              <span className="line-through font-mono">
                                {cell.points}
                              </span>
                            </span>
                            {cell.winnerName ? (
                              <span className="mt-0.5 max-w-full truncate text-[10px] font-bold text-slate-500">
                                {cell.wasSteal ? 'Steal: ' : ''}
                                {cell.winnerName}
                              </span>
                            ) : (
                              <span className="mt-0.5 text-[10px] font-semibold text-slate-400">
                                Gel&ouml;st
                              </span>
                            )}
                          </div>
                        );
                      }

                      return (
                        <button
                          key={`${cell.col}-${cell.row}`}
                          type="button"
                          disabled={!canPickBoardCell}
                          onClick={() => handleSelectCell(cell.col, cell.row)}
                          className={`font-display flex h-[68px] flex-col items-center justify-center rounded-2xl border-2 border-b-4 px-2 transition ${palette.tile} ${
                            canPickBoardCell
                              ? 'cursor-pointer hover:-translate-y-0.5 active:translate-y-0.5'
                              : 'cursor-default opacity-90'
                          }`}
                        >
                          <span className="font-mono text-lg font-black sm:text-xl">
                            {cell.points}
                          </span>
                          <span className="text-[10px] font-bold opacity-75">
                            Stufe {cell.difficulty}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 2-5: FRAGE, STEAL-BUZZER, STEAL & REVEAL    */}
      {/* ================================================= */}
      {isQuestionView && (
        <div className="mx-auto max-w-3xl space-y-4">
          {/* Fragen-Karte + Timer-Leiste */}
          <div className="nb-card overflow-hidden rounded-2xl p-0">
            {gameState.endsAt && (
              <div className="h-2.5 w-full bg-[#E7E1D5]">
                <div
                  className={`h-full transition-[width] duration-75 ease-linear ${
                    gameState.phase === 'STEAL_BUZZ'
                      ? 'bg-orange-500'
                      : secondsLeft <= 4
                      ? 'bg-rose-500'
                      : 'bg-sky-500'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            )}

            <div className="space-y-3 p-6 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="nb-badge nb-badge-cyan px-3 py-1 text-xs">
                  {gameState.category}
                </span>
                <span className="nb-badge nb-badge-amber px-3 py-1 font-mono text-xs">
                  {gameState.currentPoints} Pkt. (Stufe{' '}
                  {gameState.currentDifficulty})
                </span>
                {gameState.phase === 'QUESTION' && (
                  <span className="nb-badge nb-badge-dark text-xs">
                    Am Zug: {gameState.activePlayerName}
                  </span>
                )}
                {gameState.phase === 'STEAL_BUZZ' && (
                  <span className="nb-badge nb-badge-coral text-xs uppercase">
                    Steal-Buzzer offen (+{gameState.currentHalfPoints} / &minus;
                    {gameState.currentHalfPoints})
                  </span>
                )}
                {gameState.phase === 'STEAL_ANSWER' &&
                  gameState.stealPlayerName && (
                    <span className="nb-badge nb-badge-coral text-xs">
                      Steal-Antwort: {gameState.stealPlayerName} (+
                      {gameState.currentHalfPoints} / &minus;
                      {gameState.currentHalfPoints})
                    </span>
                  )}
              </div>

              <h2 className="font-display text-xl font-bold leading-snug text-slate-800 sm:text-2xl">
                {gameState.question}
              </h2>

              {gameState.lastOutcomeText && (
                <p
                  className={`mx-auto inline-block rounded-xl border-2 px-3.5 py-1.5 text-xs font-extrabold sm:text-sm ${
                    gameState.phase === 'STEAL_BUZZ' ||
                    gameState.phase === 'STEAL_ANSWER'
                      ? 'border-orange-300 bg-orange-50 text-orange-800'
                      : 'border-sky-200 bg-sky-50 text-slate-800'
                  }`}
                >
                  {gameState.lastOutcomeText}
                </p>
              )}
            </div>
          </div>

          {/* Grosser BUZZER-Bereich waehrend STEAL_BUZZ */}
          {gameState.phase === 'STEAL_BUZZ' && (
            <div className="nb-card flex flex-col items-center justify-center gap-3 rounded-2xl border-orange-300 bg-orange-50 p-5 text-center">
              {canBuzz ? (
                <>
                  <p className="text-sm font-extrabold text-orange-900">
                    Schnell! Wer zuerst buzzert, darf f&uuml;r{' '}
                    <span className="font-mono">
                      +{gameState.currentHalfPoints} Pkt.
                    </span>{' '}
                    abstauben (bei Falschantwort{' '}
                    <span className="font-mono">
                      &minus;{gameState.currentHalfPoints} Pkt.
                    </span>
                    ).
                  </p>
                  <button
                    type="button"
                    onClick={handleBuzzSteal}
                    className="nb-btn nb-btn-coral px-8 py-4 text-lg shadow-lg"
                  >
                    <Bell className="h-6 w-6" />
                    <span>STEAL BUZZERN! (Leertaste)</span>
                  </button>
                </>
              ) : (
                <p className="text-sm font-bold text-slate-700">
                  {myId === gameState.activePlayerId
                    ? `Die anderen Spieler haben jetzt ${secondsLeft}s Zeit zum Buzzern…`
                    : `Steal-Buzzer läuft (${secondsLeft}s)…`}
                </p>
              )}
            </div>
          )}

          {/* 4 Antwortmoeglichkeiten (A-D) */}
          <div className="grid gap-3 sm:grid-cols-2">
            {gameState.options.map((optionText, idx) => {
              const isReveal = gameState.phase === 'REVEAL';
              const isEliminated =
                gameState.eliminatedOptionIndices.includes(idx);
              const isCorrectOption =
                isReveal && gameState.correctIndex === idx;
              const isChosenActive = gameState.activeChosenIndex === idx;
              const isChosenSteal = gameState.stealChosenIndex === idx;
              const isWrongSelected =
                (isEliminated && !isCorrectOption) ||
                (isReveal &&
                  (isChosenActive || isChosenSteal) &&
                  !isCorrectOption);

              let cardStyle =
                'border-[#E2DCD0] border-b-[#CFC8BA] bg-white text-slate-800';
              if (isReveal && isCorrectOption) {
                cardStyle =
                  'border-emerald-500 border-b-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-300';
              } else if (isWrongSelected) {
                cardStyle =
                  'border-rose-400 border-b-rose-500 bg-rose-50 text-rose-900 opacity-85';
              } else if (canAnswerNow && !isEliminated) {
                cardStyle =
                  'border-sky-300 border-b-sky-400 bg-white text-slate-800 hover:-translate-y-0.5 hover:bg-sky-50 active:translate-y-0.5 cursor-pointer';
              } else {
                cardStyle =
                  'border-[#E2DCD0] border-b-[#CFC8BA] bg-[#FAF7F1] text-slate-600';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!canAnswerNow || isEliminated}
                  onClick={() => handleSelectOption(idx)}
                  className={`flex min-h-[76px] items-center justify-between gap-3 rounded-2xl border-2 border-b-4 p-4 text-left transition disabled:cursor-default ${cardStyle}`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 font-mono text-sm font-black ${
                        isReveal && isCorrectOption
                          ? 'border-emerald-600 bg-emerald-500 text-white'
                          : isWrongSelected
                          ? 'border-rose-500 bg-rose-500 text-white'
                          : canAnswerNow
                          ? 'border-sky-300 bg-sky-100 text-sky-900'
                          : 'border-slate-300 bg-slate-100 text-slate-600'
                      }`}
                    >
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span
                      className={`text-base font-extrabold leading-snug ${
                        isEliminated && !isReveal ? 'line-through opacity-60' : ''
                      }`}
                    >
                      {optionText}
                    </span>
                  </div>

                  {isReveal && isCorrectOption && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  )}
                  {isWrongSelected && (
                    <XCircle className="h-5 w-5 shrink-0 text-rose-500" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Hinweiszeile waehrend QUESTION / STEAL_ANSWER */}
          {(gameState.phase === 'QUESTION' ||
            gameState.phase === 'STEAL_ANSWER') && (
            <div className="nb-card flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs font-bold text-slate-600">
              {gameState.phase === 'QUESTION' ? (
                <span>
                  {isMyTurn
                    ? `Deine Frage! Richtig: +${gameState.currentPoints} Pkt. · Falsch: −${gameState.currentHalfPoints} Pkt.`
                    : `Warte auf die Antwort von ${gameState.activePlayerName}… (Bei Fehler öffnet sich der Steal-Buzzer!)`}
                </span>
              ) : (
                <span>
                  {isMySteal
                    ? `Dein Steal-Versuch! Richtig: +${gameState.currentHalfPoints} Pkt. · Falsch: −${gameState.currentHalfPoints} Pkt.`
                    : `${gameState.stealPlayerName} antwortet gerade auf den Steal…`}
                </span>
              )}
            </div>
          )}

          {/* Rundenauswertung waehrend REVEAL */}
          {gameState.phase === 'REVEAL' && (
            <div className="space-y-4">
              {gameState.playerReveals.length > 0 && (
                <div className="nb-card rounded-2xl p-4 sm:p-5">
                  <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Punktevergabe dieser Frage
                  </h3>
                  <div className="space-y-2">
                    {gameState.playerReveals.map((entry, idx) => (
                      <div
                        key={`${entry.playerId}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#E7E1D5] bg-white px-3.5 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-2">
                          {entry.isCorrect ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                          ) : (
                            <XCircle className="h-4 w-4 shrink-0 text-rose-500" />
                          )}
                          <span className="font-extrabold text-slate-800">
                            {entry.name}
                          </span>
                          {entry.role === 'steal' && (
                            <span className="nb-badge nb-badge-amber text-[10px]">
                              Steal
                            </span>
                          )}
                          {entry.chosenIndex !== null ? (
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-700">
                              {OPTION_LETTERS[entry.chosenIndex]}
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-slate-400">
                              Zeit um
                            </span>
                          )}
                        </div>

                        <span
                          className={`font-mono text-sm font-black ${
                            entry.points > 0
                              ? 'text-emerald-600'
                              : entry.points < 0
                              ? 'text-rose-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {entry.points > 0 ? `+${entry.points}` : entry.points}{' '}
                          Pkt.
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="nb-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5">
                <span className="text-xs font-bold text-slate-600">
                  {gameState.round < gameState.totalRounds
                    ? `Zurück zum Board in ${secondsLeft}s…`
                    : `Endergebnis in ${secondsLeft}s…`}
                </span>

                {isHost && (
                  <button
                    type="button"
                    onClick={handleNextTurn}
                    className="nb-btn nb-btn-coral px-4 py-2 text-xs"
                  >
                    <span>
                      {gameState.round < gameState.totalRounds
                        ? 'Weiter zum Board'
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
      {/* PHASE 6: END-RANGLISTE MIT PODIUM (TOP 3)         */}
      {/* ================================================= */}
      {gameState.phase === 'RESULT' && (
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="nb-card rounded-3xl p-6 text-center">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-amber-400 border-b-4 border-b-amber-500 bg-amber-300 text-slate-900 shadow-xs">
              <Trophy className="h-8 w-8" />
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-800 sm:text-3xl">
              Jeopardy Quiz-Duell beendet!
            </h2>
            <p className="mt-1 text-sm font-semibold text-slate-500">
              {gameState.round} von {gameState.totalRounds} Feldern gespielt
              &middot; Punkte wurden ins Raum- &amp; Ranking-System &uuml;bernommen.
            </p>

            {/* Siegerpodest Top 3 */}
            <div className="mx-auto mt-8 grid max-w-xl grid-cols-3 items-end gap-3">
              {/* Platz 2 */}
              <div className="flex flex-col items-center">
                {top2 ? (
                  <>
                    <span className="max-w-full truncate text-sm font-extrabold text-slate-800">
                      {top2.name}
                    </span>
                    <span className="mt-0.5 font-mono text-xs font-bold text-slate-500">
                      {top2.matchScore} Pkt.
                    </span>
                    <div className="mt-2 flex h-24 w-full flex-col items-center justify-center rounded-t-2xl border-2 border-slate-300 bg-slate-100">
                      <Medal className="h-6 w-6 text-slate-500" />
                      <span className="mt-1 font-mono text-lg font-black text-slate-700">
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
                    <span className="max-w-full truncate text-base font-black text-amber-700">
                      {top1.name}
                    </span>
                    <span className="mt-0.5 font-mono text-xs font-extrabold text-amber-600">
                      {top1.matchScore} Pkt.
                    </span>
                    <div className="mt-2 flex h-32 w-full flex-col items-center justify-center rounded-t-2xl border-2 border-amber-400 bg-amber-100">
                      <Trophy className="h-7 w-7 text-amber-600" />
                      <span className="mt-1 font-mono text-xl font-black text-amber-800">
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
                    <span className="max-w-full truncate text-sm font-extrabold text-orange-800">
                      {top3.name}
                    </span>
                    <span className="mt-0.5 font-mono text-xs font-bold text-slate-500">
                      {top3.matchScore} Pkt.
                    </span>
                    <div className="mt-2 flex h-20 w-full flex-col items-center justify-center rounded-t-2xl border-2 border-orange-300 bg-orange-100 py-3">
                      <Medal className="h-5 w-5 text-orange-600" />
                      <span className="mt-0.5 font-mono text-base font-black text-orange-800">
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

          {/* Vollstaendige Endtabelle */}
          <div className="nb-card rounded-2xl p-5">
            <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Endstand &amp; Trefferquote
            </h3>
            <div className="space-y-2">
              {gameState.leaderboard.map((entry, idx) => (
                <div
                  key={entry.playerId}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 px-4 py-3 ${
                    idx === 0
                      ? 'border-amber-300 bg-amber-50'
                      : 'border-[#E7E1D5] bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 font-mono text-sm font-black text-slate-500">
                      #{idx + 1}
                    </span>
                    <span className="font-extrabold text-slate-800">
                      {entry.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs sm:text-sm">
                    <span className="nb-badge nb-badge-dark font-mono">
                      {entry.correctCount}/{entry.totalQuestions} richtig (
                      {entry.accuracyPercent}%)
                    </span>
                    <span
                      className={`font-mono text-base font-black ${
                        entry.matchScore < 0 ? 'text-rose-600' : 'text-indigo-700'
                      }`}
                    >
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
                className="nb-btn nb-btn-coral py-3.5 text-sm"
              >
                <span>Neues 6&times;5 Board starten</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onEndGame}
                className="nb-btn nb-btn-dark py-3.5 text-sm"
              >
                <Home className="h-4 w-4" />
                <span>Zur&uuml;ck zur Lobby</span>
              </button>
            </div>
          ) : (
            <p className="text-center text-sm font-bold text-white drop-shadow-xs">
              Warte auf den Host f&uuml;r eine neue Runde oder R&uuml;ckkehr zur
              Lobby&hellip;
            </p>
          )}
        </div>
      )}
    </main>
  );
}
