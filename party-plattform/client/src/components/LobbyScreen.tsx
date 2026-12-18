import { Crown, Lock, Play, RotateCcw, Trophy, Users } from 'lucide-react';
import { ClientRoomState, GameId } from '../../../shared/types';

interface LobbyScreenProps {
  roomState: ClientRoomState;
  error: string | null;
  onStartGame: (gameId: GameId) => void;
  onResetScores: () => void;
}

export function LobbyScreen({
  roomState,
  error,
  onStartGame,
  onResetScores,
}: LobbyScreenProps) {
  const isHost = roomState.hostId === roomState.myPlayerId;
  const connectedCount = roomState.players.filter((p) => p.connected).length;
  const sortedPlayers = [...roomState.players].sort((a, b) => b.score - a.score);
  const hasAnyScore = roomState.players.some((p) => p.score > 0);

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      {error && (
        <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Linke Spalte: Spielerliste & Globales Scoreboard */}
        <section className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-indigo-400" />
                <h2 className="font-bold text-white">
                  Spieler ({roomState.players.length}/8)
                </h2>
              </div>

              {isHost && hasAnyScore && (
                <button
                  onClick={onResetScores}
                  title="Gesamtpunkte auf 0 setzen"
                  className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-amber-500/50 hover:text-amber-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <ul className="space-y-2.5">
              {sortedPlayers.map((player, idx) => {
                const isMe = player.id === roomState.myPlayerId;
                return (
                  <li
                    key={player.id}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                      isMe
                        ? 'border-indigo-500/50 bg-indigo-500/10'
                        : 'border-slate-800 bg-slate-950/70'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                          player.connected ? 'bg-emerald-400' : 'bg-slate-600'
                        }`}
                        title={player.connected ? 'Online' : 'Offline (wartet auf Reconnect)'}
                      />
                      <span className="truncate font-semibold text-white">
                        {player.name}
                        {isMe && (
                          <span className="ml-1.5 text-xs font-normal text-indigo-300">
                            (Du)
                          </span>
                        )}
                      </span>
                      {player.isHost && (
                        <span
                          title="Raum-Host"
                          className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-bold text-amber-300"
                        >
                          <Crown className="h-3 w-3" />
                          Host
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 pl-2 font-mono text-sm font-bold text-slate-200">
                      {idx === 0 && player.score > 0 && (
                        <Trophy className="h-3.5 w-3.5 text-amber-400" />
                      )}
                      <span>{player.score}</span>
                    </div>
                  </li>
                );
              })}
            </ul>

            <p className="mt-4 text-xs text-slate-500">
              Teile den Code <span className="font-mono font-bold text-slate-300">{roomState.roomCode}</span> im Discord-Call. Punkte werden über alle Minispiele gesammelt.
            </p>
          </div>
        </section>

        {/* Rechte Spalte: Spielauswahl (nur für Host startbar) */}
        <section className="lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold text-white">Minispiel wählen</h2>
              <p className="text-sm text-slate-400">
                {isHost
                  ? 'Du bist der Host. Wähle das nächste Spiel für deine Gruppe.'
                  : 'Warte darauf, dass der Host ein Minispiel startet…'}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {roomState.availableGames.map((game) => {
              const enoughPlayers = connectedCount >= game.minPlayers;
              const canStart = isHost && game.implemented && enoughPlayers;

              return (
                <div
                  key={game.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                    game.implemented
                      ? 'border-slate-700 bg-slate-900/90 hover:border-indigo-500/60'
                      : 'border-slate-800/70 bg-slate-900/40 opacity-60'
                  }`}
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-white">{game.name}</h3>
                      {game.implemented ? (
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                          Bereit
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-400">
                          <Lock className="h-3 w-3" />
                          Folgt
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-400">{game.tagline}</p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
                    <span className="text-xs text-slate-500">
                      Ab {game.minPlayers} Spielern (ideal 4–8)
                    </span>

                    {isHost ? (
                      <button
                        disabled={!canStart}
                        onClick={() => onStartGame(game.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>
                          {!game.implemented
                            ? 'Bald verfügbar'
                            : !enoughPlayers
                            ? `Min. ${game.minPlayers} Spieler`
                            : 'Starten'}
                        </span>
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-slate-500">
                        {game.implemented ? 'Host startet' : 'In Arbeit'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}