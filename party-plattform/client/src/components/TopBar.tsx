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
  Wifi,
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
  const isRanked = roomState.matchMode === 'ranked';
  const isPaused = Boolean(roomState.isPaused);

  const myPlayer = roomState.players.find((p) => p.id === roomState.myPlayerId);
  const isSpectator = Boolean(myPlayer?.isSpectator);
  const spectatorCount = roomState.players.filter(
    (p) => p.connected && p.isSpectator
  ).length;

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
    <header
      className={`sticky top-0 z-20 border-b-[3px] bg-[#0b0d12]/95 backdrop-blur-sm ${
        isPaused
          ? 'border-[#fbbf24]'
          : isRanked
          ? 'border-[#fbbf24]'
          : 'border-[#33405c]'
      }`}
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
        {/* Linke Gruppe: Logo, Raum-Code & kompakte Status-Badges */}
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2.5">
          <span className="inline-flex items-center text-base font-black tracking-tight text-white sm:text-lg">
            <span>Party</span>
            <span className="ml-1 rounded-md border-2 border-black bg-[#d4ff2a] px-1.5 py-0.5 text-xs font-black uppercase tracking-wider text-[#0b0d12] shadow-[2px_2px_0_#000] sm:text-sm">
              Box
            </span>
          </span>

          <button
            type="button"
            onClick={handleCopyCode}
            title="Raum-Code kopieren"
            className="nb-btn nb-btn-dark px-2.5 py-1 font-mono text-xs font-black tracking-widest text-[#22d3ee] sm:px-3 sm:text-sm"
          >
            <span>{roomState.roomCode}</span>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#d4ff2a]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>

          {isRanked && (
            <span className="nb-badge nb-badge-amber">
              <Trophy className="h-3 w-3" />
              <span className="hidden md:inline">Wettkampf</span>
            </span>
          )}

          {isSpectator ? (
            <span className="nb-badge nb-badge-cyan">
              <Eye className="h-3 w-3" />
              <span>Zuschauer</span>
            </span>
          ) : (
            spectatorCount > 0 && (
              <span
                title={`${spectatorCount} Zuschauer im Raum`}
                className="nb-badge nb-badge-cyan"
              >
                <Eye className="h-3 w-3" />
                <span>{spectatorCount}</span>
              </span>
            )
          )}

          <span
            title={connected ? 'Verbunden' : 'Verbinde neu...'}
            className={`nb-badge ${
              connected ? 'nb-badge-lime' : 'nb-badge-amber'
            }`}
          >
            {connected ? (
              <Wifi className="h-3 w-3" />
            ) : (
              <WifiOff className="h-3 w-3" />
            )}
            <span className="hidden lg:inline">
              {connected ? 'Live' : 'Reconnect'}
            </span>
          </span>
        </div>

        {/* Rechte Gruppe: Einheitliche Neo-Brutalism Aktions-Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="nb-topbar-warmup">
            <SoloWarmupButton />
          </div>
          <button
            type="button"
            onClick={onOpenRankings}
            title={'Wettkampf-Rangliste \u00f6ffnen'}
            className="nb-btn nb-btn-amber px-2.5 py-1.5 text-xs sm:px-3"
          >
            <Trophy className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Ranking</span>
          </button>

          {isHost && canPause && (
            <button
              type="button"
              onClick={onTogglePause}
              className={`nb-btn px-2.5 py-1.5 text-xs sm:px-3 ${
                isPaused ? 'nb-btn-lime' : 'nb-btn-cyan'
              }`}
            >
              {isPaused ? (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Weiter</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" />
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
              className="nb-btn nb-btn-dark px-2.5 py-1.5 text-xs sm:px-3"
            >
              <StopCircle className="h-3.5 w-3.5 text-[#fbbf24]" />
              <span className="hidden sm:inline">Lobby</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLeave}
            title="Raum verlassen"
            className="nb-btn nb-btn-dark px-2.5 py-1.5 text-xs hover:border-[#ff4d8d] sm:px-3"
          >
            <LogOut className="h-3.5 w-3.5 text-[#ff4d8d]" />
            <span className="hidden md:inline">Verlassen</span>
          </button>
        </div>
      </div>

      {/* Klares Pause-Banner im Neo-Brutalism-Kontrast */}
      {isPaused && roomState.activeGameId && (
        <div className="border-t-2 border-black bg-[#fbbf24] px-3 py-2 text-[#0b0d12] sm:px-4">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 text-xs font-black sm:text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 uppercase tracking-wide">
                <Pause className="h-4 w-4" />
                <span>Pause durch Host</span>
              </span>
              {frozenSeconds !== null && (
                <span className="nb-badge nb-badge-dark font-mono text-[11px]">
                  Timer eingefroren bei {frozenSeconds}s
                </span>
              )}
            </div>

            {isHost && (
              <button
                type="button"
                onClick={onTogglePause}
                className="nb-btn nb-btn-lime px-3 py-1 text-xs"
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
