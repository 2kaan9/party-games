import { useState } from 'react';
import {
  Check,
  Copy,
  LogOut,
  StopCircle,
  Trophy,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ClientRoomState } from '../../../shared/types';

interface TopBarProps {
  roomState: ClientRoomState;
  connected: boolean;
  onLeave: () => void;
  onEndGame: () => void;
  onOpenRankings: () => void;
}

export function TopBar({
  roomState,
  connected,
  onLeave,
  onEndGame,
  onOpenRankings,
}: TopBarProps) {
  const [copied, setCopied] = useState(false);
  const isHost = roomState.hostId === roomState.myPlayerId;
  const isRanked = roomState.matchMode === 'ranked';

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
        isRanked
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
          <button
            type="button"
            onClick={onOpenRankings}
            title="Wettkampf-Rangliste öffnen"
            className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
          >
            <span>🏆</span>
            <span className="hidden sm:inline">Rangliste</span>
          </button>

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
    </header>
  );
}
