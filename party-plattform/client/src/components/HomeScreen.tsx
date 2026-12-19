import { FormEvent, useEffect, useState } from 'react';
import { DoorOpen, Link2, PlusCircle, Sparkles } from 'lucide-react';
import { SoloWarmupButton } from '../solo/SoloWarmupModal';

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
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3.5 py-1 text-xs font-semibold text-[#C5C0E0] backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-[#F5C963]" />
            <span>Bis zu 10 Spieler &middot; Direkt im Browser</span>
          </div>

          <h1 className="text-4xl font-black tracking-tight text-[#F8F6FF] sm:text-5xl">
            Party<span className="text-[#F58262]">Box</span>
          </h1>
          <p className="mt-2.5 text-sm text-[#C5C0E0]">
            Erstelle eine gem&uuml;tliche Lobby oder tritt per 4-stelligem
            Raum-Code bei.
          </p>
        </div>

        <div className="nb-card rounded-2xl p-6 sm:p-7">
          {isInvited && (
            <div className="nb-invite-box mb-4 flex items-start gap-2.5 text-sm">
              <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-[#54C6BE]" />
              <span>
                Du wurdest in Raum{' '}
                <strong className="font-mono tracking-widest text-[#F8F6FF]">
                  {normalizedInvite}
                </strong>{' '}
                eingeladen &ndash; Name eingeben &amp; beitreten.
              </span>
            </div>
          )}

          {!connected && (
            <div className="mb-4 rounded-xl border border-[#F5C963]/35 bg-[#F5C963]/12 px-4 py-2.5 text-xs text-[#FAE19E]">
              Verbindung zum Spielserver wird hergestellt&hellip; L&auml;uft der
              Backend-Server auf Port 3001?
            </div>
          )}

          {error && (
            <div className="nb-alert-box mb-4 text-sm font-medium">
              {error}
            </div>
          )}

          <div className="space-y-5">
            <div>
              <label
                htmlFor="player-name"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#C5C0E0]"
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
                className="nb-input py-3 text-base"
              />
            </div>

            {isInvited ? (
              <>
                <form onSubmit={handleJoinSubmit} className="space-y-3">
                  <div className="flex gap-2.5">
                    <input
                      type="text"
                      maxLength={4}
                      placeholder="CODE"
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                      className="nb-input w-28 py-3 text-center font-mono text-lg font-bold tracking-widest uppercase sm:w-32"
                    />
                    <button
                      type="submit"
                      disabled={
                        !connected ||
                        name.trim().length < 2 ||
                        roomCode.trim().length !== 4
                      }
                      className="nb-btn nb-btn-coral flex-1 py-3 text-sm"
                    >
                      <DoorOpen className="h-4 w-4" />
                      <span>Raum beitreten</span>
                    </button>
                  </div>
                </form>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-white/12" />
                  <span className="mx-3 text-xs font-medium text-[#C5C0E0]/75">
                    oder eigenen Raum starten
                  </span>
                  <div className="flex-grow border-t border-white/12" />
                </div>

                <button
                  type="button"
                  disabled={!connected || name.trim().length < 2}
                  onClick={() => onCreateRoom(name.trim())}
                  className="nb-btn nb-btn-dark w-full py-3 text-sm"
                >
                  <PlusCircle className="h-4 w-4 text-[#54C6BE]" />
                  <span>Neuen Raum erstellen</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!connected || name.trim().length < 2}
                  onClick={() => onCreateRoom(name.trim())}
                  className="nb-btn nb-btn-coral w-full py-3.5 text-sm font-extrabold"
                >
                  <PlusCircle className="h-5 w-5" />
                  <span>Neuen Raum erstellen</span>
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-white/12" />
                  <span className="mx-3 text-xs font-medium text-[#C5C0E0]/75">
                    oder per Code beitreten
                  </span>
                  <div className="flex-grow border-t border-white/12" />
                </div>

                <form onSubmit={handleJoinSubmit} className="flex gap-2.5">
                  <input
                    type="text"
                    maxLength={4}
                    placeholder="CODE"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    className="nb-input w-28 py-3 text-center font-mono text-lg font-bold tracking-widest uppercase sm:w-32"
                  />
                  <button
                    type="submit"
                    disabled={
                      !connected ||
                      name.trim().length < 2 ||
                      roomCode.trim().length !== 4
                    }
                    className="nb-btn nb-btn-cyan flex-1 py-3 text-sm font-extrabold"
                  >
                    <DoorOpen className="h-4 w-4" />
                    <span>Beitreten</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-center">
          <SoloWarmupButton variant="floating" />
        </div>
      </div>
    </main>
  );
}
