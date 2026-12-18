import { useState } from 'react';
import { Check, Copy, LogOut, StopCircle, Wifi, WifiOff } from 'lucide-react';
import { ClientRoomState } from '../../../shared/types';

interface TopBarProps {
  roomState: ClientRoomState;
  connected: boolean;
  onLeave: () => void;
  onEndGame: () => void;
}

export function TopBar({ roomState, connected, onLeave, onEndGame }: TopBarProps) {
  const [copied, setCopied] = useState(false);
  const isHost = roomState.hostId === roomState.myPlayerId;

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
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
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
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          </button>

          <span
            className={`flex items-center gap-1 text-xs font-medium ${
              connected ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{connected ? 'Verbunden' : 'Verbinde neu…'}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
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