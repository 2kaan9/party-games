import { useEffect, useState } from 'react';
import {
  Brain,
  Calculator,
  Flame,
  RotateCcw,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { ChimpTest } from './ChimpTest';
import { MathSprint } from './MathSprint';
import { ReactionTest } from './ReactionTest';
import {
  loadSoloScores,
  resetSoloScores,
  SoloBestScores,
  updateChimpBest,
  updateMathBest,
  updateReactionBest,
} from './soloStorage';

type SoloTabId = 'reaction' | 'chimp' | 'math';

interface SoloWarmupModalProps {
  onClose: () => void;
}

export function SoloWarmupModal({ onClose }: SoloWarmupModalProps) {
  const [activeTab, setActiveTab] = useState<SoloTabId>('reaction');
  const [scores, setScores] = useState<SoloBestScores>(() => loadSoloScores());
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleRecordReaction = (ms: number): boolean => {
    const result = updateReactionBest(ms);
    setScores(result.scores);
    return result.isNewBest;
  };

  const handleChimpLevelCleared = (level: number): boolean => {
    const result = updateChimpBest(level);
    setScores(result.scores);
    return result.isNewBest;
  };

  const handleMathFinish = (finalScore: number): boolean => {
    const result = updateMathBest(finalScore);
    setScores(result.scores);
    return result.isNewBest;
  };

  const handleConfirmReset = () => {
    setScores(resetSoloScores());
    setConfirmReset(false);
  };

  const hasAnyBest =
    scores.reactionBestMs !== null ||
    scores.chimpBestLevel !== null ||
    scores.mathBestScore !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-700/80 bg-slate-900 shadow-2xl">
        {/* Kopfzeile */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-orange-500/40 bg-orange-500/15 text-orange-300">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white sm:text-lg">
                Solo &amp; Warm-Up
              </h2>
              <p className="text-xs text-slate-400">
                Lokale Mini-Spiele zum Aufw&auml;rmen &ndash; komplett ohne
                Server und ohne Elo.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Warm-Up schliessen"
            className="rounded-xl border border-slate-700 bg-slate-800/80 p-2 text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Kompakte Bestwert-Leiste */}
        <div className="border-b border-slate-800 bg-slate-950/85 px-5 py-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              <span>Pers&ouml;nliche Bestwerte</span>
            </span>

            {confirmReset ? (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-rose-300">
                  Wirklich l&ouml;schen?
                </span>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="rounded-md border border-rose-500/60 bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-200 transition hover:bg-rose-500/30"
                >
                  Ja
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-slate-300 transition hover:text-white"
                >
                  Abbrechen
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!hasAnyBest}
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900/90 px-2 py-0.5 text-[11px] font-semibold text-slate-400 transition hover:border-rose-500/40 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Bestwerte zur&uuml;cksetzen</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300">
                <Zap className="h-3.5 w-3.5 text-sky-400" />
                <span>Reaktionstest:</span>
              </span>
              <span className="font-mono font-extrabold text-sky-200">
                {scores.reactionBestMs !== null
                  ? `${scores.reactionBestMs} ms`
                  : '--'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300">
                <Brain className="h-3.5 w-3.5 text-violet-400" />
                <span>Chimp-Test:</span>
              </span>
              <span className="font-mono font-extrabold text-violet-200">
                {scores.chimpBestLevel !== null
                  ? `Level ${scores.chimpBestLevel}`
                  : '--'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300">
                <Calculator className="h-3.5 w-3.5 text-amber-400" />
                <span>Kopfrechnen:</span>
              </span>
              <span className="font-mono font-extrabold text-amber-200">
                {scores.mathBestScore !== null
                  ? `${scores.mathBestScore} Punkte`
                  : '--'}
              </span>
            </div>
          </div>
        </div>

        {/* Tab-Leiste */}
        <div className="grid grid-cols-3 gap-2 border-b border-slate-800 bg-slate-950/60 px-5 py-3">
          <button
            type="button"
            onClick={() => setActiveTab('reaction')}
            className={`flex flex-col items-start justify-between gap-1 rounded-xl border px-3 py-2 text-left transition sm:flex-row sm:items-center ${
              activeTab === 'reaction'
                ? 'border-sky-400/70 bg-sky-500/15 text-white'
                : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold sm:text-sm">
              <Zap className="h-4 w-4 text-sky-400" />
              <span>Reaktionstest</span>
            </span>
            <span className="font-mono text-[11px] font-bold text-sky-300">
              {scores.reactionBestMs !== null
                ? `${scores.reactionBestMs} ms`
                : 'Neu'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('chimp')}
            className={`flex flex-col items-start justify-between gap-1 rounded-xl border px-3 py-2 text-left transition sm:flex-row sm:items-center ${
              activeTab === 'chimp'
                ? 'border-violet-400/70 bg-violet-500/15 text-white'
                : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold sm:text-sm">
              <Brain className="h-4 w-4 text-violet-400" />
              <span>Chimp-Test</span>
            </span>
            <span className="font-mono text-[11px] font-bold text-violet-300">
              {scores.chimpBestLevel !== null
                ? `Lvl ${scores.chimpBestLevel}`
                : 'Neu'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('math')}
            className={`flex flex-col items-start justify-between gap-1 rounded-xl border px-3 py-2 text-left transition sm:flex-row sm:items-center ${
              activeTab === 'math'
                ? 'border-amber-400/70 bg-amber-500/15 text-white'
                : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold sm:text-sm">
              <Calculator className="h-4 w-4 text-amber-400" />
              <span>Kopfrechnen</span>
            </span>
            <span className="font-mono text-[11px] font-bold text-amber-300">
              {scores.mathBestScore !== null
                ? `${scores.mathBestScore} Pkt.`
                : 'Neu'}
            </span>
          </button>
        </div>

        {/* Inhalt */}
        <div className="overflow-y-auto px-5 py-5">
          {activeTab === 'reaction' && (
            <ReactionTest
              bestMs={scores.reactionBestMs}
              onRecordMs={handleRecordReaction}
            />
          )}

          {activeTab === 'chimp' && (
            <ChimpTest
              bestLevel={scores.chimpBestLevel}
              onLevelCleared={handleChimpLevelCleared}
            />
          )}

          {activeTab === 'math' && (
            <MathSprint
              bestScore={scores.mathBestScore}
              onFinishScore={handleMathFinish}
            />
          )}
        </div>

        {/* Fusszeile */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/70 px-5 py-3 text-xs text-slate-400">
          <span>
            Bestwerte werden lokal im Browser (localStorage) gespeichert.
          </span>
          <span className="text-[11px] text-slate-500">
            ESC schlie&szlig;t das Fenster
          </span>
        </div>
      </div>
    </div>
  );
}

interface SoloWarmupButtonProps {
  variant?: 'topbar' | 'floating';
}

export function SoloWarmupButton({
  variant = 'topbar',
}: SoloWarmupButtonProps) {
  const [open, setOpen] = useState(false);

  const buttonClass =
    variant === 'floating'
      ? 'flex items-center gap-1.5 rounded-xl border border-orange-500/50 bg-slate-900/95 px-3.5 py-2 text-xs font-extrabold text-orange-200 shadow-lg backdrop-blur transition hover:border-orange-400 hover:bg-orange-500/20'
      : 'flex items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/15 px-3 py-1.5 text-xs font-bold text-orange-200 transition hover:bg-orange-500/25';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={'Solo-Warm-Up \u00f6ffnen'}
        className={buttonClass}
      >
        <Flame className="h-3.5 w-3.5 text-orange-400" />
        <span>Warm-Up</span>
      </button>

      {open && <SoloWarmupModal onClose={() => setOpen(false)} />}
    </>
  );
}
