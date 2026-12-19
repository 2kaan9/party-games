import { FormEvent, useEffect, useState } from 'react';
import { DoorOpen, Link2, PlusCircle, Sparkles } from 'lucide-react';

interface HomeScreenProps {
  initialName: string;
  initialRoomCode?: string;
  connected: boolean;
  error: string | null;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
}

export function HomeScreen({
  initialName,
  initialRoomCode = '',
  connected,
  error,
  onCreateRoom,
  onJoinRoom,
}: HomeScreenProps) {
  const normalizedInvite = initialRoomCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);

  const [name, setName] = useState(initialName);
  const [roomCode, setRoomCode] = useState(normalizedInvite);

  useEffect(() => {
    if (normalizedInvite.length === 4) {
      setRoomCode(normalizedInvite);
    }
  }, [normalizedInvite]);

  const isInvited = normalizedInvite.length === 4;

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || roomCode.trim().length !== 4) return;
    onJoinRoom(roomCode.trim().toUpperCase(), name.trim());
  };

  return (
    <div className="nb-home-shell flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Bis zu 10 Spieler · Direkt im Browser</span>
          </div>
          <h1 className="nb-hero-title text-4xl font-black tracking-tight text-white">
            Party<span className="text-indigo-400">Box</span>
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Erstelle eine Lobby oder tritt per 4-stelligem Raum-Code bei.
          </p>
        </div>

        <div className="nb-badge nb-badge-cyan nb-invite-box rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl">
          {isInvited && (
            <div className="nb-badge nb-badge-cyan nb-invite-box mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-sm text-emerald-200">
              <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Du wurdest in Raum{' '}
                <strong className="font-mono tracking-widest text-white">
                  {normalizedInvite}
                </strong>{' '}
                eingeladen – Name eingeben &amp; beitreten.
              </span>
            </div>
          )}

          {!connected && (
            <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300">
              Verbindung zum Spielserver wird hergestellt… Läuft der Backend-Server auf Port 3001?
            </div>
          )}

          {error && (
            <div className="nb-badge nb-badge-coral nb-alert-box mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
              {error}
            </div>
          )}

          <div className="space-y-5">
            <div>
              <label
                htmlFor="player-name"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400"
              >
                Dein Spielername
              </label>
              <input
                id="player-name"
                type="text"
                autoFocus={isInvited}
                maxLength={18}
                placeholder="z. B. Kaan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === 'Enter' &&
                    connected &&
                    name.trim().length >= 2 &&
                    roomCode.trim().length === 4
                  ) {
                    e.preventDefault();
                    onJoinRoom(roomCode.trim().toUpperCase(), name.trim());
                  }
                }}
                className="nb-input w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-base text-white placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25"
              />
            </div>

            {isInvited ? (
              <>
                <form onSubmit={handleJoinSubmit} className="space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={4}
                      placeholder="CODE"
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                      className="nb-input w-32 rounded-xl border border-emerald-500/50 bg-slate-950 px-3 py-3 text-center font-mono text-lg font-bold tracking-widest text-white placeholder-slate-600 uppercase outline-none transition focus:border-emerald-400"
                    />
                    <button
                      type="submit"
                      disabled={
                        !connected ||
                        name.trim().length < 2 ||
                        roomCode.trim().length !== 4
                      }
                      className="nb-btn nb-btn-cyan flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <DoorOpen className="h-4 w-4" />
                      <span>Raum beitreten</span>
                    </button>
                  </div>
                </form>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-800" />
                  <span className="mx-3 text-xs font-medium uppercase tracking-wider text-slate-500">
                    oder eigenen Raum starten
                  </span>
                  <div className="flex-grow border-t border-slate-800" />
                </div>

                <button
                  type="button"
                  disabled={!connected || name.trim().length < 2}
                  onClick={() => onCreateRoom(name.trim())}
                  className="nb-btn nb-btn-dark flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-bold text-white transition hover:border-indigo-500/60 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <PlusCircle className="h-5 w-5" />
                  <span>Neuen Raum erstellen</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!connected || name.trim().length < 2}
                  onClick={() => onCreateRoom(name.trim())}
                  className="nb-btn nb-btn-lime flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <PlusCircle className="h-5 w-5" />
                  <span>Neuen Raum erstellen</span>
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-800" />
                  <span className="mx-3 text-xs font-medium uppercase tracking-wider text-slate-500">
                    oder beitreten
                  </span>
                  <div className="flex-grow border-t border-slate-800" />
                </div>

                <form onSubmit={handleJoinSubmit} className="flex gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    placeholder="CODE"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    className="nb-input w-32 rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-center font-mono text-lg font-bold tracking-widest text-white placeholder-slate-600 uppercase outline-none transition focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={
                      !connected ||
                      name.trim().length < 2 ||
                      roomCode.trim().length !== 4
                    }
                    className="nb-btn nb-btn-lime flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-bold text-white transition hover:border-indigo-500/60 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <DoorOpen className="h-4 w-4" />
                    <span>Beitreten</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

