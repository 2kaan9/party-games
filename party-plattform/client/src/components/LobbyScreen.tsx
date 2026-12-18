import {
  Crown,
  Lock,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  Users,
} from 'lucide-react';
import {
  ChameleonSettings,
  ChameleonTheme,
  ClientRoomState,
  GameId,
  QuestionImposterSettings,
  WavelengthSettings,
} from '../../../shared/types';

interface LobbyScreenProps {
  roomState: ClientRoomState;
  error: string | null;
  onStartGame: (gameId: GameId) => void;
  onResetScores: () => void;
  onUpdateChameleonSettings: (partial: Partial<ChameleonSettings>) => void;
  onUpdateQuestionImposterSettings: (
    partial: Partial<QuestionImposterSettings>
  ) => void;
  onUpdateWavelengthSettings: (partial: Partial<WavelengthSettings>) => void;
}

const THEME_OPTIONS: { value: ChameleonTheme; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'anime', label: 'Anime' },
  { value: 'gemischt', label: 'Gemischt' },
];

const WAVELENGTH_ROUND_OPTIONS = [4, 6, 8, 10];

export function LobbyScreen({
  roomState,
  error,
  onStartGame,
  onResetScores,
  onUpdateChameleonSettings,
  onUpdateQuestionImposterSettings,
  onUpdateWavelengthSettings,
}: LobbyScreenProps) {
  const isHost = roomState.hostId === roomState.myPlayerId;
  const connectedCount = roomState.players.filter((p) => p.connected).length;
  const sortedPlayers = [...roomState.players].sort((a, b) => b.score - a.score);
  const hasAnyScore = roomState.players.some((p) => p.score > 0);
  const chamSettings = roomState.chameleonSettings;
  const qiSettings = roomState.questionImposterSettings;
  const wlSettings = roomState.wavelengthSettings;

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
                        title={
                          player.connected
                            ? 'Online'
                            : 'Offline (wartet auf Reconnect)'
                        }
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
              Teile den Code{' '}
              <span className="font-mono font-bold text-slate-300">
                {roomState.roomCode}
              </span>{' '}
              im Discord-Call. Punkte werden über alle Minispiele gesammelt.
            </p>
          </div>
        </section>

        {/* Rechte Spalte: Spielauswahl + Einstellungen */}
        <section className="lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold text-white">
                Minispiel wählen
              </h2>
              <p className="text-sm text-slate-400">
                {isHost
                  ? 'Du bist der Host. Wähle ein Spiel und passe ggf. die Optionen an.'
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
                      <h3 className="text-lg font-bold text-white">
                        {game.name}
                      </h3>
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

                    {/* Lobby-Einstellungen für Das Chamäleon */}
                    {game.id === 'chameleon' && (
                      <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-400" />
                          <span>Einstellungen</span>
                        </div>

                        <div>
                          <span className="mb-1.5 block text-xs text-slate-400">
                            Wortpaket
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {THEME_OPTIONS.map((opt) => {
                              const active = chamSettings.theme === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={!isHost}
                                  onClick={() =>
                                    onUpdateChameleonSettings({
                                      theme: opt.value,
                                    })
                                  }
                                  className={`rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                                    active
                                      ? 'bg-indigo-600 text-white'
                                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                                  } disabled:cursor-default`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-0.5">
                          <span className="text-xs text-slate-300">
                            Letzte Chance (Wort erraten)
                          </span>
                          <button
                            type="button"
                            disabled={!isHost}
                            onClick={() =>
                              onUpdateChameleonSettings({
                                lastChance: !chamSettings.lastChance,
                              })
                            }
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold transition ${
                              chamSettings.lastChance
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-slate-800 text-slate-400'
                            } disabled:cursor-default`}
                          >
                            {chamSettings.lastChance ? 'An' : 'Aus'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Lobby-Einstellungen für Fragen-Imposter */}
                    {game.id === 'question-imposter' && (
                      <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          <SlidersHorizontal className="h-3.5 w-3.5 text-violet-400" />
                          <span>Einstellungen</span>
                        </div>

                        <div>
                          <span className="mb-1.5 block text-xs text-slate-400">
                            Fragenpaket
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {THEME_OPTIONS.map((opt) => {
                              const active = qiSettings.theme === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={!isHost}
                                  onClick={() =>
                                    onUpdateQuestionImposterSettings({
                                      theme: opt.value,
                                    })
                                  }
                                  className={`rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                                    active
                                      ? 'bg-violet-600 text-white'
                                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                                  } disabled:cursor-default`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Lobby-Einstellungen für Wavelength */}
                    {game.id === 'wavelength' && (
                      <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
                          <span>Einstellungen</span>
                        </div>

                        <div>
                          <span className="mb-1.5 block text-xs text-slate-400">
                            Spektrum-Paket
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {THEME_OPTIONS.map((opt) => {
                              const active = wlSettings.theme === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={!isHost}
                                  onClick={() =>
                                    onUpdateWavelengthSettings({
                                      theme: opt.value,
                                    })
                                  }
                                  className={`rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                                    active
                                      ? 'bg-sky-600 text-white'
                                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                                  } disabled:cursor-default`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <span className="mb-1.5 block text-xs text-slate-400">
                            Rundenanzahl
                          </span>
                          <div className="grid grid-cols-4 gap-1.5">
                            {WAVELENGTH_ROUND_OPTIONS.map((count) => {
                              const active = wlSettings.rounds === count;
                              return (
                                <button
                                  key={count}
                                  type="button"
                                  disabled={!isHost}
                                  onClick={() =>
                                    onUpdateWavelengthSettings({
                                      rounds: count,
                                    })
                                  }
                                  className={`rounded-lg px-2 py-1.5 font-mono text-xs font-bold transition ${
                                    active
                                      ? 'bg-sky-600 text-white'
                                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                                  } disabled:cursor-default`}
                                >
                                  {count}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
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
