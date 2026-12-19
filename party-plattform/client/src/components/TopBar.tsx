import { CSSProperties, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  LogOut,
  Pause,
  Play,
  Sparkles,
  StopCircle,
  Trophy,
  WifiOff,
} from 'lucide-react';
import { ClientRoomState } from '../../../shared/types';
import { SoloWarmupButton } from '../solo/SoloWarmupModal';

interface TopBarProps {
  roomState: ClientRoomState;
  connected: boolean;
  onLeave: () => void;
  onEndGame: () => void;
  onOpenRankings: () => void;
  onTogglePause: () => void;
}

interface ConfettiParticle {
  id: number;
  tx: number;
  ty: number;
  rot: number;
  color: string;
  size: number;
  delayMs: number;
}

const EASTER_EGG_MESSAGES = [
  'Alle Augen auf den Host!',
  'Die Zeitlinie bleibt stabil.',
  'N\u00e4chstes Tor z\u00e4hlt doppelt.',
  'Neue Runde, neues Gl\u00fcck!',
  'Konstellation schaut zu.',
  'Bonus-Aura aktiviert.',
];

const CONFETTI_COLORS = [
  '#FF6B57',
  '#FACC15',
  '#2DD4BF',
  '#38BDF8',
  '#8B5CF6',
  '#F472B6',
  '#4ADE80',
];

function createConfettiBurst(seed: number): ConfettiParticle[] {
  const count = 18;
  const particles: ConfettiParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const distance = 42 + Math.random() * 58;
    particles.push({
      id: seed * 100 + i,
      tx: Math.round(Math.cos(angle) * distance),
      ty: Math.round(Math.sin(angle) * distance - 18),
      rot: Math.round((Math.random() - 0.5) * 520),
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      size: 6 + Math.floor(Math.random() * 5),
      delayMs: Math.floor(Math.random() * 90),
    });
  }
  return particles;
}

export function TopBar({
  roomState,
  connected,
  onLeave,
  onEndGame,
  onOpenRankings,
  onTogglePause,
}: TopBarProps) {
  const [copied, setCopied] = useState(false);
  const [confetti, setConfetti] = useState<ConfettiParticle[]>([]);
  const [easterToast, setEasterToast] = useState<{
    id: number;
    text: string;
  } | null>(null);

  const logoClicksRef = useRef<number>(0);
  const lastMsgIdxRef = useRef<number>(-1);
  const clickResetTimerRef = useRef<number | null>(null);
  const confettiTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (clickResetTimerRef.current !== null) {
        window.clearTimeout(clickResetTimerRef.current);
      }
      if (confettiTimerRef.current !== null) {
        window.clearTimeout(confettiTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const isHost = roomState.hostId === roomState.myPlayerId;
  const isPaused = Boolean(roomState.isPaused);

  const myPlayer = roomState.players.find((p) => p.id === roomState.myPlayerId);
  const isSpectator = Boolean(myPlayer?.isSpectator);

  const currentPhase = (roomState.gameState as { phase?: string } | null)?.phase;
  const isTerminalPhase =
    currentPhase === 'RESULT' || currentPhase === 'FINISHED';
  const canPause = Boolean(roomState.activeGameId) && !isTerminalPhase;

  const frozenSeconds =
    typeof roomState.pausedRemainingMs === 'number' &&
    roomState.pausedRemainingMs > 0
      ? Math.ceil(roomState.pausedRemainingMs / 1000)
      : null;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomState.roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignorieren, Code bleibt gut lesbar sichtbar
    }
  };

  const handleLogoClick = () => {
    if (clickResetTimerRef.current !== null) {
      window.clearTimeout(clickResetTimerRef.current);
    }

    const nextCount = logoClicksRef.current + 1;
    logoClicksRef.current = nextCount;

    if (nextCount >= 5) {
      logoClicksRef.current = 0;

      const burstId = Date.now();
      setConfetti(createConfettiBurst(burstId));

      let msgIdx = Math.floor(Math.random() * EASTER_EGG_MESSAGES.length);
      if (msgIdx === lastMsgIdxRef.current) {
        msgIdx = (msgIdx + 1) % EASTER_EGG_MESSAGES.length;
      }
      lastMsgIdxRef.current = msgIdx;
      setEasterToast({ id: burstId, text: EASTER_EGG_MESSAGES[msgIdx] });

      if (confettiTimerRef.current !== null) {
        window.clearTimeout(confettiTimerRef.current);
      }
      confettiTimerRef.current = window.setTimeout(() => {
        setConfetti([]);
      }, 1550);

      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setEasterToast(null);
      }, 2800);
      return;
    }

    clickResetTimerRef.current = window.setTimeout(() => {
      logoClicksRef.current = 0;
    }, 2000);
  };

  return (
    <header className="sticky top-0 z-20 border-b-2 border-slate-200/90 bg-white/95 shadow-sm backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5">
        {/* Links: PartyBox-Logo (mit 5x-Easter-Egg) + Raumcode-Chip */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="relative">
            <button
              type="button"
              onClick={handleLogoClick}
              className="font-display inline-flex cursor-pointer select-none items-center gap-1 rounded-xl px-1 py-0.5 text-xl font-bold tracking-tight text-slate-800 transition hover:scale-[1.03] active:scale-[0.97]"
            >
              <span>Party</span>
              <span className="rounded-lg bg-[#FF6B57] px-1.5 py-0.5 text-base font-bold text-white shadow-sm">
                Box
              </span>
            </button>

            {/* CSS-Konfetti (pointer-events-none) */}
            {confetti.length > 0 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-visible"
              >
                {confetti.map((piece) => {
                  const style = {
                    '--tx': `${piece.tx}px`,
                    '--ty': `${piece.ty}px`,
                    '--rot': `${piece.rot}deg`,
                    '--size': `${piece.size}px`,
                    backgroundColor: piece.color,
                    animationDelay: `${piece.delayMs}ms`,
                  } as CSSProperties;
                  return (
                    <span
                      key={piece.id}
                      style={style}
                      className="party-confetti-piece"
                    />
                  );
                })}
              </div>
            )}

            {/* Freundliche Easter-Egg Toast-Pill */}
            {easterToast && (
              <div
                key={easterToast.id}
                role="status"
                className="party-toast-pop pointer-events-none absolute top-full left-0 z-30 mt-2 flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-amber-300 bg-amber-50 px-3 py-1 text-xs font-extrabold text-slate-800 shadow-lg"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                <span>{easterToast.text}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopyCode}
            title="Raum-Code kopieren"
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border-2 border-sky-200 bg-sky-50 px-3 py-1 font-mono text-xs font-extrabold tracking-widest text-slate-800 transition hover:border-sky-300 hover:bg-sky-100 sm:text-sm"
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                connected ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
              title={connected ? 'Verbunden' : 'Verbinde neu...'}
            />
            <span>{roomState.roomCode}</span>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-500" />
            )}
          </button>

          {!connected && (
            <span className="hidden items-center gap-1 text-xs font-bold text-amber-700 sm:inline-flex">
              <WifiOff className="h-3.5 w-3.5" />
              <span>Verbinde neu&hellip;</span>
            </span>
          )}

          {isSpectator && (
            <span className="nb-badge nb-badge-cyan hidden md:inline-flex">
              <Eye className="h-3 w-3" />
              <span>Zuschauer</span>
            </span>
          )}
        </div>

        {/* Rechts: Freundliche, taktile Aktions-Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <SoloWarmupButton variant="topbar" />

          <button
            type="button"
            onClick={onOpenRankings}
            title={'Wettkampf-Rangliste \u00f6ffnen'}
            className="nb-btn nb-btn-dark px-3 py-1.5 text-xs"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            <span className="hidden sm:inline">Ranking</span>
          </button>

          {isHost && canPause && (
            <button
              type="button"
              onClick={onTogglePause}
              className={`nb-btn px-3 py-1.5 text-xs ${
                isPaused ? 'nb-btn-cyan' : 'nb-btn-dark'
              }`}
            >
              {isPaused ? (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Weiter</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5 text-sky-600" />
                  <span className="hidden sm:inline">Pause</span>
                </>
              )}
            </button>
          )}

          {isHost && roomState.activeGameId && (
            <button
              type="button"
              onClick={onEndGame}
              title="Spiel beenden und zur Lobby"
              className="nb-btn nb-btn-dark px-3 py-1.5 text-xs"
            >
              <StopCircle className="h-3.5 w-3.5 text-amber-600" />
              <span className="hidden sm:inline">Lobby</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLeave}
            title="Raum verlassen"
            className="nb-btn nb-btn-dark px-3 py-1.5 text-xs hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-3.5 w-3.5 text-rose-500" />
            <span className="hidden md:inline">Verlassen</span>
          </button>
        </div>
      </div>

      {/* Froehliches Pause-Banner */}
      {isPaused && roomState.activeGameId && (
        <div className="border-t-2 border-amber-300 bg-amber-100 px-4 py-2.5">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-900 sm:text-sm">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-amber-800">
                <Pause className="h-4 w-4" />
                <span>Pause durch Host</span>
              </span>
              {frozenSeconds !== null && (
                <span className="rounded-full border border-amber-300 bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-slate-800">
                  Timer eingefroren bei {frozenSeconds}s
                </span>
              )}
            </div>

            {isHost && (
              <button
                type="button"
                onClick={onTogglePause}
                className="nb-btn nb-btn-cyan px-3.5 py-1.5 text-xs"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Spiel fortsetzen</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
