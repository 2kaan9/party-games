import { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  LogOut,
  Pause,
  Play,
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

export function TopBar({
  roomState,
  connected,
  onLeave,
  onEndGame,
  onOpenRankings,
  onTogglePause,
}: TopBarProps) {
  const [copied, setCopied] = useState(false);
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

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-[#232049]/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-3">
        {/* Links: Logo + kompakter Raumcode-Chip */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <span className="text-lg font-extrabold tracking-tight text-[#F8F6FF]">
            Party<span className="text-[#F58262]">Box</span>
          </span>

          <button
            type="button"
            onClick={handleCopyCode}
            title="Raum-Code kopieren"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 py-1.5 font-mono text-xs font-bold tracking-widest text-[#F8F6FF] transition hover:border-white/25 hover:bg-white/12 sm:text-sm"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connected ? 'bg-[#54C6BE]' : 'bg-[#F5C963]'
              }`}
              title={connected ? 'Verbunden' : 'Verbinde neu...'}
            />
            <span>{roomState.roomCode}</span>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#54C6BE]" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#C5C0E0]" />
            )}
          </button>

          {!connected && (
            <span className="hidden items-center gap-1 text-xs font-medium text-[#F5C963] sm:inline-flex">
              <WifiOff className="h-3.5 w-3.5" />
              <span>Verbinde neu&hellip;</span>
            </span>
          )}

          {isSpectator && (
            <span className="hidden items-center gap-1 rounded-full border border-[#54C6BE]/30 bg-[#54C6BE]/15 px-2.5 py-1 text-[11px] font-semibold text-[#9BE8E2] md:inline-flex">
              <Eye className="h-3 w-3" />
              <span>Zuschauer</span>
            </span>
          )}
        </div>

        {/* Rechts: Dezente, einheitliche Aktions-Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <SoloWarmupButton variant="topbar" />

          <button
            type="button"
            onClick={onOpenRankings}
            title={'Wettkampf-Rangliste \u00f6ffnen'}
            className="nb-btn nb-btn-dark px-3 py-1.5 text-xs"
          >
            <Trophy className="h-3.5 w-3.5 text-[#F5C963]" />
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
                  <Pause className="h-3.5 w-3.5 text-[#64B5F6]" />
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
              <StopCircle className="h-3.5 w-3.5 text-[#F5C963]" />
              <span className="hidden sm:inline">Lobby</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLeave}
            title="Raum verlassen"
            className="nb-btn nb-btn-dark px-3 py-1.5 text-xs hover:border-[#F58262]/45 hover:text-[#FFD3C6]"
          >
            <LogOut className="h-3.5 w-3.5 text-[#F58262]" />
            <span className="hidden md:inline">Verlassen</span>
          </button>
        </div>
      </div>

      {/* Sanftes Pause-Banner */}
      {isPaused && roomState.activeGameId && (
        <div className="border-t border-[#F5C963]/30 bg-[#F5C963]/15 px-4 py-2.5 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#F8F6FF] sm:text-sm">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#F5C963]">
                <Pause className="h-4 w-4" />
                <span>Pause durch Host</span>
              </span>
              {frozenSeconds !== null && (
                <span className="rounded-full border border-white/15 bg-black/20 px-2.5 py-0.5 font-mono text-xs text-[#F8F6FF]">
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
