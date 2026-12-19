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
  { value: 'none', label: 'Keins', emoji: '\u{1F6AB}' },
  { value: 'sunglasses', label: 'Cool', emoji: '\u{1F60E}' },
  { value: 'party', label: 'Party', emoji: '\u{1F389}' },
  { value: 'halo', label: 'Heilig', emoji: '\u{1F607}' },
  { value: 'clown', label: 'Clown', emoji: '\u{1F921}' },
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
  scharfschuetze: '\u{1F3AF}',
  speedrunner: '\u{26A1}',
  luegner: '\u{1F3AD}',
  pechvogel: '\u{1F948}',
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
        <div className="rounded-2xl border border-white/10 bg-black/20 p-6 text-center text-sm text-[#C5C0E0]">
          {emptyText}
        </div>
      );
    }

    return (
      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-black/20">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead>
            <tr className="border-b border-white/10 bg-white/5 text-[11px] font-bold uppercase tracking-wider text-[#C5C0E0]">
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Team</th>
              <th className="px-4 py-3 text-right">Elo</th>
              <th className="px-4 py-3 text-right">Winrate</th>
              <th className="px-4 py-3 text-right">S / N</th>
              <th className="px-4 py-3 text-right">Matches</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/8">
            {teams.map((team, idx) => (
              <tr
                key={`${team.mode}-${team.key}`}
                className={
                  idx === 0
                    ? 'bg-[#F5C963]/10'
                    : 'transition hover:bg-white/6'
                }
              >
                <td className="px-4 py-3 font-mono font-bold text-[#C5C0E0]">
                  {idx === 0
                    ? '\u{1F947}'
                    : idx === 1
                    ? '\u{1F948}'
                    : idx === 2
                    ? '\u{1F949}'
                    : `#${idx + 1}`}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#F8F6FF]">{team.key}</span>
                    <span className="nb-badge nb-badge-dark font-mono text-[10px]">
                      {team.mode}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right font-mono font-extrabold text-[#F5C963]">
                  {team.elo}
                </td>
                <td className="px-4 py-3 text-right font-mono text-[#F8F6FF]">
                  {team.winrate}%
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs text-[#C5C0E0]">
                  <span className="text-[#54C6BE]">{team.wins}</span>
                  {' / '}
                  <span className="text-[#F58262]">{team.losses}</span>
                </td>
                <td className="px-4 py-3 text-right font-mono text-[#C5C0E0]">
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14132C]/75 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#2B2755]/95 shadow-2xl backdrop-blur-md"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal-Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-black/15 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F5C963]/35 bg-[#F5C963]/15 text-[#F5C963]">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#F8F6FF]">
                Wettkampf-Rangliste &amp; Verlauf
              </h2>
              <p className="text-xs text-[#C5C0E0]">
                Persistentes Elo-System (Start: 1000) &middot; Nur regul&auml;re
                Wettkampf-Matches
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchRankings(gameFilter)}
              disabled={loading}
              title="Aktualisieren"
              className="nb-btn nb-btn-dark px-3 py-2 text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Aktualisieren</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Schliessen"
              className="nb-btn nb-btn-dark p-2"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollbarer Inhalt */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Statistik-Titel */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C963]">
              <Award className="h-3.5 w-3.5" />
              <span>Statistik-Titel</span>
            </div>

            {rankings && rankings.titles.length > 0 ? (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {rankings.titles.map((award) => (
                  <div
                    key={award.id}
                    className="flex items-center gap-3 rounded-2xl border border-[#F5C963]/25 bg-white/8 p-3"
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
                      <p className="truncate text-xs font-bold text-[#F5C963]">
                        {TITLE_ICONS[award.id] ?? '\u{1F3C5}'} {award.title}
                      </p>
                      <p className="truncate text-sm font-extrabold text-[#F8F6FF]">
                        {award.playerName}
                      </p>
                      <p className="truncate text-[11px] text-[#C5C0E0]">
                        {award.valueLabel}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-xs text-[#C5C0E0]">
                Noch keine Titel vergeben &ndash; spielt gewertete
                Wettkampf-Runden f&uuml;r Scharfsch&uuml;tze, Speedrunner,
                L&uuml;gner des Abends &amp; Pechvogel!
              </div>
            )}
          </div>

          {/* Tabs + Spiel-Filter */}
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
                    className={`nb-btn px-3.5 py-2 text-xs ${
                      active ? 'nb-btn-amber' : 'nb-btn-dark'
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
                className="text-xs font-semibold text-[#C5C0E0]"
              >
                Spiel:
              </label>
              <select
                id="ranking-game-filter"
                value={gameFilter}
                onChange={(e) => setGameFilter(e.target.value as GameId | '')}
                className="nb-input w-auto py-1.5 pr-8 pl-3 text-xs font-semibold"
              >
                <option value="" className="bg-[#232049] text-[#F8F6FF]">
                  Alle Spiele
                </option>
                {availableGames
                  .filter((g) => g.implemented)
                  .map((g) => (
                    <option
                      key={g.id}
                      value={g.id}
                      className="bg-[#232049] text-[#F8F6FF]"
                    >
                      {g.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {loadError && (
            <div className="nb-alert-box text-sm">{loadError}</div>
          )}

          {/* TAB 1: SOLO */}
          {activeTab === 'solo' && (
            <div>
              {rankings && rankings.solo.length > 0 ? (
                <div className="overflow-x-auto rounded-2xl border border-white/10 bg-black/20">
                  <table className="w-full min-w-[540px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/10 bg-white/5 text-[11px] font-bold uppercase tracking-wider text-[#C5C0E0]">
                        <th className="px-4 py-3">#</th>
                        <th className="px-4 py-3">Spieler</th>
                        <th className="px-4 py-3 text-right">Elo</th>
                        <th className="px-4 py-3 text-right">Winrate</th>
                        <th className="px-4 py-3 text-right">S / N</th>
                        <th className="px-4 py-3 text-right">Matches</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8">
                      {rankings.solo.map((player, idx) => (
                        <tr
                          key={player.name}
                          className={
                            idx === 0
                              ? 'bg-[#F5C963]/10'
                              : 'transition hover:bg-white/6'
                          }
                        >
                          <td className="px-4 py-3 font-mono font-bold text-[#C5C0E0]">
                            {idx === 0
                              ? '\u{1F947}'
                              : idx === 1
                              ? '\u{1F948}'
                              : idx === 2
                              ? '\u{1F949}'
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
                                <span className="font-bold text-[#F8F6FF]">
                                  {player.name}
                                </span>
                                {player.isSoloCrown && (
                                  <span className="nb-badge nb-badge-amber ml-2 px-2 py-0.5 text-[10px]">
                                    Nr. 1 Solo
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-extrabold text-[#F5C963]">
                            {player.solo.elo}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-[#F8F6FF]">
                            {player.solo.winrate}%
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-[#C5C0E0]">
                            <span className="text-[#54C6BE]">
                              {player.solo.wins}
                            </span>
                            {' / '}
                            <span className="text-[#F58262]">
                              {player.solo.losses}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-[#C5C0E0]">
                            {player.solo.matches}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-black/20 p-6 text-center text-sm text-[#C5C0E0]">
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
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#C5C0E0]">
                  3v3 Teams
                </h3>
                {renderTeamTable(
                  rankings?.teams['3v3'] ?? [],
                  'Noch keine gewerteten 3v3-Matches vorhanden.'
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#C5C0E0]">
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
            <div className="space-y-2.5 overflow-x-auto">
              {rankings && rankings.history.length > 0 ? (
                rankings.history.map((match) => (
                  <div
                    key={match.id}
                    className="rounded-2xl border border-white/10 bg-black/20 p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="nb-badge nb-badge-cyan">
                        {getGameName(match.gameId)}
                      </span>
                      <span className="nb-badge nb-badge-dark font-mono text-[10px] uppercase">
                        {match.mode}
                      </span>
                      <span className="text-xs text-[#C5C0E0]/75">
                        {formatMatchDate(match.timestamp)}
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-semibold text-[#F8F6FF]">
                      {match.summary}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-[#9BE8E2]">
                        Gewinner: <strong>{match.winners.join(', ')}</strong>
                      </span>
                      {match.losers.length > 0 && (
                        <span className="text-[#C5C0E0]">
                          &middot; Verlierer: {match.losers.join(', ')}
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {Object.entries(match.eloDelta).map(([label, delta]) => (
                        <span
                          key={label}
                          className={`nb-badge font-mono text-[11px] ${
                            delta > 0
                              ? 'nb-badge-cyan'
                              : delta < 0
                              ? 'nb-badge-coral'
                              : 'nb-badge-dark'
                          }`}
                        >
                          {label}: {delta > 0 ? `+${delta}` : delta} Elo
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-white/10 bg-black/20 p-6 text-center text-sm text-[#C5C0E0]">
                  Noch keine abgeschlossenen Wettkampf-Matches im Verlauf.
                </div>
              )}
            </div>
          )}

          {/* OVERLAY-WECHSEL FUER VERIFIZIERTE SPIELER */}
          <div className="rounded-2xl border border-white/12 bg-white/6 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#F5C963]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F8F6FF]">
                  Dein Avatar-Overlay ({myPlayerName})
                </h3>
              </div>
              {myRankedVerified ? (
                <span className="nb-badge nb-badge-cyan text-[11px]">
                  PIN verifiziert
                </span>
              ) : (
                <span className="text-[11px] text-[#C5C0E0]">
                  F&uuml;r registrierte Wettkampf-Profile (Nr. 1 Solo tr&auml;gt
                  automatisch {'\u{1F451}'})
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
                    className={`nb-btn px-3 py-1.5 text-xs ${
                      selectedOverlay === opt.value
                        ? 'nb-btn-amber'
                        : 'nb-btn-dark'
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
                    <KeyRound className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#C5C0E0]" />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="PIN"
                      value={overlayPinInput}
                      onChange={(e) =>
                        setOverlayPinInput(
                          e.target.value.replace(/\D/g, '').slice(0, 4)
                        )
                      }
                      className="nb-input w-24 py-2 pr-2.5 pl-8 text-center font-mono text-xs font-bold tracking-widest"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingOverlay}
                  className="nb-btn nb-btn-coral px-4 py-2 text-xs font-extrabold"
                >
                  {savingOverlay ? 'Speichert\u2026' : 'Speichern'}
                </button>
              </div>
            </form>

            {overlayError && (
              <p className="mt-2 text-xs font-semibold text-[#FFC2B0]">
                {overlayError}
              </p>
            )}
            {overlayMessage && (
              <p className="mt-2 text-xs font-semibold text-[#9BE8E2]">
                {overlayMessage}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
