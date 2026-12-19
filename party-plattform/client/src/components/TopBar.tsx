import { useState } from 'react';
import {
  Check,
  Copy,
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
      className={`sticky top-0 z-20 border-b backdrop-blur ${
        isPaused
          ? 'border-amber-400/60 bg-slate-950/95'
          : isRanked
          ? 'border-amber-500/40 bg-slate-950/95'
          : 'border-slate-800 bg-slate-950/90'
      }`}
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-lg font-extrabold tracking-tight text-white">
            Party<span className="text-indigo-400">Box</span>
          </span>

          <button
            onClick={handleCopyCode}
            title="Raum-Code kopieren"
            className="flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1 font-mono text-sm font-bold tracking-widest text-indigo-300 transition hover:bg-indigo-500/25"
          >
            <span>{roomState.roomCode}</span>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>

          {isRanked && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
              <Trophy className="h-3 w-3" />
              <span>Wettkampf</span>
            </span>
          )}

          {isSpectator ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-sky-300">
              <span>👁</span>
              <span>Zuschauer</span>
            </span>
          ) : (
            spectatorCount > 0 && (
              <span
                title={`${spectatorCount} Zuschauer im Raum`}
                className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-bold text-sky-300"
              >
                <span>👁</span>
                <span>{spectatorCount}</span>
              </span>
            )
          )}

          <span
            className={`flex items-center gap-1 text-xs font-medium ${
              connected ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {connected ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {connected ? 'Verbunden' : 'Verbinde neu…'}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <SoloWarmupButton />

          <button
            type="button"
            onClick={onOpenRankings}
            title="Wettkampf-Rangliste öffnen"
            className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
          >
            <span>🏆</span>
            <span className="hidden sm:inline">Rangliste</span>
          </button>

          {isHost && canPause && (
            <button
              type="button"
              onClick={onTogglePause}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                isPaused
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                  : 'border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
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
                  <span>Pause</span>
                </>
              )}
            </button>
          )}

          {isHost && roomState.activeGameId && (
            <button
              onClick={onEndGame}
              className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
            >
              <StopCircle className="h-4 w-4" />
              <span>Zur Lobby</span>
            </button>
          )}

          <button
            onClick={onLeave}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
            <span>Verlassen</span>
          </button>
        </div>
      </div>

      {/* Klares Pause-Banner für alle Spieler */}
      {isPaused && roomState.activeGameId && (
        <div className="border-t border-amber-500/40 bg-amber-500/20 px-4 py-2.5">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-amber-100 sm:text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span>⏸ Pause durch Host</span>
              {frozenSeconds !== null && (
                <span className="rounded-md bg-slate-950/60 px-2 py-0.5 font-mono text-xs text-amber-300">
                  Timer eingefroren bei {frozenSeconds}s
                </span>
              )}
            </div>

            {isHost && (
              <button
                type="button"
                onClick={onTogglePause}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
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

