import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Home,
  Radio,
  Send,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import {
  ActionResult,
  ClientRoomState,
  WavelengthClientState,
  WavelengthGuessResult,
} from '../../../../shared/types';

interface WavelengthViewProps {
  roomState: ClientRoomState;
  gameState: WavelengthClientState;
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

const PIN_COLORS = [
  '#f43f5e', // rose
  '#a855f7', // purple
  '#22d3ee', // cyan
  '#facc15', // yellow
  '#fb923c', // orange
  '#ec4899', // pink
  '#4ade80', // green
  '#60a5fa', // blue
];

// =========================================================================
// SVG-Halbkreis-Skala (Wavelength-Dial) mit farbigen Punktezonen & Markern
// =========================================================================
interface DialProps {
  leftLabel: string;
  rightLabel: string;
  target: number | null;
  needleValue: number | null;
  guesses: WavelengthGuessResult[];
  animatedReveal: boolean;
}

function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  value: number
): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(100, value));
  const angleRad = Math.PI * (1 - clamped / 100);
  return {
    x: cx + radius * Math.cos(angleRad),
    y: cy - radius * Math.sin(angleRad),
  };
}

function createArcSectorPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startVal: number,
  endVal: number
): string {
  const s = Math.max(0, Math.min(100, startVal));
  const e = Math.max(0, Math.min(100, endVal));
  if (e <= s) return '';

  const p1 = polarToCartesian(cx, cy, outerR, s);
  const p2 = polarToCartesian(cx, cy, outerR, e);
  const p3 = polarToCartesian(cx, cy, innerR, e);
  const p4 = polarToCartesian(cx, cy, innerR, s);
  const largeArc = e - s > 50 ? 1 : 0;

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function WavelengthDial({
  leftLabel,
  rightLabel,
  target,
  needleValue,
  guesses,
  animatedReveal,
}: DialProps) {
  const cx = 180;
  const cy = 182;
  const innerR = 64;
  const outerR = 148;

  const bgPath = createArcSectorPath(cx, cy, innerR, outerR, 0, 100);
  const zoneNear =
    target !== null
      ? createArcSectorPath(cx, cy, innerR, outerR, target - 18, target + 18)
      : '';
  const zoneClose =
    target !== null
      ? createArcSectorPath(cx, cy, innerR, outerR, target - 10, target + 10)
      : '';
  const zoneBullseye =
    target !== null
      ? createArcSectorPath(cx, cy, innerR, outerR, target - 4, target + 4)
      : '';

  const targetInner =
    target !== null ? polarToCartesian(cx, cy, innerR - 4, target) : null;
  const targetOuter =
    target !== null ? polarToCartesian(cx, cy, outerR + 6, target) : null;

  const needleTip =
    needleValue !== null
      ? polarToCartesian(cx, cy, outerR + 10, needleValue)
      : null;

  return (
    <div className="space-y-3">
      {/* Spektrum-Köpfe (Links <-> Rechts) */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-left">
          <p className="text-[10px] font-bold uppercase tracking-widest text-sky-400">
            0 · Links
          </p>
          <p className="mt-0.5 text-sm font-extrabold text-white sm:text-base">
            {leftLabel}
          </p>
        </div>
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-right">
          <p className="text-[10px] font-bold uppercase tracking-widest text-rose-400">
            Rechts · 100
          </p>
          <p className="mt-0.5 text-sm font-extrabold text-white sm:text-base">
            {rightLabel}
          </p>
        </div>
      </div>

      {/* Halbkreis-Anzeige */}
      <div className="relative mx-auto max-w-md pt-2">
        <svg viewBox="0 0 360 205" className="h-auto w-full overflow-visible">
          {/* Grundbogen */}
          <path
            d={bgPath}
            fill="#0f172a"
            stroke="#334155"
            strokeWidth="2"
          />

          {/* Skalenstriche (0, 25, 50, 75, 100) */}
          {[0, 25, 50, 75, 100].map((tick) => {
            const pA = polarToCartesian(cx, cy, innerR, tick);
            const pB = polarToCartesian(cx, cy, innerR + 10, tick);
            const pTxt = polarToCartesian(cx, cy, innerR - 16, tick);
            return (
              <g key={tick}>
                <line
                  x1={pA.x}
                  y1={pA.y}
                  x2={pB.x}
                  y2={pB.y}
                  stroke="#475569"
                  strokeWidth="1.5"
                />
                <text
                  x={pTxt.x}
                  y={pTxt.y + 3}
                  textAnchor="middle"
                  className="fill-slate-500 font-mono text-[10px] font-bold"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Zielzonen (nur sichtbar für Hinweisgeber oder im REVEAL) */}
          {target !== null && (
            <g
              className="transition-opacity duration-700"
              style={{ opacity: animatedReveal ? 1 : 0 }}
            >
              {zoneNear && <path d={zoneNear} fill="#f59e0b" fillOpacity="0.65" />}
              {zoneClose && <path d={zoneClose} fill="#38bdf8" fillOpacity="0.85" />}
              {zoneBullseye && (
                <path d={zoneBullseye} fill="#10b981" fillOpacity="0.98" />
              )}

              {targetInner && targetOuter && (
                <line
                  x1={targetInner.x}
                  y1={targetInner.y}
                  x2={targetOuter.x}
                  y2={targetOuter.y}
                  stroke="#ffffff"
                  strokeWidth="2.5"
                  strokeDasharray="4 3"
                />
              )}
            </g>
          )}

          {/* Live-Nadel beim Raten */}
          {needleTip && (
            <g>
              <line
                x1={cx}
                y1={cy}
                x2={needleTip.x}
                y2={needleTip.y}
                stroke="#818cf8"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle
                cx={needleTip.x}
                cy={needleTip.y}
                r="6"
                fill="#818cf8"
                stroke="#ffffff"
                strokeWidth="2"
              />
            </g>
          )}

          {/* Aufgedeckte Spieler-Tipps als Pins auf der Skala */}
          {guesses.map((g, idx) => {
            const color = PIN_COLORS[idx % PIN_COLORS.length];
            const pinPos = polarToCartesian(
              cx,
              cy,
              outerR + 8 + (idx % 2) * 10,
              animatedReveal ? g.guess : 50
            );
            const innerPt = polarToCartesian(
              cx,
              cy,
              innerR + 6,
              animatedReveal ? g.guess : 50
            );

            return (
              <g
                key={g.playerId}
                className="transition-all duration-700 ease-out"
                style={{ opacity: animatedReveal ? 1 : 0 }}
              >
                <line
                  x1={innerPt.x}
                  y1={innerPt.y}
                  x2={pinPos.x}
                  y2={pinPos.y}
                  stroke={color}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle
                  cx={pinPos.x}
                  cy={pinPos.y}
                  r="7"
                  fill={color}
                  stroke="#0f172a"
                  strokeWidth="2"
                />
              </g>
            );
          })}

          {/* Mittelpunkt-Knopf */}
          <circle
            cx={cx}
            cy={cy}
            r="12"
            fill="#1e293b"
            stroke="#64748b"
            strokeWidth="2.5"
          />
        </svg>

        {/* Ziel-Legende wenn target sichtbar */}
        {target !== null && (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              ±4 (+1000)
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-sky-300">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
              ±10 (+700)
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              ±18 (+400)
            </span>
            <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono font-bold text-white">
              Ziel: {target}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function WavelengthView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: WavelengthViewProps) {
  const [clueInput, setClueInput] = useState('');
  const [sliderValue, setSliderValue] = useState(50);
  const [hideTarget, setHideTarget] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [animatedReveal, setAnimatedReveal] = useState(true);

  const isHost = roomState.hostId === roomState.myPlayerId;

  // Zustand pro Runde/Phase zurücksetzen
  useEffect(() => {
    setClueInput('');
    setSliderValue(50);
    setHideTarget(false);
    setFeedbackError(null);
  }, [gameState.round]);

  // Sanfte Reveal-Animation triggern
  useEffect(() => {
    if (gameState.phase === 'REVEAL') {
      setAnimatedReveal(false);
      const t = setTimeout(() => setAnimatedReveal(true), 80);
      return () => clearTimeout(t);
    }
    setAnimatedReveal(true);
  }, [gameState.phase, gameState.round]);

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

  const handleStartGuessing = (e?: FormEvent) => {
    e?.preventDefault();
    setFeedbackError(null);

    onGameAction(
      'start_guessing',
      { clueText: gameState.isClueGiver ? clueInput.trim() : '' },
      (res) => {
        if (!res.ok) {
          setFeedbackError(res.error ?? 'Raten konnte nicht gestartet werden.');
        }
      }
    );
  };

  const handleSubmitGuess = () => {
    setFeedbackError(null);
    onGameAction('submit_guess', { value: sliderValue }, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Tipp konnte nicht gespeichert werden.');
      }
    });
  };

  const handleForceReveal = () => {
    setFeedbackError(null);
    onGameAction('force_reveal', {}, (res) => {
      if (!res.ok) {
        setFeedbackError(res.error ?? 'Auflösen fehlgeschlagen.');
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

  const shownTarget =
    gameState.phase === 'REVEAL' || gameState.phase === 'FINISHED'
      ? gameState.target
      : hideTarget
      ? null
      : gameState.target;

  const activeNeedle =
    gameState.phase === 'GUESS' && !gameState.isClueGiver
      ? gameState.hasGuessed
        ? gameState.myGuess
        : sliderValue
      : null;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-sky-300">
            <Radio className="h-3.5 w-3.5" />
            Wavelength
          </span>
          <span className="text-sm font-semibold text-slate-300">
            Runde {gameState.round} von {gameState.totalRounds}
          </span>
          <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-xs text-slate-400">
            Theme: {THEME_LABELS[gameState.settings.theme]}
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

      {/* Haupt-Skalen-Karte (in allen Phasen außer FINISHED) */}
      {gameState.phase !== 'FINISHED' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-xl">
          {/* Hinweisgeber-Info + Sichtschutz */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm">
              <Target className="h-4 w-4 text-sky-400" />
              <span className="text-slate-400">Hinweisgeber:</span>
              <span className="font-bold text-white">
                {gameState.clueGiverName}
                {gameState.isClueGiver && (
                  <span className="ml-1.5 text-xs font-semibold text-sky-300">
                    (Du)
                  </span>
                )}
              </span>
            </div>

            {gameState.isClueGiver && gameState.phase !== 'REVEAL' && (
              <button
                type="button"
                onClick={() => setHideTarget((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-300 transition hover:text-white"
              >
                {hideTarget ? (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span>Ziel anzeigen</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Ziel verbergen</span>
                  </>
                )}
              </button>
            )}
          </div>

          <WavelengthDial
            leftLabel={gameState.leftLabel}
            rightLabel={gameState.rightLabel}
            target={shownTarget}
            needleValue={activeNeedle}
            guesses={gameState.phase === 'REVEAL' ? gameState.guesses : []}
            animatedReveal={animatedReveal}
          />

          {/* Optional eingetippter Hinweis */}
          {gameState.clueText && gameState.phase !== 'CLUE' && (
            <div className="mt-4 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                Hinweis von {gameState.clueGiverName}
              </p>
              <p className="mt-0.5 text-lg font-black text-white">
                „{gameState.clueText}“
              </p>
            </div>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 1: CLUE (Hinweisgeber überlegt & sagt an)   */}
      {/* ================================================= */}
      {gameState.phase === 'CLUE' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
          {gameState.isClueGiver ? (
            <form onSubmit={handleStartGuessing} className="space-y-4">
              <div>
                <h3 className="text-lg font-extrabold text-white">
                  Du bist Hinweisgeber!
                </h3>
                <p className="mt-1 text-sm text-slate-400">
                  Überleg dir einen Begriff, der exakt zur grünen Zielzone (
                  <strong className="text-emerald-300">{gameState.target}</strong>
                  ) passt, und sag ihn im Discord-Call.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Optional: Kurzer Hinweis als Gedächtnisstütze
                </label>
                <input
                  type="text"
                  maxLength={60}
                  placeholder="Optional eintippen (z. B. Mikrowellen-Pizza)…"
                  value={clueInput}
                  onChange={(e) => setClueInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-500"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
              >
                <span>Hinweis gegeben → Raten starten</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <div className="space-y-4 py-2 text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-4 py-1.5 text-xs font-bold text-sky-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-sky-400" />
                <span>Warte auf Hinweis</span>
              </div>
              <p className="text-base font-semibold text-white">
                <span className="text-sky-300">{gameState.clueGiverName}</span>{' '}
                sieht die geheime Zielzone und überlegt sich gerade einen Hinweis…
              </p>
              <p className="text-xs text-slate-400">
                Sobald der Hinweis im Discord-Call gefallen ist, startet der
                Slider für euch.
              </p>

              {isHost && (
                <button
                  type="button"
                  onClick={() => handleStartGuessing()}
                  className="mt-2 inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:border-indigo-500 hover:bg-slate-700"
                >
                  <span>Host-Override: Hinweis gegeben → Raten starten</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 2: GUESS (Live-Slider für alle Ratenden)    */}
      {/* ================================================= */}
      {gameState.phase === 'GUESS' && (
        <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
          {gameState.isClueGiver ? (
            <div className="space-y-3 py-2 text-center">
              <h3 className="text-lg font-extrabold text-white">
                Dein Team rät gerade…
              </h3>
              <p className="text-sm text-slate-400">
                Psst im Call – keine Tipps mehr geben! Du bekommst +250 Punkte
                für jeden Spieler in der Punktezone (max. +1000).
              </p>
            </div>
          ) : !gameState.hasGuessed ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Deine Position auf dem Spektrum
                </span>
                <span className="rounded-lg bg-indigo-500/20 px-3 py-1 font-mono text-lg font-black text-indigo-300">
                  {sliderValue}
                </span>
              </div>

              {/* Touch- & Maus-freundlicher Slider */}
              <div className="space-y-2">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={sliderValue}
                  onChange={(e) => setSliderValue(Number(e.target.value))}
                  className="h-3 w-full cursor-pointer appearance-none rounded-full bg-gradient-to-r from-sky-500/60 via-slate-700 to-rose-500/60 accent-indigo-400"
                />
                <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                  <span>0 ({gameState.leftLabel})</span>
                  <span>50</span>
                  <span>({gameState.rightLabel}) 100</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSubmitGuess}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
              >
                <Send className="h-4 w-4" />
                <span>Tipp bei {sliderValue} einloggen</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-3 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-400" />
              <h3 className="text-lg font-bold text-white">
                Tipp bei {gameState.myGuess} eingeloggt!
              </h3>
              <p className="text-xs text-slate-400">
                Warte auf die anderen Spieler…
              </p>
            </div>
          )}

          {/* Status der Ratenden */}
          <div className="border-t border-slate-800 pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Eingeloggte Tipps
              </p>
              {isHost && (
                <button
                  type="button"
                  onClick={handleForceReveal}
                  className="text-xs font-semibold text-amber-300 underline-offset-2 hover:underline"
                >
                  Jetzt auflösen
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {gameState.expectedGuesserIds.map((pid) => {
                const player = roomState.players.find((p) => p.id === pid);
                const done = gameState.guessedPlayerIds.includes(pid);
                return (
                  <span
                    key={pid}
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
                    {player?.name ?? 'Spieler'}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 3: REVEAL (Auflösung + Punktezonen)         */}
      {/* ================================================= */}
      {gameState.phase === 'REVEAL' && (
        <div className="space-y-5">
          {/* Kompakte Balken-Übersicht für noch klareren Vergleich */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
            <h3 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              <span>Alle Tipps im Vergleich (Ziel: {gameState.target})</span>
            </h3>

            {gameState.guesses.length > 0 ? (
              <div className="space-y-2.5">
                {gameState.guesses.map((g, idx) => {
                  const color = PIN_COLORS[idx % PIN_COLORS.length];
                  const tierLabel =
                    g.diff <= 4
                      ? 'Volltreffer!'
                      : g.diff <= 10
                      ? 'Sehr nah'
                      : g.diff <= 18
                      ? 'Guter Bereich'
                      : 'Daneben';

                  return (
                    <div
                      key={g.playerId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        <span className="font-bold text-white">
                          {g.playerName}
                        </span>
                        <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs text-slate-300">
                          Tipp: {g.guess}
                        </span>
                        <span className="text-xs text-slate-500">
                          (Abstand {g.diff})
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">
                          {tierLabel}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-extrabold ${
                            g.points >= 1000
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : g.points >= 700
                              ? 'bg-sky-500/20 text-sky-300'
                              : g.points >= 400
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-slate-800 text-slate-500'
                          }`}
                        >
                          +{g.points}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                In dieser Runde wurde kein Tipp abgegeben.
              </p>
            )}

            {/* Hinweisgeber-Bonus */}
            <div className="mt-4 flex items-center justify-between rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm">
              <span className="font-semibold text-sky-200">
                Hinweisgeber-Bonus ({gameState.clueGiverName})
              </span>
              <span className="font-mono font-extrabold text-sky-300">
                +{gameState.clueGiverBonus} Pkt.
              </span>
            </div>
          </div>

          {/* Zwischenstand */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Zwischenstand (Wavelength)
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
                <span>
                  {gameState.round < gameState.totalRounds
                    ? 'Nächste Runde'
                    : 'Endergebnis anzeigen'}
                </span>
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
            <h2 className="text-2xl font-black text-white">
              Wavelength beendet!
            </h2>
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
