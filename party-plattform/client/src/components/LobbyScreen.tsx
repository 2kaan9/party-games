import { FormEvent, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Crown,
  Eye,
  KeyRound,
  Link2,
  Lock,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Trophy,
  Users,
} from 'lucide-react';
import {
  ActionResult,
  ChameleonSettings,
  ChameleonTheme,
  ClientRoomState,
  CodenamesRole,
  CodenamesSettings,
  CodenamesTeam,
  GameId,
  HigherLowerSettings,
  JustOneSettings,
  MatchMode,
  PantomimeSettings,
  PlayerRankingProfile,
  QuestionImposterSettings,
  QuizDuellSettings,
  StadtLandFlussSettings,
  TabuSettings,
  WavelengthSettings,
  WordleSettings,
  WordleWordLength,
  WorldleDifficulty,
  WorldleSettings,
} from '../../../shared/types';
import { PlayerAvatar } from './PlayerAvatar';

interface LobbyScreenProps {
  roomState: ClientRoomState;
  error: string | null;
  onStartGame: (gameId: GameId) => void;
  onResetScores: () => void;
  onToggleSpectator?: () => void;
  onSetMatchMode: (mode: MatchMode) => void;
  onRankingAuth: (
    name: string,
    pin: string,
    callback: (
      res: ActionResult<{ profile: PlayerRankingProfile; created: boolean }>
    ) => void
  ) => void;
  onUpdateChameleonSettings: (partial: Partial<ChameleonSettings>) => void;
  onUpdateQuestionImposterSettings: (
    partial: Partial<QuestionImposterSettings>
  ) => void;
  onUpdateWavelengthSettings: (partial: Partial<WavelengthSettings>) => void;
  onUpdateCodenamesSettings: (partial: Partial<CodenamesSettings>) => void;
  onUpdateQuizDuellSettings: (partial: Partial<QuizDuellSettings>) => void;
  onUpdatePantomimeSettings: (partial: Partial<PantomimeSettings>) => void;
  onUpdateHigherLowerSettings: (partial: Partial<HigherLowerSettings>) => void;
  onUpdateWorldleSettings: (partial: Partial<WorldleSettings>) => void;
  onUpdateStadtLandFlussSettings: (
    partial: Partial<StadtLandFlussSettings>
  ) => void;
  onUpdateTabuSettings: (partial: Partial<TabuSettings>) => void;
  onUpdateJustOneSettings: (partial: Partial<JustOneSettings>) => void;
  onUpdateWordleSettings: (partial: Partial<WordleSettings>) => void;
  onSetCodenamesAssignment: (
    team: CodenamesTeam,
    role: CodenamesRole,
    targetPlayerId?: string
  ) => void;
  onRandomizeCodenamesTeams: () => void;
}

const THEME_OPTIONS: { value: ChameleonTheme; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'anime', label: 'Anime' },
  { value: 'gemischt', label: 'Gemischt' },
];

const WAVELENGTH_ROUND_OPTIONS = [4, 6, 8, 10];
const QUIZ_ROUND_OPTIONS = [5, 10, 15];
const SECONDS_OPTIONS = [45, 60, 90] as const;
const PANTOMIME_SKIP_OPTIONS = [1, 2, 3] as const;
const HIGHER_LOWER_ROUND_OPTIONS = [8, 12, 16] as const;
const ROUNDS_3_5_8 = [3, 5, 8] as const;
const JUST_ONE_ROUND_OPTIONS = [6, 8, 10, 13] as const;
const WORDLE_ROUND_OPTIONS = [3, 5, 7] as const;
const WORDLE_LENGTH_OPTIONS: { value: WordleWordLength; label: string }[] = [
  { value: 5, label: '5 Buchst.' },
  { value: 6, label: '6 Buchst.' },
  { value: 'gemischt', label: 'Gemischt' },
];
const GEO_DIFFICULTY_OPTIONS: { value: WorldleDifficulty; label: string }[] = [
  { value: 'easy', label: 'Bekannte L\u00e4nder' },
  { value: 'mixed', label: 'Alle L\u00e4nder' },
];

function ThemeSelector({
  value,
  disabled,
  activeClass,
  onChange,
}: {
  value: ChameleonTheme;
  disabled: boolean;
  activeClass: string;
  onChange: (theme: ChameleonTheme) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {THEME_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          disabled={disabled}
          onClick={() => onChange(opt.value)}
          className={`rounded-lg border-2 px-2 py-1.5 text-xs font-extrabold transition ${
            value === opt.value
              ? `${activeClass} border-black shadow-[2px_2px_0_#000]`
              : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#22d3ee] hover:text-white'
          } disabled:cursor-default`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function LobbyScreen({
  roomState,
  error,
  onStartGame,
  onResetScores,
  onToggleSpectator,
  onSetMatchMode,
  onRankingAuth,
  onUpdateChameleonSettings,
  onUpdateQuestionImposterSettings,
  onUpdateWavelengthSettings,
  onUpdateCodenamesSettings,
  onUpdateQuizDuellSettings,
  onUpdatePantomimeSettings,
  onUpdateHigherLowerSettings,
  onUpdateWorldleSettings,
  onUpdateStadtLandFlussSettings,
  onUpdateTabuSettings,
  onUpdateJustOneSettings,
  onUpdateWordleSettings,
  onSetCodenamesAssignment,
  onRandomizeCodenamesTeams,
}: LobbyScreenProps) {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState<string | null>(null);
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);

  const isHost = roomState.hostId === roomState.myPlayerId;
  const isRanked = roomState.matchMode === 'ranked';
  const myPlayer = roomState.players.find((p) => p.id === roomState.myPlayerId);
  const isMySpectator = Boolean(myPlayer?.isSpectator);

  const activeConnectedPlayers = roomState.players.filter(
    (p) => p.connected && !p.isSpectator
  );
  const connectedCount = activeConnectedPlayers.length;
  const spectatorCount = roomState.players.filter((p) => p.isSpectator).length;
  const unverifiedConnected = activeConnectedPlayers.filter(
    (p) => !p.rankedVerified
  );
  const allRankedReady =
    !isRanked || (connectedCount >= 2 && unverifiedConnected.length === 0);

  const sortedPlayers = [...roomState.players].sort((a, b) => b.score - a.score);
  const hasAnyScore = roomState.players.some((p) => p.score > 0);

  const chamSettings = roomState.chameleonSettings;
  const qiSettings = roomState.questionImposterSettings;
  const wlSettings = roomState.wavelengthSettings;
  const cnSettings = roomState.codenamesSettings;
  const qdSettings = roomState.quizDuellSettings;
  const pmSettings = roomState.pantomimeSettings;
  const hlSettings = roomState.higherLowerSettings;
  const geoSettings = roomState.worldleSettings;
  const slfSettings = roomState.stadtLandFlussSettings;
  const tbSettings = roomState.tabuSettings;
  const joSettings = roomState.justOneSettings;
  const wordleSettings = roomState.wordleSettings;
  const cnAssignments = roomState.codenamesAssignments;
  const myCnAssign = cnAssignments[roomState.myPlayerId];

  const redMembers = roomState.players.filter(
    (p) => !p.isSpectator && cnAssignments[p.id]?.team === 'red'
  );
  const blueMembers = roomState.players.filter(
    (p) => !p.isSpectator && cnAssignments[p.id]?.team === 'blue'
  );

  const handleCopyInviteLink = async () => {
    const inviteUrl = `${window.location.origin}?room=${roomState.roomCode}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 1800);
    } catch {
      // Fallback fuer aeltere Browser / unsichere HTTP-Kontexte im lokalen WLAN
      try {
        const temp = document.createElement('textarea');
        temp.value = inviteUrl;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
        setInviteCopied(true);
        setTimeout(() => setInviteCopied(false), 1800);
      } catch {
        // Ignorieren
      }
    }
  };

  const handlePinSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!myPlayer) return;
    setPinError(null);
    setPinSuccess(null);

    if (!/^\d{4}$/.test(pinInput)) {
      setPinError(
        'Bitte gib eine 4-stellige PIN (0000\u20139999) ein.'
      );
      return;
    }

    setPinSubmitting(true);
    onRankingAuth(myPlayer.name, pinInput, (res) => {
      setPinSubmitting(false);
      if (res.ok && res.data) {
        setPinInput('');
        setPinSuccess(
          res.data.created
            ? `Neues Wettkampf-Profil \u201e${res.data.profile.name}\u201c erstellt (1000 Elo)!`
            : `Profil \u201e${res.data.profile.name}\u201c geladen (${res.data.profile.solo.elo} Elo).`
        );
      } else {
        setPinError(res.error ?? 'PIN-Pr\u00fcfung fehlgeschlagen.');
      }
    });
  };

  return (
    <main className="mx-auto max-w-5xl px-3 py-5 sm:px-4 sm:py-6">
      <div
        className={`transition ${
          isRanked
            ? 'nb-card nb-card-amber bg-[#121622] p-3.5 sm:p-5'
            : ''
        }`}
      >
        {error && (
          <div className="nb-alert-box mb-5 text-sm">
            {error}
          </div>
        )}

        {/* Modus-Leiste: Locker vs. Wettkampf (Ranked) */}
        <div
          className={`nb-card mb-5 flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center ${
            isRanked ? 'nb-card-amber bg-[#1a1c26]' : 'bg-[#141925]'
          }`}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`nb-badge ${
                  isRanked ? 'nb-badge-amber' : 'nb-badge-cyan'
                }`}
              >
                <Trophy className="h-3 w-3" />
                <span>{isRanked ? 'RANKED' : 'LOCKER'}</span>
              </span>
              <span className="text-sm font-black text-white sm:text-base">
                {isRanked ? 'Wettkampf (Ranked) aktiv' : 'Lockerer Spieleabend'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-300">
              {isRanked
                ? 'Abgeschlossene Matches flie\u00dfen automatisch ins dauerhafte Elo-Ranking ein. Alle aktiven Spieler ben\u00f6tigen ihre 4-stellige PIN.'
                : 'Kein Elo, keine PIN \u2013 einfach direkt drauflos spielen.'}
            </p>
          </div>

          <div className="grid w-full shrink-0 grid-cols-2 gap-2 rounded-xl border-2 border-[#33405c] bg-[#0f131d] p-1.5 sm:w-auto">
            <button
              type="button"
              disabled={!isHost}
              onClick={() => onSetMatchMode('locker')}
              className={`nb-btn px-3.5 py-2 text-xs ${
                !isRanked ? 'nb-btn-cyan' : 'nb-btn-dark text-slate-300'
              }`}
            >
              Locker
            </button>
            <button
              type="button"
              disabled={!isHost}
              onClick={() => onSetMatchMode('ranked')}
              className={`nb-btn px-3.5 py-2 text-xs ${
                isRanked ? 'nb-btn-amber' : 'nb-btn-dark text-amber-200'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>Wettkampf</span>
            </button>
          </div>
        </div>

        {/* Kompakte PIN-Verifizierung im Wettkampf-Modus */}
        {isRanked && myPlayer && (
          <div
            className={`nb-card mb-6 p-4 ${
              isMySpectator
                ? 'nb-card-cyan bg-[#111a26]'
                : myPlayer.rankedVerified
                ? 'nb-card-lime bg-[#131d19]'
                : 'nb-card-amber bg-[#1c1a16]'
            }`}
          >
            {isMySpectator ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-sky-200">
                <span className="inline-flex items-center gap-2">
                  <Eye className="h-4 w-4 text-[#22d3ee]" />
                  <span>
                    Du bist als Zuschauer dabei &ndash; f&uuml;r Zuschauer ist
                    keine Wettkampf-PIN erforderlich.
                  </span>
                </span>
              </div>
            ) : myPlayer.rankedVerified ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2 font-extrabold text-[#d4ff2a]">
                  <ShieldCheck className="h-5 w-5 shrink-0" />
                  <span>
                    Dein Wettkampf-Profil &bdquo;{myPlayer.name}&ldquo; ist
                    verifiziert!
                  </span>
                </div>
                {myPlayer.soloElo !== null && (
                  <span className="nb-badge nb-badge-amber font-mono text-xs">
                    Solo-Elo: {myPlayer.soloElo}
                  </span>
                )}
              </div>
            ) : (
              <form
                onSubmit={handlePinSubmit}
                className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-black text-[#fbbf24]">
                    <KeyRound className="h-4 w-4 shrink-0" />
                    <span>
                      4-stellige PIN f&uuml;r &bdquo;{myPlayer.name}&ldquo;
                      best&auml;tigen
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Neuer Name? Deine gew&auml;hlte PIN legt dein Profil an.
                    Bekannter Name? Gib deine bestehende PIN ein.
                  </p>
                </div>

                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="0000"
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                      setPinError(null);
                    }}
                    className="nb-input flex-1 border-[#fbbf24] py-2 text-center font-mono text-base font-black tracking-widest sm:w-28 sm:flex-none"
                  />
                  <button
                    type="submit"
                    disabled={pinSubmitting || pinInput.length !== 4}
                    className="nb-btn nb-btn-amber shrink-0 px-4 py-2.5 text-xs"
                  >
                    {pinSubmitting ? 'Pr\u00fcft\u2026' : 'Best\u00e4tigen'}
                  </button>
                </div>
              </form>
            )}

            {pinError && (
              <p className="mt-2.5 text-xs font-extrabold text-[#ff4d8d]">
                {pinError}
              </p>
            )}
            {pinSuccess && (
              <p className="mt-2.5 text-xs font-extrabold text-[#d4ff2a]">
                {pinSuccess}
              </p>
            )}

            {unverifiedConnected.length > 0 && (
              <p className="mt-3 border-t-2 border-[#33405c] pt-2.5 text-xs text-amber-200">
                Warten auf PIN-Verifizierung:{' '}
                <strong className="text-white">
                  {unverifiedConnected.map((p) => p.name).join(', ')}
                </strong>
              </p>
            )}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Linke Spalte: Raumcode, Zuschauer-Schalter, Spielerliste & Scoreboard */}
          <section className="space-y-4 lg:col-span-4">
            <div
              className={`nb-card p-4 sm:p-5 ${
                isRanked ? 'nb-card-amber' : ''
              }`}
            >
              {/* Einladungs-Karte: Raumcode + Link kopieren */}
              <div className="nb-card nb-card-cyan mb-4 flex flex-wrap items-center justify-between gap-2 bg-[#0f1522] p-3">
                <div className="min-w-0">
                  <span className="block text-[10px] font-black uppercase tracking-widest text-[#22d3ee]">
                    Raum-Code
                  </span>
                  <span className="font-mono text-lg font-black tracking-widest text-white">
                    {roomState.roomCode}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className={`nb-btn shrink-0 px-3 py-1.5 text-xs ${
                    inviteCopied ? 'nb-btn-lime' : 'nb-btn-cyan'
                  }`}
                >
                  {inviteCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Kopiert!</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      <span>Link kopieren</span>
                    </>
                  )}
                </button>
              </div>

              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Users className="h-5 w-5 text-[#22d3ee]" />
                  <h2 className="font-black text-white">
                    Spieler ({roomState.players.length}/10)
                  </h2>
                  {spectatorCount > 0 && (
                    <span className="nb-badge nb-badge-cyan">
                      <Eye className="h-3 w-3" />
                      <span>{spectatorCount}</span>
                    </span>
                  )}
                </div>

                {isHost && hasAnyScore && (
                  <button
                    type="button"
                    onClick={onResetScores}
                    title="Gesamtpunkte auf 0 setzen"
                    className="nb-btn nb-btn-dark px-2.5 py-1 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[#fbbf24]" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {myPlayer && (
                <button
                  type="button"
                  disabled={!onToggleSpectator}
                  onClick={() => onToggleSpectator?.()}
                  className={`nb-btn mb-4 w-full py-2 text-xs ${
                    isMySpectator ? 'nb-btn-lime' : 'nb-btn-dark text-[#22d3ee]'
                  }`}
                >
                  {isMySpectator ? (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Mitspielen (Zuschauen beenden)</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Zuschauen</span>
                    </>
                  )}
                </button>
              )}

              <ul className="space-y-2.5">
                {sortedPlayers.map((player, idx) => {
                  const isMe = player.id === roomState.myPlayerId;
                  return (
                    <li
                      key={player.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2.5 shadow-[3px_3px_0_#000] ${
                        isMe
                          ? 'border-[#22d3ee] bg-[#162133]'
                          : 'border-[#33405c] bg-[#0f131d]'
                      } ${player.isSpectator ? 'opacity-85' : ''}`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PlayerAvatar
                          name={player.name}
                          avatar={player.avatar}
                          overlay={player.overlay}
                          isSoloCrown={player.isSoloCrown}
                          size="sm"
                        />

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`h-2.5 w-2.5 shrink-0 rounded-full border border-black ${
                                player.connected
                                  ? 'bg-[#d4ff2a]'
                                  : 'bg-slate-600'
                              }`}
                            />
                            <span className="truncate font-extrabold text-white">
                              {player.name}
                              {isMe && (
                                <span className="ml-1 text-xs font-bold text-[#22d3ee]">
                                  (Du)
                                </span>
                              )}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {player.isHost && (
                              <span className="nb-badge nb-badge-amber px-1.5 py-0.5 text-[10px]">
                                <Crown className="h-2.5 w-2.5" />
                                <span>Host</span>
                              </span>
                            )}
                            {player.isSpectator && (
                              <span className="nb-badge nb-badge-cyan px-1.5 py-0.5 text-[10px]">
                                <Eye className="h-2.5 w-2.5" />
                                <span>Zuschauer</span>
                              </span>
                            )}
                            {isRanked && !player.isSpectator && (
                              <span
                                className={`nb-badge px-1.5 py-0.5 text-[10px] ${
                                  player.rankedVerified
                                    ? 'nb-badge-lime'
                                    : 'nb-badge-coral'
                                }`}
                              >
                                {player.rankedVerified ? (
                                  <>
                                    <CheckCircle2 className="h-2.5 w-2.5" />
                                    <span>PIN OK</span>
                                  </>
                                ) : (
                                  <>
                                    <Lock className="h-2.5 w-2.5" />
                                    <span>PIN fehlt</span>
                                  </>
                                )}
                              </span>
                            )}
                            {player.soloElo !== null && (
                              <span className="nb-badge nb-badge-dark px-1.5 py-0.5 font-mono text-[10px]">
                                {player.soloElo} Elo
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 rounded-lg border-2 border-[#33405c] bg-[#141925] px-2 py-1 font-mono text-sm font-black text-white">
                        {idx === 0 && player.score > 0 && (
                          <Trophy className="h-3.5 w-3.5 text-[#fbbf24]" />
                        )}
                        <span>{player.score}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <p className="mt-4 text-xs text-slate-400">
                Schicke den Einladungslink einfach in den Discord-Chat. Punkte
                werden &uuml;ber alle Minispiele gesammelt.
              </p>
            </div>
          </section>

          {/* Rechte Spalte: Spielauswahl + Einstellungen */}
          <section className="lg:col-span-8">
            <div className="mb-4">
              <h2 className="text-xl font-black tracking-tight text-white">
                Minispiel w&auml;hlen
              </h2>
              <p className="text-sm text-slate-300">
                {isHost
                  ? 'Du bist der Host. W\u00e4hle ein Spiel und passe ggf. die Optionen an.'
                  : 'Warte darauf, dass der Host ein Minispiel startet (bei Codenames kannst du schon dein Team w\u00e4hlen).'}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {roomState.availableGames.map((game) => {
                const effectiveMinPlayers = isRanked
                  ? Math.max(2, game.minPlayers)
                  : game.minPlayers;
                const enoughPlayers = connectedCount >= effectiveMinPlayers;
                const canStart =
                  isHost && game.implemented && enoughPlayers && allRankedReady;
                const isCodenames = game.id === 'codenames';

                let startLabel = 'Starten';
                if (!game.implemented) {
                  startLabel = 'Bald verf\u00fcgbar';
                } else if (!enoughPlayers) {
                  startLabel = `Min. ${effectiveMinPlayers} Spieler`;
                } else if (!allRankedReady) {
                  startLabel = 'PINs fehlen';
                }

                return (
                  <div
                    key={game.id}
                    className={`nb-card flex flex-col justify-between p-4 transition sm:p-5 ${
                      isCodenames ? 'sm:col-span-2' : ''
                    } ${
                      game.implemented
                        ? isRanked
                          ? 'border-[#fbbf24] bg-[#141925]'
                          : 'border-[#33405c] bg-[#141925] hover:border-[#22d3ee]'
                        : 'border-[#252f46] bg-[#10141f] opacity-60'
                    }`}
                  >
                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-lg font-black text-white">
                          {game.name}
                        </h3>
                        {game.implemented ? (
                          <span className="nb-badge nb-badge-lime">
                            Bereit
                          </span>
                        ) : (
                          <span className="nb-badge nb-badge-dark">
                            <Lock className="h-3 w-3" />
                            <span>Folgt</span>
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-300">{game.tagline}</p>

                      {/* Lobby-Einstellungen: Imposter */}
                      {game.id === 'chameleon' && (
                        <div className="mt-4 space-y-3 rounded-xl border-2 border-[#2a3650] bg-[#0f131d] p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#22d3ee]" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={chamSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-[#22d3ee] text-[#0b0d12]"
                            onChange={(theme) =>
                              onUpdateChameleonSettings({ theme })
                            }
                          />
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-xs font-semibold text-slate-300">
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
                              className={`nb-badge cursor-pointer px-2.5 py-0.5 text-xs ${
                                chamSettings.lastChance
                                  ? 'nb-badge-lime'
                                  : 'nb-badge-dark'
                              } disabled:cursor-default`}
                            >
                              {chamSettings.lastChance ? 'An' : 'Aus'}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Lobby-Einstellungen: Fragen-Imposter */}
                      {game.id === 'question-imposter' && (
                        <div className="mt-4 space-y-2.5 rounded-xl border-2 border-[#2a3650] bg-[#0f131d] p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#a78bfa]" />
                            <span>Fragenpaket</span>
                          </div>
                          <ThemeSelector
                            value={qiSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-[#a78bfa] text-[#0b0d12]"
                            onChange={(theme) =>
                              onUpdateQuestionImposterSettings({ theme })
                            }
                          />
                        </div>
                      )}

                      {/* Lobby-Einstellungen: Wavelength */}
                      {game.id === 'wavelength' && (
                        <div className="mt-4 space-y-3 rounded-xl border-2 border-[#2a3650] bg-[#0f131d] p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#22d3ee]" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={wlSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-[#22d3ee] text-[#0b0d12]"
                            onChange={(theme) =>
                              onUpdateWavelengthSettings({ theme })
                            }
                          />
                          <div className="grid grid-cols-4 gap-1.5">
                            {WAVELENGTH_ROUND_OPTIONS.map((count) => (
                              <button
                                key={count}
                                type="button"
                                disabled={!isHost}
                                onClick={() =>
                                  onUpdateWavelengthSettings({ rounds: count })
                                }
                                className={`rounded-lg border-2 px-2 py-1.5 font-mono text-xs font-extrabold transition ${
                                  wlSettings.rounds === count
                                    ? 'border-black bg-[#22d3ee] text-[#0b0d12] shadow-[2px_2px_0_#000]'
                                    : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#22d3ee]'
                                } disabled:cursor-default`}
                              >
                                {count} R.
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Lobby-Einstellungen: Quiz-Duell */}
                      {game.id === 'quiz-duell' && (
                        <div className="mt-4 space-y-3 rounded-xl border-2 border-[#2a3650] bg-[#0f131d] p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#fbbf24]" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={qdSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-[#fbbf24] text-[#0b0d12]"
                            onChange={(theme) =>
                              onUpdateQuizDuellSettings({ theme })
                            }
                          />
                          <div className="grid grid-cols-3 gap-1.5">
                            {QUIZ_ROUND_OPTIONS.map((count) => (
                              <button
                                key={count}
                                type="button"
                                disabled={!isHost}
                                onClick={() =>
                                  onUpdateQuizDuellSettings({ rounds: count })
                                }
                                className={`rounded-lg border-2 px-2 py-1.5 font-mono text-xs font-extrabold transition ${
                                  qdSettings.rounds === count
                                    ? 'border-black bg-[#fbbf24] text-[#0b0d12] shadow-[2px_2px_0_#000]'
                                    : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#fbbf24]'
                                } disabled:cursor-default`}
                              >
                                {count} Fragen
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Lobby-Einstellungen: Pantomime */}
                      {game.id === 'pantomime' && (
                        <div className="mt-4 space-y-3 rounded-xl border-2 border-[#2a3650] bg-[#0f131d] p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#ff4d8d]" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={pmSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-[#ff4d8d] text-[#0b0d12]"
                            onChange={(theme) =>
                              onUpdatePantomimeSettings({ theme })
                            }
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="mb-1 block text-[11px] font-semibold text-slate-400">
                                Zeit pro Zug
                              </span>
                              <div className="grid grid-cols-3 gap-1">
                                {SECONDS_OPTIONS.map((sec) => (
                                  <button
                                    key={sec}
                                    type="button"
                                    disabled={!isHost}
                                    onClick={() =>
                                      onUpdatePantomimeSettings({
                                        roundSeconds: sec,
                                      })
                                    }
                                    className={`rounded-lg border-2 px-1 py-1.5 font-mono text-xs font-extrabold transition ${
                                      pmSettings.roundSeconds === sec
                                        ? 'border-black bg-[#ff4d8d] text-[#0b0d12] shadow-[2px_2px_0_#000]'
                                        : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#ff4d8d]'
                                    } disabled:cursor-default`}
                                  >
                                    {sec}s
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div>
                              <span className="mb-1 block text-[11px] font-semibold text-slate-400">
                                &Uuml;berspringen
                              </span>
                              <div className="grid grid-cols-3 gap-1">
                                {PANTOMIME_SKIP_OPTIONS.map((skips) => (
                                  <button
                                    key={skips}
                                    type="button"
                                    disabled={!isHost}
                                    onClick={() =>
                                      onUpdatePantomimeSettings({
                                        skipsAllowed: skips,
                                      })
                                    }
                                    className={`rounded-lg border-2 px-1 py-1.5 font-mono text-xs font-extrabold transition ${
                                      pmSettings.skipsAllowed === skips
                                        ? 'border-black bg-[#ff4d8d] text-[#0b0d12] shadow-[2px_2px_0_#000]'
                                        : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#ff4d8d]'
                                    } disabled:cursor-default`}
                                  >
                                    {skips}&times;
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Lobby-Einstellungen: Higher/Lower */}
                      {game.id === 'higher-lower' && (
                        <div className="mt-4 space-y-3 rounded-xl border-2 border-[#2a3650] bg-[#0f131d] p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#22d3ee]" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={hlSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-[#22d3ee] text-[#0b0d12]"
                            onChange={(theme) =>
                              onUpdateHigherLowerSettings({ theme })
                            }
                          />
                          <div className="grid grid-cols-3 gap-1.5">
                            {HIGHER_LOWER_ROUND_OPTIONS.map((count) => (
                              <button
                                key={count}
                                type="button"
                                disabled={!isHost}
                                onClick={() =>
                                  onUpdateHigherLowerSettings({ rounds: count })
                                }
                                className={`rounded-lg border-2 px-2 py-1.5 font-mono text-xs font-extrabold transition ${
                                  hlSettings.rounds === count
                                    ? 'border-black bg-[#22d3ee] text-[#0b0d12] shadow-[2px_2px_0_#000]'
                                    : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#22d3ee]'
                                } disabled:cursor-default`}
                              >
                                {count} Runden
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Lobby-Einstellungen: Geo-Raten */}
                      {game.id === 'worldle' && (
                        <div className="mt-4 space-y-3 rounded-xl border-2 border-[#2a3650] bg-[#0f131d] p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#d4ff2a]" />
                            <span>Einstellungen</span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {GEO_DIFFICULTY_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={!isHost}
                                onClick={() =>
                                  onUpdateWorldleSettings({
                                    difficulty: opt.value,
                                  })
                                }
                                className={`rounded-lg border-2 px-2 py-1.5 text-xs font-extrabold transition ${
                                  geoSettings.difficulty === opt.value
                                    ? 'border-black bg-[#d4ff2a] text-[#0b0d12] shadow-[2px_2px_0_#000]'
                                    : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#d4ff2a]'
                                } disabled:cursor-default`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {ROUNDS_3_5_8.map((count) => (
                              <button
                                key={count}
                                type="button"
                                disabled={!isHost}
                                onClick={() =>
                                  onUpdateWorldleSettings({ rounds: count })
                                }
                                className={`rounded-lg border-2 px-2 py-1.5 font-mono text-xs font-extrabold transition ${
                                  geoSettings.rounds === count
                                    ? 'border-black bg-[#d4ff2a] text-[#0b0d12] shadow-[2px_2px_0_#000]'
                                    : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#d4ff2a]'
                                } disabled:cursor-default`}
                              >
                                {count} L&auml;nder
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Lobby-Einstellungen: Stadt, Land, Fluss */}
                      {game.id === 'stadt-land-fluss' && (
                        <div className="mt-4 space-y-3 rounded-xl border-2 border-[#2a3650] bg-[#0f131d] p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#22d3ee]" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={slfSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-[#22d3ee] text-[#0b0d12]"
                            onChange={(theme) =>
                              onUpdateStadtLandFlussSettings({ theme })
                            }
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="mb-1 block text-[11px] font-semibold text-slate-400">
                                Buchstaben
                              </span>
                              <div className="grid grid-cols-3 gap-1">
                                {ROUNDS_3_5_8.map((count) => (
                                  <button
                                    key={count}
                                    type="button"
                                    disabled={!isHost}
                                    onClick={() =>
                                      onUpdateStadtLandFlussSettings({
                                        rounds: count,
                                      })
                                    }
                                    className={`rounded-lg border-2 px-1 py-1.5 font-mono text-xs font-extrabold transition ${
                                      slfSettings.rounds === count
                                        ? 'border-black bg-[#22d3ee] text-[#0b0d12] shadow-[2px_2px_0_#000]'
                                        : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#22d3ee]'
                                    } disabled:cursor-default`}
                                  >
                                    {count}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div>
                              <span className="mb-1 block text-[11px] font-semibold text-slate-400">
                                Zeit / Runde
                              </span>
                              <div className="grid grid-cols-3 gap-1">
                                {SECONDS_OPTIONS.map((sec) => (
                                  <button
                                    key={sec}
                                    type="button"
                                    disabled={!isHost}
                                    onClick={() =>
                                      onUpdateStadtLandFlussSettings({
                                        roundSeconds: sec,
                                      })
                                    }
                                    className={`rounded-lg border-2 px-1 py-1.5 font-mono text-xs font-extrabold transition ${
                                      slfSettings.roundSeconds === sec
                                        ? 'border-black bg-[#22d3ee] text-[#0b0d12] shadow-[2px_2px_0_#000]'
                                        : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#22d3ee]'
                                    } disabled:cursor-default`}
                                  >
                                    {sec}s
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Lobby-Einstellungen: Tabu */}
                      {game.id === 'tabu' && (
                        <div className="mt-4 space-y-3 rounded-xl border-2 border-[#2a3650] bg-[#0f131d] p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#fbbf24]" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={tbSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-[#fbbf24] text-[#0b0d12]"
                            onChange={(theme) => onUpdateTabuSettings({ theme })}
                          />
                          <div>
                            <span className="mb-1.5 block text-xs font-semibold text-slate-400">
                              Zeit pro Erkl&auml;rer-Zug
                            </span>
                            <div className="grid grid-cols-3 gap-1.5">
                              {SECONDS_OPTIONS.map((sec) => (
                                <button
                                  key={sec}
                                  type="button"
                                  disabled={!isHost}
                                  onClick={() =>
                                    onUpdateTabuSettings({ roundSeconds: sec })
                                  }
                                  className={`rounded-lg border-2 px-2 py-1.5 font-mono text-xs font-extrabold transition ${
                                    tbSettings.roundSeconds === sec
                                      ? 'border-black bg-[#fbbf24] text-[#0b0d12] shadow-[2px_2px_0_#000]'
                                      : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#fbbf24]'
                                  } disabled:cursor-default`}
                                >
                                  {sec}s
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Lobby-Einstellungen: Just One */}
                      {game.id === 'just-one' && (
                        <div className="mt-4 space-y-3 rounded-xl border-2 border-[#2a3650] bg-[#0f131d] p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#d4ff2a]" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={joSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-[#d4ff2a] text-[#0b0d12]"
                            onChange={(theme) =>
                              onUpdateJustOneSettings({ theme })
                            }
                          />
                          <div>
                            <span className="mb-1.5 block text-xs font-semibold text-slate-400">
                              Anzahl Karten
                            </span>
                            <div className="grid grid-cols-4 gap-1.5">
                              {JUST_ONE_ROUND_OPTIONS.map((count) => (
                                <button
                                  key={count}
                                  type="button"
                                  disabled={!isHost}
                                  onClick={() =>
                                    onUpdateJustOneSettings({ rounds: count })
                                  }
                                  className={`rounded-lg border-2 px-2 py-1.5 font-mono text-xs font-extrabold transition ${
                                    joSettings.rounds === count
                                      ? 'border-black bg-[#d4ff2a] text-[#0b0d12] shadow-[2px_2px_0_#000]'
                                      : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#d4ff2a]'
                                  } disabled:cursor-default`}
                                >
                                  {count}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Lobby-Einstellungen: Wordle */}
                      {game.id === 'wordle' && (
                        <div className="mt-4 space-y-3 rounded-xl border-2 border-[#2a3650] bg-[#0f131d] p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#d4ff2a]" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={wordleSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-[#d4ff2a] text-[#0b0d12]"
                            onChange={(theme) =>
                              onUpdateWordleSettings({ theme })
                            }
                          />
                          <div>
                            <span className="mb-1 block text-[11px] font-semibold text-slate-400">
                              Wortl&auml;nge
                            </span>
                            <div className="grid grid-cols-3 gap-1.5">
                              {WORDLE_LENGTH_OPTIONS.map((opt) => (
                                <button
                                  key={String(opt.value)}
                                  type="button"
                                  disabled={!isHost}
                                  onClick={() =>
                                    onUpdateWordleSettings({
                                      wordLength: opt.value,
                                    })
                                  }
                                  className={`rounded-lg border-2 px-2 py-1.5 text-xs font-extrabold transition ${
                                    wordleSettings.wordLength === opt.value
                                      ? 'border-black bg-[#d4ff2a] text-[#0b0d12] shadow-[2px_2px_0_#000]'
                                      : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#d4ff2a]'
                                  } disabled:cursor-default`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <span className="mb-1 block text-[11px] font-semibold text-slate-400">
                              Runden
                            </span>
                            <div className="grid grid-cols-3 gap-1.5">
                              {WORDLE_ROUND_OPTIONS.map((count) => (
                                <button
                                  key={count}
                                  type="button"
                                  disabled={!isHost}
                                  onClick={() =>
                                    onUpdateWordleSettings({ rounds: count })
                                  }
                                  className={`rounded-lg border-2 px-2 py-1.5 font-mono text-xs font-extrabold transition ${
                                    wordleSettings.rounds === count
                                      ? 'border-black bg-[#d4ff2a] text-[#0b0d12] shadow-[2px_2px_0_#000]'
                                      : 'border-[#2e3a54] bg-[#141925] text-slate-300 hover:border-[#d4ff2a]'
                                  } disabled:cursor-default`}
                                >
                                  {count} Runden
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Lobby-Einstellungen + Team-/Rollenwahl: Codenames */}
                      {isCodenames && (
                        <div className="mt-4 space-y-4 rounded-xl border-2 border-[#2a3650] bg-[#0f131d] p-3.5 sm:p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300">
                              <SlidersHorizontal className="h-3.5 w-3.5 text-[#ff4d8d]" />
                              <span>Einstellungen &amp; Teams</span>
                            </div>

                            {isHost && (
                              <button
                                type="button"
                                onClick={onRandomizeCodenamesTeams}
                                className="nb-btn nb-btn-dark px-3 py-1.5 text-xs"
                              >
                                <Shuffle className="h-3.5 w-3.5 text-[#22d3ee]" />
                                <span>Zuf&auml;llig mischen</span>
                              </button>
                            )}
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <span className="mb-1.5 block text-xs font-semibold text-slate-400">
                                Wortpaket
                              </span>
                              <ThemeSelector
                                value={cnSettings.theme}
                                disabled={!isHost}
                                activeClass="bg-[#ff4d8d] text-[#0b0d12]"
                                onChange={(theme) =>
                                  onUpdateCodenamesSettings({ theme })
                                }
                              />
                            </div>

                            <div className="flex items-center justify-between rounded-xl border-2 border-[#2e3a54] bg-[#141925] px-3 py-2">
                              <span className="text-xs font-bold text-slate-200">
                                Schwarzer Attent&auml;ter
                              </span>
                              <button
                                type="button"
                                disabled={!isHost}
                                onClick={() =>
                                  onUpdateCodenamesSettings({
                                    assassinEnabled: !cnSettings.assassinEnabled,
                                  })
                                }
                                className={`nb-badge cursor-pointer px-2.5 py-0.5 text-xs ${
                                  cnSettings.assassinEnabled
                                    ? 'nb-badge-lime'
                                    : 'nb-badge-dark'
                                } disabled:cursor-default`}
                              >
                                {cnSettings.assassinEnabled ? 'An' : 'Aus'}
                              </button>
                            </div>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-2 rounded-xl border-2 border-[#ff4d8d] bg-[#1d1220] p-3 shadow-[3px_3px_0_#000]">
                              <p className="text-xs font-black uppercase tracking-wider text-[#ff73a5]">
                                Team Rot ({redMembers.length})
                              </p>
                              <div className="space-y-1.5">
                                {redMembers.length > 0 ? (
                                  redMembers.map((p) => {
                                    const role = cnAssignments[p.id]?.role;
                                    return (
                                      <div
                                        key={p.id}
                                        className="flex items-center justify-between rounded-lg border border-[#3a253f] bg-[#0f131d] px-2.5 py-1.5 text-xs"
                                      >
                                        <span className="truncate font-bold text-white">
                                          {p.name}
                                        </span>
                                        <span
                                          className={`inline-flex shrink-0 items-center gap-1 font-extrabold ${
                                            role === 'spymaster'
                                              ? 'text-[#fbbf24]'
                                              : 'text-slate-300'
                                          }`}
                                        >
                                          {role === 'spymaster' ? (
                                            <>
                                              <Eye className="h-3 w-3" /> Chef
                                            </>
                                          ) : (
                                            <>
                                              <Search className="h-3 w-3" />{' '}
                                              Ermittler
                                            </>
                                          )}
                                        </span>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <p className="text-xs text-slate-400">
                                    Noch leer
                                  </p>
                                )}
                              </div>
                              <div className="grid grid-cols-2 gap-1.5 pt-1">
                                <button
                                  type="button"
                                  disabled={isMySpectator}
                                  onClick={() =>
                                    onSetCodenamesAssignment('red', 'spymaster')
                                  }
                                  className={`nb-btn px-2 py-1.5 text-[11px] ${
                                    myCnAssign?.team === 'red' &&
                                    myCnAssign?.role === 'spymaster'
                                      ? 'nb-btn-coral'
                                      : 'nb-btn-dark text-[#ff73a5]'
                                  }`}
                                >
                                  Als Chef
                                </button>
                                <button
                                  type="button"
                                  disabled={isMySpectator}
                                  onClick={() =>
                                    onSetCodenamesAssignment('red', 'operative')
                                  }
                                  className={`nb-btn px-2 py-1.5 text-[11px] ${
                                    myCnAssign?.team === 'red' &&
                                    myCnAssign?.role === 'operative'
                                      ? 'nb-btn-coral'
                                      : 'nb-btn-dark text-[#ff73a5]'
                                  }`}
                                >
                                  Als Ermittler
                                </button>
                              </div>
                            </div>

                            <div className="space-y-2 rounded-xl border-2 border-[#22d3ee] bg-[#101c28] p-3 shadow-[3px_3px_0_#000]">
                              <p className="text-xs font-black uppercase tracking-wider text-[#22d3ee]">
                                Team Blau ({blueMembers.length})
                              </p>
                              <div className="space-y-1.5">
                                {blueMembers.length > 0 ? (
                                  blueMembers.map((p) => {
                                    const role = cnAssignments[p.id]?.role;
                                    return (
                                      <div
                                        key={p.id}
                                        className="flex items-center justify-between rounded-lg border border-[#1f3b4d] bg-[#0f131d] px-2.5 py-1.5 text-xs"
                                      >
                                        <span className="truncate font-bold text-white">
                                          {p.name}
                                        </span>
                                        <span
                                          className={`inline-flex shrink-0 items-center gap-1 font-extrabold ${
                                            role === 'spymaster'
                                              ? 'text-[#fbbf24]'
                                              : 'text-slate-300'
                                          }`}
                                        >
                                          {role === 'spymaster' ? (
                                            <>
                                              <Eye className="h-3 w-3" /> Chef
                                            </>
                                          ) : (
                                            <>
                                              <Search className="h-3 w-3" />{' '}
                                              Ermittler
                                            </>
                                          )}
                                        </span>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <p className="text-xs text-slate-400">
                                    Noch leer
                                  </p>
                                )}
                              </div>
                              <div className="grid grid-cols-2 gap-1.5 pt-1">
                                <button
                                  type="button"
                                  disabled={isMySpectator}
                                  onClick={() =>
                                    onSetCodenamesAssignment('blue', 'spymaster')
                                  }
                                  className={`nb-btn px-2 py-1.5 text-[11px] ${
                                    myCnAssign?.team === 'blue' &&
                                    myCnAssign?.role === 'spymaster'
                                      ? 'nb-btn-cyan'
                                      : 'nb-btn-dark text-[#22d3ee]'
                                  }`}
                                >
                                  Als Chef
                                </button>
                                <button
                                  type="button"
                                  disabled={isMySpectator}
                                  onClick={() =>
                                    onSetCodenamesAssignment('blue', 'operative')
                                  }
                                  className={`nb-btn px-2 py-1.5 text-[11px] ${
                                    myCnAssign?.team === 'blue' &&
                                    myCnAssign?.role === 'operative'
                                      ? 'nb-btn-cyan'
                                      : 'nb-btn-dark text-[#22d3ee]'
                                  }`}
                                >
                                  Als Ermittler
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#263149] pt-4">
                      <span className="nb-badge nb-badge-dark font-mono text-[11px]">
                        {effectiveMinPlayers}&ndash;{game.maxPlayers} Spieler
                      </span>

                      {isHost ? (
                        <button
                          type="button"
                          disabled={!canStart}
                          onClick={() => onStartGame(game.id)}
                          className={`nb-btn shrink-0 px-4 py-2 text-xs ${
                            isRanked ? 'nb-btn-amber' : 'nb-btn-lime'
                          }`}
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>{startLabel}</span>
                        </button>
                      ) : (
                        <span className="text-xs font-bold text-slate-400">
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
      </div>
    </main>
  );
}
