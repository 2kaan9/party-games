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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white text-slate-800 shadow-2xl">
        {/* Kopfzeile */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-slate-100 bg-slate-50 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-orange-400 border-b-[3px] border-b-orange-500 bg-orange-400 text-white shadow-xs">
              <Flame className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display truncate text-lg font-bold text-slate-800 sm:text-xl">
                Solo &amp; Warm-Up
              </h2>
              <p className="text-xs font-semibold text-slate-500">
                Lokale Mini-Spiele zum Aufw&auml;rmen &ndash; komplett ohne
                Server und ohne Elo.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Warm-Up schliessen"
            className="nb-btn nb-btn-dark shrink-0 p-2"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Kompakte Bestwert-Leiste */}
        <div className="border-b-2 border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-700">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              <span>Pers&ouml;nliche Bestwerte</span>
            </span>

            {confirmReset ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-rose-700">
                  Wirklich l&ouml;schen?
                </span>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="nb-btn nb-btn-coral px-2.5 py-1 text-[11px]"
                >
                  Ja
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="nb-btn nb-btn-dark px-2.5 py-1 text-[11px]"
                >
                  Abbrechen
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!hasAnyBest}
                onClick={() => setConfirmReset(true)}
                className="nb-btn nb-btn-dark px-2.5 py-1 text-[11px]"
              >
                <RotateCcw className="h-3 w-3 text-rose-500" />
                <span>Bestwerte zur&uuml;cksetzen</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-slate-200 bg-white px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Zap className="h-3.5 w-3.5 text-teal-600" />
                <span>Reaktionstest</span>
              </span>
              <span className="nb-badge nb-badge-cyan font-mono text-[11px]">
                {scores.reactionBestMs !== null
                  ? `${scores.reactionBestMs} ms`
                  : '--'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-slate-200 bg-white px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Brain className="h-3.5 w-3.5 text-violet-600" />
                <span>Chimp-Test</span>
              </span>
              <span className="nb-badge nb-badge-violet font-mono text-[11px]">
                {scores.chimpBestLevel !== null
                  ? `Level ${scores.chimpBestLevel}`
                  : '--'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-slate-200 bg-white px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Calculator className="h-3.5 w-3.5 text-amber-600" />
                <span>Kopfrechnen</span>
              </span>
              <span className="nb-badge nb-badge-amber font-mono text-[11px]">
                {scores.mathBestScore !== null
                  ? `${scores.mathBestScore} Punkte`
                  : '--'}
              </span>
            </div>
          </div>
        </div>

        {/* Tab-Leiste */}
        <div className="grid grid-cols-1 gap-2 border-b-2 border-slate-100 bg-white px-4 py-3 sm:grid-cols-3 sm:px-5">
          <button
            type="button"
            onClick={() => setActiveTab('reaction')}
            className={`nb-btn justify-between px-3 py-2 text-xs sm:text-sm ${
              activeTab === 'reaction' ? 'nb-btn-cyan' : 'nb-btn-dark'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Zap className="h-4 w-4" />
              <span>Reaktionstest</span>
            </span>
            <span className="font-mono text-[11px] opacity-85">
              {scores.reactionBestMs !== null
                ? `${scores.reactionBestMs} ms`
                : 'Neu'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('chimp')}
            className={`nb-btn justify-between px-3 py-2 text-xs sm:text-sm ${
              activeTab === 'chimp' ? 'nb-btn-violet' : 'nb-btn-dark'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Brain className="h-4 w-4" />
              <span>Chimp-Test</span>
            </span>
            <span className="font-mono text-[11px] opacity-85">
              {scores.chimpBestLevel !== null
                ? `Lvl ${scores.chimpBestLevel}`
                : 'Neu'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('math')}
            className={`nb-btn justify-between px-3 py-2 text-xs sm:text-sm ${
              activeTab === 'math' ? 'nb-btn-amber' : 'nb-btn-dark'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Calculator className="h-4 w-4" />
              <span>Kopfrechnen</span>
            </span>
            <span className="font-mono text-[11px] opacity-85">
              {scores.mathBestScore !== null
                ? `${scores.mathBestScore} Pkt.`
                : 'Neu'}
            </span>
          </button>
        </div>

        {/* Mini-Game Spielfeld im abgesetzten Arcade-Rahmen (sichert Kontrast der 3 Solo-Module) */}
        <div className="overflow-y-auto bg-slate-50 px-4 py-4 sm:px-5 sm:py-5">
          <div className="rounded-2xl border-2 border-slate-800 bg-slate-900 p-4 text-slate-100 shadow-inner">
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
        </div>

        {/* Fusszeile */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-slate-100 bg-white px-4 py-3 text-xs font-semibold text-slate-500 sm:px-5">
          <span>
            Bestwerte werden lokal im Browser (localStorage) gespeichert.
          </span>
          <span className="nb-badge nb-badge-dark text-[10px]">
            ESC schlie&szlig;t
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
      ? 'nb-btn rounded-full border-2 border-white border-b-4 border-b-slate-200 bg-white px-4 py-2 text-xs text-slate-800 shadow-md hover:bg-slate-50'
      : 'nb-btn nb-btn-dark px-3 py-1.5 text-xs';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={'Solo-Warm-Up \u00f6ffnen'}
        className={buttonClass}
      >
        <Flame className="h-3.5 w-3.5 text-orange-500" />
        <span>Warm-Up</span>
      </button>

      {open && <SoloWarmupModal onClose={() => setOpen(false)} />}
    </>
  );
}
