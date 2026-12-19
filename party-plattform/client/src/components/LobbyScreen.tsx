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
  { value: 'easy', label: 'Bekannte Länder' },
  { value: 'mixed', label: 'Alle Länder' },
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
          className={`rounded-lg px-2 py-1.5 text-xs font-bold transition ${
            value === opt.value
              ? activeClass
              : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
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
      // Fallback für ältere Browser / unsichere HTTP-Kontexte im lokalen WLAN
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
      setPinError('Bitte gib eine 4-stellige PIN (0000–9999) ein.');
      return;
    }

    setPinSubmitting(true);
    onRankingAuth(myPlayer.name, pinInput, (res) => {
      setPinSubmitting(false);
      if (res.ok && res.data) {
        setPinInput('');
        setPinSuccess(
          res.data.created
            ? `Neues Wettkampf-Profil „${res.data.profile.name}“ erstellt (1000 Elo)!`
            : `Profil „${res.data.profile.name}“ geladen (${res.data.profile.solo.elo} Elo).`
        );
      } else {
        setPinError(res.error ?? 'PIN-Prüfung fehlgeschlagen.');
      }
    });
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <div
        className={`rounded-3xl transition ${
          isRanked
            ? 'border border-amber-500/40 bg-gradient-to-b from-amber-500/5 via-transparent to-transparent p-4 shadow-[0_0_40px_-15px_rgba(245,158,11,0.35)] sm:p-5'
            : ''
        }`}
      >
        {error && (
          <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {/* Modus-Leiste: Locker vs. Wettkampf (Ranked) */}
        <div
          className={`mb-6 flex flex-col justify-between gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center ${
            isRanked
              ? 'border-amber-500/50 bg-amber-500/10'
              : 'border-slate-800 bg-slate-900/90'
          }`}
        >
          <div>
            <div className="flex items-center gap-2">
              <Trophy
                className={`h-4 w-4 ${
                  isRanked ? 'text-amber-400' : 'text-slate-400'
                }`}
              />
              <span className="text-sm font-extrabold text-white">
                {isRanked ? 'Wettkampf (Ranked) aktiv' : 'Lockerer Spieleabend'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {isRanked
                ? 'Abgeschlossene Matches fließen automatisch ins dauerhafte Elo-Ranking ein. Alle Spieler benötigen ihre 4-stellige PIN.'
                : 'Kein Elo, keine PIN – einfach direkt drauflos spielen.'}
            </p>
          </div>

          <div className="inline-grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/90 p-1">
            <button
              type="button"
              disabled={!isHost}
              onClick={() => onSetMatchMode('locker')}
              className={`rounded-lg px-3.5 py-2 text-xs font-extrabold transition ${
                !isRanked
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              } disabled:cursor-default`}
            >
              Locker
            </button>
            <button
              type="button"
              disabled={!isHost}
              onClick={() => onSetMatchMode('ranked')}
              className={`rounded-lg px-3.5 py-2 text-xs font-extrabold transition ${
                isRanked
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-amber-200'
              } disabled:cursor-default`}
            >
              🏆 Wettkampf
            </button>
          </div>
        </div>

        {/* Kompakte PIN-Verifizierung im Wettkampf-Modus */}
        {isRanked && myPlayer && (
          <div
            className={`mb-6 rounded-2xl border p-4 ${
              isMySpectator
                ? 'border-sky-500/40 bg-sky-500/10'
                : myPlayer.rankedVerified
                ? 'border-emerald-500/40 bg-emerald-500/10'
                : 'border-amber-500/50 bg-slate-900/95'
            }`}
          >
            {isMySpectator ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-sky-200">
                <span>
                  👁 Du bist als Zuschauer dabei – für Zuschauer ist keine
                  Wettkampf-PIN erforderlich.
                </span>
              </div>
            ) : myPlayer.rankedVerified ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2 font-bold text-emerald-300">
                  <ShieldCheck className="h-5 w-5" />
                  <span>
                    Dein Wettkampf-Profil „{myPlayer.name}“ ist verifiziert!
                  </span>
                </div>
                {myPlayer.soloElo !== null && (
                  <span className="rounded-lg bg-slate-950/80 px-3 py-1 font-mono text-xs font-extrabold text-amber-300">
                    Solo-Elo: {myPlayer.soloElo}
                  </span>
                )}
              </div>
            ) : (
              <form
                onSubmit={handlePinSubmit}
                className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-extrabold text-amber-300">
                    <KeyRound className="h-4 w-4" />
                    <span>
                      4-stellige PIN für „{myPlayer.name}“ bestätigen
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Neuer Name? Deine gewählte PIN legt dein Profil an. Bekannter
                    Name? Gib deine bestehende PIN ein.
                  </p>
                </div>

                <div className="flex items-center gap-2">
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
                    className="w-28 rounded-xl border border-amber-500/40 bg-slate-950 px-3 py-2.5 text-center font-mono text-base font-black tracking-widest text-white placeholder-slate-600 outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={pinSubmitting || pinInput.length !== 4}
                    className="rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {pinSubmitting ? 'Prüft…' : 'Bestätigen'}
                  </button>
                </div>
              </form>
            )}

            {pinError && (
              <p className="mt-2 text-xs font-semibold text-rose-400">
                {pinError}
              </p>
            )}
            {pinSuccess && (
              <p className="mt-2 text-xs font-semibold text-emerald-300">
                {pinSuccess}
              </p>
            )}

            {unverifiedConnected.length > 0 && (
              <p className="mt-2.5 border-t border-slate-800/80 pt-2.5 text-xs text-amber-200/90">
                Warten auf PIN-Verifizierung:{' '}
                <strong>
                  {unverifiedConnected.map((p) => p.name).join(', ')}
                </strong>
              </p>
            )}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Linke Spalte: Spielerliste, Raum-Einladung & Globales Scoreboard */}
          <section className="space-y-4 lg:col-span-4">
            <div
              className={`rounded-2xl border bg-slate-900/90 p-5 ${
                isRanked ? 'border-amber-500/35' : 'border-slate-800'
              }`}
            >
              {/* Einladungs-Zeile: Raumcode + Ein-Klick-Link kopieren */}
              <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-2.5">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                    Raum-Code
                  </span>
                  <span className="font-mono text-base font-black tracking-widest text-white">
                    {roomState.roomCode}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                    inviteCopied
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-indigo-400/40 bg-indigo-600/80 text-white hover:bg-indigo-500'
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

              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-indigo-400" />
                  <h2 className="font-bold text-white">
                    Spieler ({roomState.players.length}/10)
                  </h2>
                  {spectatorCount > 0 && (
                    <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-300">
                      👁 {spectatorCount}
                    </span>
                  )}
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

              {myPlayer && (
                <button
                  type="button"
                  disabled={!onToggleSpectator}
                  onClick={() => onToggleSpectator?.()}
                  className={`mb-4 flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    isMySpectator
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                      : 'border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20'
                  }`}
                >
                  <span>{isMySpectator ? '▶' : '👁'}</span>
                  <span>
                    {isMySpectator
                      ? 'Mitspielen (Zuschauen beenden)'
                      : 'Zuschauen'}
                  </span>
                </button>
              )}

              <ul className="space-y-2.5">
                {sortedPlayers.map((player, idx) => {
                  const isMe = player.id === roomState.myPlayerId;
                  return (
                    <li
                      key={player.id}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                        isMe
                          ? 'border-indigo-500/50 bg-indigo-500/10'
                          : 'border-slate-800 bg-slate-950/70'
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
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                player.connected
                                  ? 'bg-emerald-400'
                                  : 'bg-slate-600'
                              }`}
                            />
                            <span className="truncate font-semibold text-white">
                              {player.name}
                              {isMe && (
                                <span className="ml-1 text-xs font-normal text-indigo-300">
                                  (Du)
                                </span>
                              )}
                            </span>
                          </div>

                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            {player.isHost && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                <Crown className="h-2.5 w-2.5" />
                                Host
                              </span>
                            )}
                            {player.isSpectator && (
                              <span className="inline-flex items-center gap-1 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                                <span>👁</span>
                                <span>Zuschauer</span>
                              </span>
                            )}
                            {isRanked && !player.isSpectator && (
                              <span
                                className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  player.rankedVerified
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-amber-500/15 text-amber-300'
                                }`}
                              >
                                {player.rankedVerified ? (
                                  <>
                                    <CheckCircle2 className="h-2.5 w-2.5" />
                                    PIN ✓
                                  </>
                                ) : (
                                  <>
                                    <Lock className="h-2.5 w-2.5" />
                                    PIN fehlt
                                  </>
                                )}
                              </span>
                            )}
                            {player.soloElo !== null && (
                              <span className="font-mono text-[10px] font-bold text-slate-400">
                                {player.soloElo} Elo
                              </span>
                            )}
                          </div>
                        </div>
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
                Schicke den Einladungslink einfach in den Discord-Chat. Punkte
                werden über alle Minispiele gesammelt.
              </p>
            </div>
          </section>

          {/* Rechte Spalte: Spielauswahl + Einstellungen */}
          <section className="lg:col-span-8">
            <div className="mb-4">
              <h2 className="text-xl font-extrabold text-white">
                Minispiel wählen
              </h2>
              <p className="text-sm text-slate-400">
                {isHost
                  ? 'Du bist der Host. Wähle ein Spiel und passe ggf. die Optionen an.'
                  : 'Warte darauf, dass der Host ein Minispiel startet (bei Codenames kannst du schon dein Team wählen).'}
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
                  startLabel = 'Bald verfügbar';
                } else if (!enoughPlayers) {
                  startLabel = `Min. ${effectiveMinPlayers} Spieler`;
                } else if (!allRankedReady) {
                  startLabel = 'PINs fehlen';
                }

                return (
                  <div
                    key={game.id}
                    className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                      isCodenames ? 'sm:col-span-2' : ''
                    } ${
                      game.implemented
                        ? isRanked
                          ? 'border-amber-500/35 bg-slate-900/90 hover:border-amber-400/70'
                          : 'border-slate-700 bg-slate-900/90 hover:border-indigo-500/60'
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

                      {/* Lobby-Einstellungen: Imposter */}
                      {game.id === 'chameleon' && (
                        <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-400" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={chamSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-indigo-600 text-white"
                            onChange={(theme) =>
                              onUpdateChameleonSettings({ theme })
                            }
                          />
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
                              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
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

                      {/* Lobby-Einstellungen: Fragen-Imposter */}
                      {game.id === 'question-imposter' && (
                        <div className="mt-4 space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-violet-400" />
                            <span>Fragenpaket</span>
                          </div>
                          <ThemeSelector
                            value={qiSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-violet-600 text-white"
                            onChange={(theme) =>
                              onUpdateQuestionImposterSettings({ theme })
                            }
                          />
                        </div>
                      )}

                      {/* Lobby-Einstellungen: Wavelength */}
                      {game.id === 'wavelength' && (
                        <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={wlSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-sky-600 text-white"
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
                                className={`rounded-lg px-2 py-1.5 font-mono text-xs font-bold transition ${
                                  wlSettings.rounds === count
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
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
                        <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={qdSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-amber-600 text-white"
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
                                className={`rounded-lg px-2 py-1.5 font-mono text-xs font-bold transition ${
                                  qdSettings.rounds === count
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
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
                        <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-fuchsia-400" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={pmSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-fuchsia-600 text-white"
                            onChange={(theme) =>
                              onUpdatePantomimeSettings({ theme })
                            }
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="mb-1 block text-[11px] text-slate-400">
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
                                    className={`rounded-lg px-1.5 py-1.5 font-mono text-xs font-bold transition ${
                                      pmSettings.roundSeconds === sec
                                        ? 'bg-fuchsia-600 text-white'
                                        : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                                    } disabled:cursor-default`}
                                  >
                                    {sec}s
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div>
                              <span className="mb-1 block text-[11px] text-slate-400">
                                Überspringen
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
                                    className={`rounded-lg px-1.5 py-1.5 font-mono text-xs font-bold transition ${
                                      pmSettings.skipsAllowed === skips
                                        ? 'bg-fuchsia-600 text-white'
                                        : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                                    } disabled:cursor-default`}
                                  >
                                    {skips}×
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Lobby-Einstellungen: Higher/Lower */}
                      {game.id === 'higher-lower' && (
                        <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-teal-400" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={hlSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-teal-600 text-white"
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
                                className={`rounded-lg px-2 py-1.5 font-mono text-xs font-bold transition ${
                                  hlSettings.rounds === count
                                    ? 'bg-teal-600 text-white'
                                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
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
                        <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400" />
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
                                className={`rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                                  geoSettings.difficulty === opt.value
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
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
                                className={`rounded-lg px-2 py-1.5 font-mono text-xs font-bold transition ${
                                  geoSettings.rounds === count
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                                } disabled:cursor-default`}
                              >
                                {count} Länder
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Lobby-Einstellungen: Stadt, Land, Fluss */}
                      {game.id === 'stadt-land-fluss' && (
                        <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-400" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={slfSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-cyan-600 text-white"
                            onChange={(theme) =>
                              onUpdateStadtLandFlussSettings({ theme })
                            }
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="mb-1 block text-[11px] text-slate-400">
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
                                    className={`rounded-lg px-1.5 py-1.5 font-mono text-xs font-bold transition ${
                                      slfSettings.rounds === count
                                        ? 'bg-cyan-600 text-white'
                                        : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                                    } disabled:cursor-default`}
                                  >
                                    {count}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div>
                              <span className="mb-1 block text-[11px] text-slate-400">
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
                                    className={`rounded-lg px-1.5 py-1.5 font-mono text-xs font-bold transition ${
                                      slfSettings.roundSeconds === sec
                                        ? 'bg-cyan-600 text-white'
                                        : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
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
                        <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-orange-400" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={tbSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-orange-600 text-white"
                            onChange={(theme) => onUpdateTabuSettings({ theme })}
                          />
                          <div>
                            <span className="mb-1.5 block text-xs text-slate-400">
                              Zeit pro Erklärer-Zug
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
                                  className={`rounded-lg px-2 py-1.5 font-mono text-xs font-bold transition ${
                                    tbSettings.roundSeconds === sec
                                      ? 'bg-orange-600 text-white'
                                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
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
                        <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-lime-400" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={joSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-lime-600 text-slate-950"
                            onChange={(theme) =>
                              onUpdateJustOneSettings({ theme })
                            }
                          />
                          <div>
                            <span className="mb-1.5 block text-xs text-slate-400">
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
                                  className={`rounded-lg px-2 py-1.5 font-mono text-xs font-bold transition ${
                                    joSettings.rounds === count
                                      ? 'bg-lime-600 text-slate-950'
                                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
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
                        <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400" />
                            <span>Einstellungen</span>
                          </div>
                          <ThemeSelector
                            value={wordleSettings.theme}
                            disabled={!isHost}
                            activeClass="bg-emerald-600 text-white"
                            onChange={(theme) =>
                              onUpdateWordleSettings({ theme })
                            }
                          />
                          <div>
                            <span className="mb-1 block text-[11px] text-slate-400">
                              Wortlänge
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
                                  className={`rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                                    wordleSettings.wordLength === opt.value
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                                  } disabled:cursor-default`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <span className="mb-1 block text-[11px] text-slate-400">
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
                                  className={`rounded-lg px-2 py-1.5 font-mono text-xs font-bold transition ${
                                    wordleSettings.rounds === count
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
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
                        <div className="mt-4 space-y-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                              <SlidersHorizontal className="h-3.5 w-3.5 text-rose-400" />
                              <span>Einstellungen & Teams</span>
                            </div>

                            {isHost && (
                              <button
                                type="button"
                                onClick={onRandomizeCodenamesTeams}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-bold text-slate-200 transition hover:border-indigo-400 hover:text-white"
                              >
                                <Shuffle className="h-3.5 w-3.5" />
                                <span>Zufällig mischen</span>
                              </button>
                            )}
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <span className="mb-1.5 block text-xs text-slate-400">
                                Wortpaket
                              </span>
                              <ThemeSelector
                                value={cnSettings.theme}
                                disabled={!isHost}
                                activeClass="bg-rose-600 text-white"
                                onChange={(theme) =>
                                  onUpdateCodenamesSettings({ theme })
                                }
                              />
                            </div>

                            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2">
                              <span className="text-xs text-slate-300">
                                Schwarzer Attentäter
                              </span>
                              <button
                                type="button"
                                disabled={!isHost}
                                onClick={() =>
                                  onUpdateCodenamesSettings({
                                    assassinEnabled: !cnSettings.assassinEnabled,
                                  })
                                }
                                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                  cnSettings.assassinEnabled
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-slate-800 text-slate-400'
                                } disabled:cursor-default`}
                              >
                                {cnSettings.assassinEnabled ? 'An' : 'Aus'}
                              </button>
                            </div>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-2 rounded-xl border border-rose-500/30 bg-rose-950/20 p-3">
                              <p className="text-xs font-extrabold uppercase tracking-wider text-rose-300">
                                Team Rot ({redMembers.length})
                              </p>
                              <div className="space-y-1">
                                {redMembers.length > 0 ? (
                                  redMembers.map((p) => {
                                    const role = cnAssignments[p.id]?.role;
                                    return (
                                      <div
                                        key={p.id}
                                        className="flex items-center justify-between rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-xs"
                                      >
                                        <span className="font-semibold text-white">
                                          {p.name}
                                        </span>
                                        <span
                                          className={`inline-flex items-center gap-1 font-bold ${
                                            role === 'spymaster'
                                              ? 'text-amber-300'
                                              : 'text-slate-400'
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
                                  <p className="text-xs text-slate-500">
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
                                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                    myCnAssign?.team === 'red' &&
                                    myCnAssign?.role === 'spymaster'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-slate-900 text-rose-200 hover:bg-rose-900/50'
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
                                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                    myCnAssign?.team === 'red' &&
                                    myCnAssign?.role === 'operative'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-slate-900 text-rose-200 hover:bg-rose-900/50'
                                  }`}
                                >
                                  Als Ermittler
                                </button>
                              </div>
                            </div>

                            <div className="space-y-2 rounded-xl border border-sky-500/30 bg-sky-950/20 p-3">
                              <p className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
                                Team Blau ({blueMembers.length})
                              </p>
                              <div className="space-y-1">
                                {blueMembers.length > 0 ? (
                                  blueMembers.map((p) => {
                                    const role = cnAssignments[p.id]?.role;
                                    return (
                                      <div
                                        key={p.id}
                                        className="flex items-center justify-between rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-xs"
                                      >
                                        <span className="font-semibold text-white">
                                          {p.name}
                                        </span>
                                        <span
                                          className={`inline-flex items-center gap-1 font-bold ${
                                            role === 'spymaster'
                                              ? 'text-amber-300'
                                              : 'text-slate-400'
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
                                  <p className="text-xs text-slate-500">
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
                                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                    myCnAssign?.team === 'blue' &&
                                    myCnAssign?.role === 'spymaster'
                                      ? 'bg-sky-600 text-white'
                                      : 'bg-slate-900 text-sky-200 hover:bg-sky-900/50'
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
                                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                    myCnAssign?.team === 'blue' &&
                                    myCnAssign?.role === 'operative'
                                      ? 'bg-sky-600 text-white'
                                      : 'bg-slate-900 text-sky-200 hover:bg-sky-900/50'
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

                    <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
                      <span className="text-xs text-slate-500">
                        {effectiveMinPlayers}–{game.maxPlayers} Spieler
                      </span>

                      {isHost ? (
                        <button
                          disabled={!canStart}
                          onClick={() => onStartGame(game.id)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 ${
                            isRanked
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                              : 'bg-indigo-600 text-white hover:bg-indigo-500'
                          }`}
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>{startLabel}</span>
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
      </div>
    </main>
  );
}

