import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Award,
  History,
  KeyRound,
  RefreshCw,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  ActionResult,
  AvatarOverlay,
  GameId,
  GameMetadata,
  PlayerRankingProfile,
  RankingsResponse,
  TeamRankingEntry,
} from '../../../shared/types';
import { socket } from '../socket';
import { PlayerAvatar } from './PlayerAvatar';

interface RankingsModalProps {
  open: boolean;
  onClose: () => void;
  availableGames: GameMetadata[];
  myPlayerName: string;
  myRankedVerified: boolean;
  myCurrentOverlay: AvatarOverlay;
  verifiedPin: string | null;
  onSetOverlay: (
    name: string,
    pin: string,
    overlay: AvatarOverlay,
    callback: (res: ActionResult<PlayerRankingProfile>) => void
  ) => void;
}

type RankingTab = 'solo' | '2v2' | '3v3_4v4' | 'history';

const OVERLAY_OPTIONS: { value: AvatarOverlay; label: string; emoji: string }[] = [
  { value: 'none', label: 'Keins', emoji: '🚫' },
  { value: 'sunglasses', label: 'Cool', emoji: '😎' },
  { value: 'party', label: 'Party', emoji: '🎉' },
  { value: 'halo', label: 'Heilig', emoji: '😇' },
  { value: 'clown', label: 'Clown', emoji: '🤡' },
];

const FALLBACK_GAME_LABELS: Record<GameId, string> = {
  'bluff-pool': 'Bluff-Pool',
  chameleon: 'Imposter',
  'question-imposter': 'Fragen-Imposter',
  wavelength: 'Wavelength',
  codenames: 'Codenames',
  'quiz-duell': 'Quiz-Duell',
  pantomime: 'Pantomime',
  'higher-lower': 'Higher/Lower',
  worldle: 'Geo-Raten',
  'stadt-land-fluss': 'Stadt, Land, Fluss',
  tabu: 'Tabu',
  'just-one': 'Just One',
  wordle: 'Wordle',
};

const TITLE_ICONS: Record<string, string> = {
  scharfschuetze: '🎯',
  speedrunner: '⚡',
  luegner: '🎭',
  pechvogel: '🥈',
};

function formatMatchDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function RankingsModal({
  open,
  onClose,
  availableGames,
  myPlayerName,
  myRankedVerified,
  myCurrentOverlay,
  verifiedPin,
  onSetOverlay,
}: RankingsModalProps) {
  const [activeTab, setActiveTab] = useState<RankingTab>('solo');
  const [gameFilter, setGameFilter] = useState<GameId | ''>('');
  const [rankings, setRankings] = useState<RankingsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Overlay-Auswahl State
  const [selectedOverlay, setSelectedOverlay] =
    useState<AvatarOverlay>(myCurrentOverlay);
  const [overlayPinInput, setOverlayPinInput] = useState('');
  const [overlayMessage, setOverlayMessage] = useState<string | null>(null);
  const [overlayError, setOverlayError] = useState<string | null>(null);
  const [savingOverlay, setSavingOverlay] = useState(false);

  useEffect(() => {
    setSelectedOverlay(myCurrentOverlay);
  }, [myCurrentOverlay]);

  const fetchRankings = useCallback((filter: GameId | '') => {
    setLoading(true);
    setLoadError(null);

    socket.emit(
      'ranking:get',
      { gameId: filter || null },
      (res: ActionResult<RankingsResponse>) => {
        setLoading(false);
        if (res.ok && res.data) {
          setRankings(res.data);
        } else {
          setLoadError(res.error ?? 'Rangliste konnte nicht geladen werden.');
        }
      }
    );
  }, []);

  useEffect(() => {
    if (!open) return;
    fetchRankings(gameFilter);
  }, [open, gameFilter, fetchRankings]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const getGameName = (gameId: GameId): string => {
    return (
      availableGames.find((g) => g.id === gameId)?.name ??
      FALLBACK_GAME_LABELS[gameId] ??
      gameId
    );
  };

  const handleSaveOverlay = (e: FormEvent) => {
    e.preventDefault();
    setOverlayError(null);
    setOverlayMessage(null);

    const pinToUse = verifiedPin ?? overlayPinInput.trim();
    if (!/^\d{4}$/.test(pinToUse)) {
      setOverlayError('Bitte gib deine 4-stellige PIN ein.');
      return;
    }

    setSavingOverlay(true);
    onSetOverlay(myPlayerName, pinToUse, selectedOverlay, (res) => {
      setSavingOverlay(false);
      if (res.ok) {
        setOverlayMessage('Overlay gespeichert!');
        setOverlayPinInput('');
        fetchRankings(gameFilter);
      } else {
        setOverlayError(res.error ?? 'Overlay konnte nicht gespeichert werden.');
      }
    });
  };

  const renderTeamTable = (teams: TeamRankingEntry[], emptyText: string) => {
    if (teams.length === 0) {
      return (
        <div className="nb-rankings-subcard rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-sm text-slate-400">
          {emptyText}
        </div>
      );
    }

    return (
      <div className="overflow-x-auto nb-table-wrap overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
        <table className="nb-rankings-table w-full min-w-[520px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Team</th>
              <th className="px-4 py-3 text-right">Elo</th>
              <th className="px-4 py-3 text-right">Winrate</th>
              <th className="px-4 py-3 text-right">S / N</th>
              <th className="px-4 py-3 text-right">Matches</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {teams.map((team, idx) => (
              <tr
                key={`${team.mode}-${team.key}`}
                className={
                  idx === 0
                    ? 'bg-amber-500/10'
                    : 'transition hover:bg-slate-900/80'
                }
              >
                <td className="px-4 py-3 font-mono font-bold text-slate-400">
                  {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">{team.key}</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-300">
                      {team.mode}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right font-mono font-extrabold text-amber-300">
                  {team.elo}
                </td>
                <td className="px-4 py-3 text-right font-mono text-slate-200">
                  {team.winrate}%
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs text-slate-300">
                  <span className="text-emerald-400">{team.wins}</span>
                  {' / '}
                  <span className="text-rose-400">{team.losses}</span>
                </td>
                <td className="px-4 py-3 text-right font-mono text-slate-400">
                  {team.matches}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div
      className="nb-rankings-modal fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="nb-card nb-rankings-shell flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-amber-500/30 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal-Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/70 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">
                Wettkampf-Rangliste & Verlauf
              </h2>
              <p className="text-xs text-slate-400">
                Persistentes Elo-System (Start: 1000) · Nur reguläre Wettkampf-Matches
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchRankings(gameFilter)}
              disabled={loading}
              title="Aktualisieren"
              className="nb-btn nb-rankings-btn inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Aktualisieren</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Schließen"
              className="nb-btn nb-rankings-btn rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-300 transition hover:border-rose-500/50 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollbarer Inhalt */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Statistik-Titel am Abendende */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <Award className="h-3.5 w-3.5" />
              <span>Statistik-Titel</span>
            </div>

            {rankings && rankings.titles.length > 0 ? (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {rankings.titles.map((award) => (
                  <div
                    key={award.id}
                    className="nb-rankings-subcard flex items-center gap-3 rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-500/10 to-slate-950/80 p-3"
                  >
                    <PlayerAvatar
                      name={award.playerName}
                      avatar={award.avatar}
                      overlay={award.overlay}
                      isSoloCrown={
                        rankings.soloCrownHolder !== null &&
                        rankings.soloCrownHolder.toLowerCase() ===
                          award.playerName.toLowerCase()
                      }
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-amber-300">
                        {TITLE_ICONS[award.id] ?? '🏅'} {award.title}
                      </p>
                      <p className="truncate text-sm font-black text-white">
                        {award.playerName}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {award.valueLabel}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="nb-rankings-subcard rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs text-slate-400">
                Noch keine Titel vergeben – spielt gewertete Wettkampf-Runden für
                Scharfschütze, Speedrunner, Lügner des Abends & Pechvogel!
              </div>
            )}
          </div>

          {/* Tabs + Spiel-Filter (ein einzelnes Dropdown) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'solo', label: 'Solo', icon: Trophy },
                  { id: '2v2', label: '2v2', icon: Users },
                  { id: '3v3_4v4', label: '3v3 / 4v4', icon: Users },
                  { id: 'history', label: 'Letzte Matches', icon: History },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`nb-btn nb-rankings-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? 'bg-amber-500 text-slate-950 shadow'
                        : 'border border-slate-800 bg-slate-950/70 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="ranking-game-filter"
                className="text-xs font-semibold text-slate-400"
              >
                Spiel:
              </label>
              <select
                id="ranking-game-filter"
                value={gameFilter}
                onChange={(e) => setGameFilter(e.target.value as GameId | '')}
                className="nb-input rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white outline-none focus:border-amber-400"
              >
                <option value="">Alle Spiele</option>
                {availableGames
                  .filter((g) => g.implemented)
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {loadError && (
            <div className="nb-rankings-subcard rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {loadError}
            </div>
          )}

          {/* TAB 1: SOLO */}
          {activeTab === 'solo' && (
            <div>
              {rankings && rankings.solo.length > 0 ? (
                <div className="overflow-x-auto nb-table-wrap overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
                  <table className="nb-rankings-table w-full min-w-[540px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <th className="px-4 py-3">#</th>
                        <th className="px-4 py-3">Spieler</th>
                        <th className="px-4 py-3 text-right">Elo</th>
                        <th className="px-4 py-3 text-right">Winrate</th>
                        <th className="px-4 py-3 text-right">S / N</th>
                        <th className="px-4 py-3 text-right">Matches</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {rankings.solo.map((player, idx) => (
                        <tr
                          key={player.name}
                          className={
                            idx === 0
                              ? 'bg-amber-500/10'
                              : 'transition hover:bg-slate-900/80'
                          }
                        >
                          <td className="px-4 py-3 font-mono font-bold text-slate-400">
                            {idx === 0
                              ? '🥇'
                              : idx === 1
                              ? '🥈'
                              : idx === 2
                              ? '🥉'
                              : `#${idx + 1}`}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <PlayerAvatar
                                name={player.name}
                                avatar={player.avatar}
                                overlay={player.overlay}
                                isSoloCrown={player.isSoloCrown}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <span className="font-bold text-white">
                                  {player.name}
                                </span>
                                {player.isSoloCrown && (
                                  <span className="nb-rankings-pill ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                                    Nr. 1 Solo
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-extrabold text-amber-300">
                            {player.solo.elo}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-200">
                            {player.solo.winrate}%
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-slate-300">
                            <span className="text-emerald-400">
                              {player.solo.wins}
                            </span>
                            {' / '}
                            <span className="text-rose-400">
                              {player.solo.losses}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-400">
                            {player.solo.matches}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="nb-rankings-subcard rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-sm text-slate-400">
                  Noch keine gewerteten Solo-Matches vorhanden.
                </div>
              )}
            </div>
          )}

          {/* TAB 2: 2v2 */}
          {activeTab === '2v2' &&
            renderTeamTable(
              rankings?.teams['2v2'] ?? [],
              'Noch keine gewerteten 2v2-Matches vorhanden (z. B. Codenames 2v2).'
            )}

          {/* TAB 3: 3v3 / 4v4 */}
          {activeTab === '3v3_4v4' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  3v3 Teams
                </h3>
                {renderTeamTable(
                  rankings?.teams['3v3'] ?? [],
                  'Noch keine gewerteten 3v3-Matches vorhanden.'
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  4v4 Teams
                </h3>
                {renderTeamTable(
                  rankings?.teams['4v4'] ?? [],
                  'Noch keine gewerteten 4v4-Matches vorhanden.'
                )}
              </div>
            </div>
          )}

          {/* TAB 4: LETZTE MATCHES */}
          {activeTab === 'history' && (
            <div className="nb-history-scroll space-y-2.5">
              {rankings && rankings.history.length > 0 ? (
                rankings.history.map((match) => (
                  <div
                    key={match.id}
                    className="nb-rankings-subcard rounded-2xl border border-slate-800 bg-slate-950/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="nb-rankings-pill rounded-md bg-indigo-500/20 px-2 py-0.5 text-xs font-bold text-indigo-300">
                          {getGameName(match.gameId)}
                        </span>
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-slate-300">
                          {match.mode}
                        </span>
                        <span className="text-xs text-slate-500">
                          {formatMatchDate(match.timestamp)}
                        </span>
                      </div>
                    </div>

                    <p className="mt-2 text-sm font-semibold text-white">
                      {match.summary}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-emerald-400">
                        Gewinner: <strong>{match.winners.join(', ')}</strong>
                      </span>
                      {match.losers.length > 0 && (
                        <span className="text-slate-400">
                          · Verlierer: {match.losers.join(', ')}
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {Object.entries(match.eloDelta).map(([label, delta]) => (
                        <span
                          key={label}
                          className={`nb-rankings-pill rounded-lg border px-2 py-0.5 font-mono text-[11px] font-bold ${
                            delta > 0
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              : delta < 0
                              ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                              : 'border-slate-700 bg-slate-900 text-slate-400'
                          }`}
                        >
                          {label}: {delta > 0 ? `+${delta}` : delta} Elo
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="nb-rankings-subcard rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-sm text-slate-400">
                  Noch keine abgeschlossenen Wettkampf-Matches im Verlauf.
                </div>
              )}
            </div>
          )}

          {/* OVERLAY-WECHSEL FÜR VERIFIZIERTE SPIELER */}
          <div className="nb-rankings-subcard rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Dein Avatar-Overlay ({myPlayerName})
                </h3>
              </div>
              {myRankedVerified ? (
                <span className="nb-rankings-pill rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  PIN verifiziert
                </span>
              ) : (
                <span className="text-[11px] text-slate-500">
                  Für registrierte Wettkampf-Profile (Nr. 1 Solo trägt automatisch 👑)
                </span>
              )}
            </div>

            <form
              onSubmit={handleSaveOverlay}
              className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-wrap gap-1.5">
                {OVERLAY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setSelectedOverlay(opt.value);
                      setOverlayMessage(null);
                      setOverlayError(null);
                    }}
                    className={`nb-btn nb-rankings-btn inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      selectedOverlay === opt.value
                        ? 'border-amber-400 bg-amber-500/20 text-white'
                        : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span>{opt.emoji}</span>
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {!verifiedPin && (
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="PIN"
                      value={overlayPinInput}
                      onChange={(e) =>
                        setOverlayPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      className="nb-input w-24 rounded-xl border border-slate-700 bg-slate-900 py-2 pr-2.5 pl-8 text-center font-mono text-xs font-bold tracking-widest text-white placeholder-slate-500 outline-none focus:border-amber-400"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingOverlay}
                  className="nb-btn nb-rankings-btn rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
                >
                  {savingOverlay ? 'Speichert…' : 'Speichern'}
                </button>
              </div>
            </form>

            {overlayError && (
              <p className="mt-2 text-xs font-semibold text-rose-400">
                {overlayError}
              </p>
            )}
            {overlayMessage && (
              <p className="mt-2 text-xs font-semibold text-emerald-400">
                {overlayMessage}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

