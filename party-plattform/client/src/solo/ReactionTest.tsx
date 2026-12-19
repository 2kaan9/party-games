import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Play,
  RotateCcw,
  Trophy,
  Zap,
} from 'lucide-react';

type ReactionPhase = 'idle' | 'waiting' | 'go' | 'tooSoon' | 'result';

interface ReactionTestProps {
  bestMs: number | null;
  onRecordMs: (ms: number) => boolean;
}

const MIN_DELAY_MS = 1500;
const MAX_DELAY_MS = 4500;
const HISTORY_LIMIT = 5;

function getReactionRating(ms: number): string {
  if (ms < 180) return 'Reflex-Maschine';
  if (ms < 230) return 'Blitzschnell';
  if (ms < 290) return 'Stark';
  if (ms < 360) return 'Solide';
  return 'Noch in der Aufw\u00e4rmphase';
}

export function ReactionTest({ bestMs, onRecordMs }: ReactionTestProps) {
  const [phase, setPhase] = useState<ReactionPhase>('idle');
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [recentMs, setRecentMs] = useState<number[]>([]);
  const [isNewBest, setIsNewBest] = useState(false);

  const timerRef = useRef<number | null>(null);
  const goTimestampRef = useRef<number>(0);

  const clearPendingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPendingTimer();
    };
  }, [clearPendingTimer]);

  const startRound = useCallback(() => {
    clearPendingTimer();
    setIsNewBest(false);
    setPhase('waiting');

    const delay =
      MIN_DELAY_MS +
      Math.floor(Math.random() * (MAX_DELAY_MS - MIN_DELAY_MS + 1));

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      goTimestampRef.current = performance.now();
      setPhase('go');
    }, delay);
  }, [clearPendingTimer]);

  const handleTrigger = useCallback(() => {
    if (phase === 'idle' || phase === 'result' || phase === 'tooSoon') {
      startRound();
      return;
    }

    if (phase === 'waiting') {
      clearPendingTimer();
      setIsNewBest(false);
      setPhase('tooSoon');
      return;
    }

    if (phase === 'go') {
      const elapsed = Math.max(
        1,
        Math.round(performance.now() - goTimestampRef.current)
      );
      setLastMs(elapsed);
      setRecentMs((prev) => [...prev, elapsed].slice(-HISTORY_LIMIT));
      const improved = onRecordMs(elapsed);
      setIsNewBest(improved);
      setPhase('result');
    }
  }, [phase, startRound, clearPendingTimer, onRecordMs]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        handleTrigger();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTrigger]);

  const handleClearSession = () => {
    clearPendingTimer();
    setPhase('idle');
    setLastMs(null);
    setRecentMs([]);
    setIsNewBest(false);
  };

  const avg5Ms =
    recentMs.length > 0
      ? Math.round(
          recentMs.reduce((acc, value) => acc + value, 0) / recentMs.length
        )
      : null;

  let padClass =
    'border-indigo-500/40 bg-indigo-950/35 hover:border-indigo-400/70 hover:bg-indigo-950/50';
  if (phase === 'waiting') {
    padClass = 'border-rose-500/60 bg-rose-600/25';
  } else if (phase === 'go') {
    padClass = 'border-emerald-400 bg-emerald-500/30';
  } else if (phase === 'tooSoon') {
    padClass = 'border-amber-500/60 bg-amber-500/15';
  } else if (phase === 'result') {
    padClass =
      'border-sky-500/50 bg-sky-950/35 hover:border-sky-400/70 hover:bg-sky-950/50';
  }

  return (
    <div className="space-y-4">
      {/* Kennzahlen */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Zap className="h-3.5 w-3.5 text-sky-400" />
            <span>Aktuell</span>
          </div>
          <p className="mt-1 font-mono text-lg font-black text-white sm:text-xl">
            {lastMs !== null ? `${lastMs} ms` : '--'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Clock className="h-3.5 w-3.5 text-indigo-400" />
            <span>&Oslash; Letzte 5</span>
          </div>
          <p className="mt-1 font-mono text-lg font-black text-indigo-200 sm:text-xl">
            {avg5Ms !== null ? `${avg5Ms} ms` : '--'}
          </p>
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span>Bestwert</span>
          </div>
          <p className="mt-1 font-mono text-lg font-black text-amber-200 sm:text-xl">
            {bestMs !== null ? `${bestMs} ms` : '--'}
          </p>
        </div>
      </div>

      {/* Interaktive Klickflaeche */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          handleTrigger();
        }}
        className={`flex min-h-[250px] w-full select-none flex-col items-center justify-center rounded-2xl border-2 px-6 py-8 text-center transition ${padClass}`}
      >
        {phase === 'idle' && (
          <>
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-300">
              <Play className="h-7 w-7 fill-current" />
            </div>
            <h3 className="text-xl font-extrabold text-white">
              Reaktionstest starten
            </h3>
            <p className="mt-2 max-w-md text-sm text-slate-300">
              Sobald die Fl&auml;che von{' '}
              <span className="font-bold text-rose-300">Rot</span> auf{' '}
              <span className="font-bold text-emerald-300">Gr&uuml;n</span>{' '}
              springt, klicke so schnell wie m&ouml;glich (oder dr&uuml;cke die
              Leertaste).
            </p>
            <span className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white">
              Klicken oder Leertaste zum Starten
            </span>
          </>
        )}

        {phase === 'waiting' && (
          <>
            <span className="mb-2 inline-flex h-14 w-14 items-center justify-center rounded-full border-2 border-rose-400/60 bg-rose-500/20 font-mono text-xl font-black text-rose-200">
              ...
            </span>
            <h3 className="text-2xl font-black tracking-tight text-rose-100">
              Warten auf Gr&uuml;n&hellip;
            </h3>
            <p className="mt-1.5 text-sm text-rose-200/80">
              Noch nicht klicken!
            </p>
          </>
        )}

        {phase === 'go' && (
          <>
            <div className="mb-2 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400 text-slate-950 shadow-lg">
              <Zap className="h-8 w-8 fill-current" />
            </div>
            <h3 className="text-3xl font-black uppercase tracking-wider text-emerald-100">
              JETZT KLICKEN!
            </h3>
          </>
        )}

        {phase === 'tooSoon' && (
          <>
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/25 text-amber-300">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h3 className="text-2xl font-black text-amber-200">
              Zu fr&uuml;h geklickt!
            </h3>
            <p className="mt-1.5 text-sm text-amber-100/80">
              Warte, bis die Fl&auml;che wirklich gr&uuml;n wird.
            </p>
            <span className="mt-4 rounded-xl border border-amber-400/50 bg-slate-950/60 px-4 py-2 text-xs font-extrabold text-amber-200">
              Erneut versuchen (Klick / Leertaste)
            </span>
          </>
        )}

        {phase === 'result' && lastMs !== null && (
          <>
            {isNewBest && (
              <span className="mb-2 inline-flex items-center gap-1 rounded-full border border-amber-400/60 bg-amber-500/20 px-3 py-0.5 text-xs font-extrabold text-amber-200">
                <Trophy className="h-3.5 w-3.5" />
                <span>Neuer pers&ouml;nlicher Bestwert!</span>
              </span>
            )}
            <p className="font-mono text-5xl font-black tracking-tight text-white">
              {lastMs} <span className="text-2xl text-sky-300">ms</span>
            </p>
            <p className="mt-2 text-sm font-semibold text-sky-200">
              {getReactionRating(lastMs)}
            </p>
            <span className="mt-5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-extrabold text-white">
              N&auml;chster Versuch (Klick / Leertaste)
            </span>
          </>
        )}
      </button>

      {/* Verlauf der letzten 5 Versuche */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/65 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400">
            Letzte {HISTORY_LIMIT} Versuche:
          </span>
          {recentMs.length === 0 ? (
            <span className="text-xs text-slate-500">Noch keine Messung</span>
          ) : (
            recentMs.map((ms, index) => (
              <span
                key={`${index}-${ms}`}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-slate-200"
              >
                {ms} ms
              </span>
            ))
          )}
        </div>

        {recentMs.length > 0 && (
          <button
            type="button"
            onClick={handleClearSession}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Serie leeren</span>
          </button>
        )}
      </div>
    </div>
  );
}
