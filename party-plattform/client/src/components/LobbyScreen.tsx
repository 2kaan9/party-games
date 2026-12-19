import { CSSProperties, FormEvent, ReactNode, useEffect, useState } from 'react';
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
  X,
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

type GameCategory = 'all' | 'bluff' | 'words' | 'teams-quiz';

interface GameVisualMeta {
  icon: string;
  categories: Exclude<GameCategory, 'all'>[];
  cardBg: string;
  cardBorder: string;
  iconBorder: string;
  edgeColor: string;
  hoverBorder: string;
}

const CATEGORY_FILTERS: { id: GameCategory; label: string }[] = [
  { id: 'all', label: 'Alle' },
  { id: 'bluff', label: 'Bluff & Raten' },
  { id: 'words', label: 'W\u00f6rter' },
  { id: 'teams-quiz', label: 'Teams & Quiz' },
];

const GAME_VISUALS: Record<GameId, GameVisualMeta> = {
  'bluff-pool': {
    icon: '\u{1F3AD}',
    categories: ['bluff'],
    cardBg: '#F4F0FF',
    cardBorder: '#DDD6FE',
    iconBorder: '#8B5CF6',
    edgeColor: '#8B5CF6',
    hoverBorder: '#A78BFA',
  },
  chameleon: {
    icon: '\u{1F98E}',
    categories: ['bluff'],
    cardBg: '#FFF1EC',
    cardBorder: '#FED7CA',
    iconBorder: '#FF6B57',
    edgeColor: '#FF6B57',
    hoverBorder: '#FB927A',
  },
  'question-imposter': {
    icon: '\u{2753}',
    categories: ['bluff'],
    cardBg: '#FFF0F3',
    cardBorder: '#FECDD3',
    iconBorder: '#F43F5E',
    edgeColor: '#F43F5E',
    hoverBorder: '#FB7185',
  },
  wavelength: {
    icon: '\u{1F30A}',
    categories: ['bluff', 'teams-quiz'],
    cardBg: '#EEF7FF',
    cardBorder: '#BAE6FD',
    iconBorder: '#0EA5E9',
    edgeColor: '#0EA5E9',
    hoverBorder: '#38BDF8',
  },
  codenames: {
    icon: '\u{1F575}\u{FE0F}',
    categories: ['words', 'teams-quiz'],
    cardBg: '#FFF8E6',
    cardBorder: '#FDE68A',
    iconBorder: '#F59E0B',
    edgeColor: '#F59E0B',
    hoverBorder: '#FBBF24',
  },
  'quiz-duell': {
    icon: '\u{26A1}',
    categories: ['teams-quiz'],
    cardBg: '#FEFCE8',
    cardBorder: '#FEF08A',
    iconBorder: '#EAB308',
    edgeColor: '#EAB308',
    hoverBorder: '#FACC15',
  },
  pantomime: {
    icon: '\u{1F64C}',
    categories: ['bluff', 'teams-quiz'],
    cardBg: '#FDF0F6',
    cardBorder: '#FBCFE8',
    iconBorder: '#EC4899',
    edgeColor: '#EC4899',
    hoverBorder: '#F472B6',
  },
  'higher-lower': {
    icon: '\u{1F4C8}',
    categories: ['bluff', 'teams-quiz'],
    cardBg: '#EEFCF5',
    cardBorder: '#A7F3D0',
    iconBorder: '#10B981',
    edgeColor: '#10B981',
    hoverBorder: '#34D399',
  },
  worldle: {
    icon: '\u{1F30D}',
    categories: ['bluff'],
    cardBg: '#ECFBFA',
    cardBorder: '#99F6E4',
    iconBorder: '#14B8A6',
    edgeColor: '#14B8A6',
    hoverBorder: '#2DD4BF',
  },
  'stadt-land-fluss': {
    icon: '\u{270F}\u{FE0F}',
    categories: ['words'],
    cardBg: '#FFF4E8',
    cardBorder: '#FED7AA',
    iconBorder: '#F97316',
    edgeColor: '#F97316',
    hoverBorder: '#FB923C',
  },
  tabu: {
    icon: '\u{1F910}',
    categories: ['words', 'teams-quiz'],
    cardBg: '#FDF2F8',
    cardBorder: '#FBCFE8',
    iconBorder: '#EC4899',
    edgeColor: '#EC4899',
    hoverBorder: '#F472B6',
  },
  'just-one': {
    icon: '\u{1F4A1}',
    categories: ['words', 'teams-quiz'],
    cardBg: '#F4FCEB',
    cardBorder: '#D9F99D',
    iconBorder: '#84CC16',
    edgeColor: '#84CC16',
    hoverBorder: '#A3E635',
  },
  wordle: {
    icon: '\u{1F524}',
    categories: ['words'],
    cardBg: '#EFFCF2',
    cardBorder: '#BBF7D0',
    iconBorder: '#22C55E',
    edgeColor: '#22C55E',
    hoverBorder: '#4ADE80',
  },
};

const FALLBACK_VISUAL: GameVisualMeta = {
  icon: '\u{1F3AE}',
  categories: ['bluff'],
  cardBg: '#F6F3EC',
  cardBorder: '#E2DCD0',
  iconBorder: '#FF6B57',
  edgeColor: '#FF6B57',
  hoverBorder: '#FCA5A5',
};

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
  onChange,
}: {
  value: ChameleonTheme;
  disabled: boolean;
  onChange: (theme: ChameleonTheme) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {THEME_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          disabled={disabled}
          onClick={() => onChange(opt.value)}
          className={`rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition ${
            value === opt.value
              ? 'border-teal-500 border-b-[3px] border-b-teal-600 bg-teal-400 text-slate-900'
              : 'border-[#E2DCD0] border-b-[3px] border-b-[#CFC8BA] bg-[#FAF7F1] text-slate-600 hover:bg-white hover:text-slate-900'
          } disabled:cursor-default disabled:opacity-75`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function OptionPillButton({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-xl border-2 px-2.5 py-2 font-mono text-xs font-extrabold transition ${
        active
          ? 'border-teal-500 border-b-[3px] border-b-teal-600 bg-teal-400 text-slate-900'
          : 'border-[#E2DCD0] border-b-[3px] border-b-[#CFC8BA] bg-[#FAF7F1] text-slate-600 hover:bg-white hover:text-slate-900'
      } disabled:cursor-default disabled:opacity-75`}
    >
      {children}
    </button>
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
  const [selectedGameId, setSelectedGameId] = useState<GameId | null>(null);
  const [activeCategory, setActiveCategory] = useState<GameCategory>('all');

  useEffect(() => {
    if (!selectedGameId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedGameId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedGameId]);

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

  const selectedGame = selectedGameId
    ? roomState.availableGames.find((g) => g.id === selectedGameId) ?? null
    : null;

  const filteredGames =
    activeCategory === 'all'
      ? roomState.availableGames
      : roomState.availableGames.filter((game) => {
          const visual = GAME_VISUALS[game.id] ?? FALLBACK_VISUAL;
          return visual.categories.includes(activeCategory);
        });

  const handleCopyInviteLink = async () => {
    const inviteUrl = `${window.location.origin}?room=${roomState.roomCode}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 1800);
    } catch {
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
      setPinError('Bitte gib eine 4-stellige PIN (0000\u20139999) ein.');
      return;
    }

    setPinSubmitting(true);
    onRankingAuth(myPlayer.name, pinInput, (res) => {
      setPinSubmitting(false);
      if (res.ok && res.data) {
        setPinInput('');
        setPinSuccess(
          res.data.created
            ? `Profil \u201e${res.data.profile.name}\u201c erstellt (1000 Elo).`
            : `Verifiziert (${res.data.profile.solo.elo} Elo).`
        );
      } else {
        setPinError(res.error ?? 'PIN-Pr\u00fcfung fehlgeschlagen.');
      }
    });
  };

  const getStartStatus = (game: ClientRoomState['availableGames'][number]) => {
    const effectiveMinPlayers = isRanked
      ? Math.max(2, game.minPlayers)
      : game.minPlayers;
    const enoughPlayers = connectedCount >= effectiveMinPlayers;
    const canStart =
      isHost && game.implemented && enoughPlayers && allRankedReady;

    let startLabel = 'Spiel starten';
    if (!game.implemented) {
      startLabel = 'Bald verf\u00fcgbar';
    } else if (!enoughPlayers) {
      startLabel = `Min. ${effectiveMinPlayers} Spieler`;
    } else if (!allRankedReady) {
      startLabel = 'PINs fehlen';
    }

    return { effectiveMinPlayers, enoughPlayers, canStart, startLabel };
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      {error && !selectedGame && (
        <div className="nb-alert-box mb-5 text-sm shadow-md">{error}</div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Linke Spalte (Sticky): Soft-Creme Brettspiel-Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-4">
          <div className="nb-card space-y-4 rounded-2xl p-5 text-slate-800">
            {/* Raumcode + Link kopieren */}
            <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-sky-200 bg-sky-50/90 px-3.5 py-2.5">
              <div className="min-w-0">
                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-sky-700">
                  Raum-Code
                </span>
                <span className="font-mono text-lg font-black tracking-widest text-slate-900">
                  {roomState.roomCode}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCopyInviteLink}
                className={`nb-btn shrink-0 px-3 py-1.5 text-xs ${
                  inviteCopied ? 'nb-btn-cyan' : 'nb-btn-dark'
                }`}
              >
                {inviteCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Kopiert!</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5 text-sky-600" />
                    <span>Link kopieren</span>
                  </>
                )}
              </button>
            </div>

            {/* Kompakter Locker / Wettkampf-Umschalter */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border-2 border-[#E2DCD0] bg-[#EFEAE0] p-1">
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => onSetMatchMode('locker')}
                  className={`font-display rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    !isRanked
                      ? 'border border-teal-500 bg-teal-400 text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  } disabled:cursor-default`}
                >
                  Locker
                </button>
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => onSetMatchMode('ranked')}
                  className={`font-display inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    isRanked
                      ? 'border border-amber-500 bg-amber-300 text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  } disabled:cursor-default`}
                >
                  <Trophy className="h-3 w-3" />
                  <span>Wettkampf</span>
                </button>
              </div>
              <p className="text-xs font-semibold leading-relaxed text-slate-500">
                {isRanked
                  ? 'Ranked aktiv: Matches z\u00e4hlen f\u00fcrs Elo-Ranking (4-stellige PIN n\u00f6tig).'
                  : 'Lockerer Spieleabend ohne Elo und ohne PIN.'}
              </p>
            </div>

            {/* Kompakte Inline-PIN-Verifizierung direkt in der Sidebar */}
            {isRanked && myPlayer && (
              <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-3 text-xs">
                {isMySpectator ? (
                  <p className="flex items-center gap-1.5 font-bold text-teal-800">
                    <Eye className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                    <span>Als Zuschauer brauchst du keine PIN.</span>
                  </p>
                ) : myPlayer.rankedVerified ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700">
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      <span>PIN best&auml;tigt</span>
                    </span>
                    {myPlayer.soloElo !== null && (
                      <span className="nb-badge nb-badge-amber font-mono">
                        {myPlayer.soloElo} Elo
                      </span>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handlePinSubmit} className="space-y-2">
                    <div className="flex items-center gap-1.5 font-extrabold text-amber-900">
                      <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>4-stellige PIN f&uuml;r {myPlayer.name}</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="0000"
                        value={pinInput}
                        onChange={(e) => {
                          setPinInput(
                            e.target.value.replace(/\D/g, '').slice(0, 4)
                          );
                          setPinError(null);
                        }}
                        className="nb-input flex-1 py-1.5 text-center font-mono text-sm font-extrabold tracking-widest"
                      />
                      <button
                        type="submit"
                        disabled={pinSubmitting || pinInput.length !== 4}
                        className="nb-btn nb-btn-amber shrink-0 px-3 py-1.5 text-xs"
                      >
                        {pinSubmitting ? '\u2026' : 'OK'}
                      </button>
                    </div>
                  </form>
                )}

                {pinError && (
                  <p className="mt-1.5 text-[11px] font-bold text-rose-700">
                    {pinError}
                  </p>
                )}
                {pinSuccess && (
                  <p className="mt-1.5 text-[11px] font-bold text-emerald-700">
                    {pinSuccess}
                  </p>
                )}

                {unverifiedConnected.length > 0 && (
                  <p className="mt-2 border-t border-amber-200 pt-2 text-[11px] font-semibold text-amber-900">
                    PIN fehlt noch:{' '}
                    <strong className="text-slate-900">
                      {unverifiedConnected.map((p) => p.name).join(', ')}
                    </strong>
                  </p>
                )}
              </div>
            )}

            {/* Spieler-Header + Reset */}
            <div className="border-t-2 border-[#E7E1D5] pt-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-sky-600" />
                  <h2 className="text-base font-bold text-slate-800">
                    Spieler ({roomState.players.length}/10)
                  </h2>
                  {spectatorCount > 0 && (
                    <span className="nb-badge nb-badge-cyan px-2 py-0.5 text-[10px]">
                      <Eye className="h-2.5 w-2.5" />
                      <span>{spectatorCount}</span>
                    </span>
                  )}
                </div>

                {isHost && hasAnyScore && (
                  <button
                    type="button"
                    onClick={onResetScores}
                    title="Gesamtpunkte auf 0 setzen"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#E2DCD0] bg-[#FAF7F1] px-2 py-1 text-[11px] font-bold text-slate-600 transition hover:border-[#CFC8BA] hover:bg-white hover:text-slate-900"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {myPlayer && (
                <button
                  type="button"
                  disabled={!onToggleSpectator}
                  onClick={() => onToggleSpectator?.()}
                  className={`nb-btn mb-3 w-full py-2 text-xs ${
                    isMySpectator ? 'nb-btn-cyan' : 'nb-btn-dark'
                  }`}
                >
                  {isMySpectator ? (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Mitspielen</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5 text-teal-600" />
                      <span>Als Zuschauer pausieren</span>
                    </>
                  )}
                </button>
              )}

              <ul className="space-y-2">
                {sortedPlayers.map((player, idx) => {
                  const isMe = player.id === roomState.myPlayerId;
                  return (
                    <li
                      key={player.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 transition ${
                        isMe
                          ? 'border-sky-300 bg-sky-50'
                          : 'border-[#E6E0D4] bg-[#FCFBF7]'
                      } ${player.isSpectator ? 'opacity-75' : ''}`}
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
                              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                                player.connected
                                  ? 'bg-emerald-500'
                                  : 'bg-slate-300'
                              }`}
                            />
                            <span className="truncate text-sm font-extrabold text-slate-800">
                              {player.name}
                              {isMe && (
                                <span className="ml-1 text-xs font-bold text-sky-600">
                                  (Du)
                                </span>
                              )}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-1">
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
                                    ? 'nb-badge-cyan'
                                    : 'nb-badge-coral'
                                }`}
                              >
                                {player.rankedVerified ? (
                                  <>
                                    <CheckCircle2 className="h-2.5 w-2.5" />
                                    <span>PIN</span>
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
                              <span className="font-mono text-[10px] font-bold text-slate-500">
                                {player.soloElo} Elo
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1 rounded-lg border border-[#E2DCD0] bg-white px-2.5 py-1 font-mono text-xs font-extrabold text-slate-800 shadow-xs">
                        {idx === 0 && player.score > 0 && (
                          <Trophy className="h-3 w-3 text-amber-500" />
                        )}
                        <span>{player.score}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </aside>

        {/* Rechte Spalte: Kategorie-Filter-Pills & Pastell-3D-Spielkarten */}
        <section className="lg:col-span-8">
          <div className="mb-3.5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white drop-shadow-[0_2px_0_rgba(15,23,42,0.2)]">
                Minispiel w&auml;hlen
              </h2>
              <p className="mt-0.5 text-sm font-semibold text-white/90">
                {isHost
                  ? 'Klicke auf ein Spiel f\u00fcr Einstellungen, Teams und Start.'
                  : 'Warte auf den Host \u2013 f\u00fcr Codenames-Teams oder Infos kannst du jede Karte anklicken.'}
              </p>
            </div>
          </div>

          {/* Warme Kategorie-Filter-Pills mit farbigem Active-State */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {CATEGORY_FILTERS.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`font-display cursor-pointer rounded-full border-2 border-b-4 px-3.5 py-1.5 text-xs font-semibold transition active:translate-y-0.5 ${
                    active
                      ? 'border-amber-500 border-b-amber-600 bg-amber-300 text-slate-900 shadow-sm'
                      : 'border-[#EAE4D7] border-b-[#CFC8BA] bg-[#F6F3EC]/95 text-slate-700 hover:bg-[#FAF7F1] hover:text-slate-900'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredGames.map((game) => {
              const effectiveMinPlayers = isRanked
                ? Math.max(2, game.minPlayers)
                : game.minPlayers;
              const visual = GAME_VISUALS[game.id] ?? FALLBACK_VISUAL;

              const cardStyle = {
                '--game-card-bg': visual.cardBg,
                '--game-card-border': visual.cardBorder,
                '--game-edge': visual.edgeColor,
                '--game-border-hover': visual.hoverBorder,
              } as CSSProperties;

              return (
                <button
                  key={game.id}
                  type="button"
                  disabled={!game.implemented}
                  onClick={() => setSelectedGameId(game.id)}
                  style={cardStyle}
                  className={`party-game-card group flex flex-col justify-between rounded-2xl p-4 text-left ${
                    game.implemented
                      ? 'cursor-pointer'
                      : 'cursor-not-allowed opacity-60'
                  }`}
                >
                  <div>
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <span
                        aria-hidden="true"
                        style={{
                          borderColor: visual.iconBorder,
                        }}
                        className="party-game-icon flex h-12 w-12 items-center justify-center rounded-xl border-2 border-b-[3px] bg-white/95 text-[26px] leading-none shadow-sm transition-transform duration-150"
                      >
                        {visual.icon}
                      </span>

                      <span className="rounded-full border border-slate-300/70 bg-white/80 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-600">
                        {game.implemented
                          ? `${effectiveMinPlayers}\u2013${game.maxPlayers} Sp.`
                          : 'Bald'}
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-slate-800">
                      {game.name}
                    </h3>
                    <p
                      title={game.tagline}
                      className="mt-1 line-clamp-2 text-xs font-semibold leading-relaxed text-slate-600"
                    >
                      {game.tagline}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Zentrales Soft-Creme Setup-Modal fuer das ausgewaehlte Minispiel */}
      {selectedGame && (() => {
        const { effectiveMinPlayers, canStart, startLabel } =
          getStartStatus(selectedGame);
        const visual = GAME_VISUALS[selectedGame.id] ?? FALLBACK_VISUAL;
        const hasSettings = selectedGame.id !== 'bluff-pool';

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-sm sm:p-5"
            onClick={() => setSelectedGameId(null)}
          >
            <div
              className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-2 border-[#E2DCD0] border-b-4 border-b-[#CFC8BA] bg-[#F6F3EC] text-slate-800 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal-Header */}
              <div className="flex items-start justify-between gap-3 border-b-2 border-[#E7E1D5] bg-[#EFEAE0] px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    style={{
                      borderColor: visual.iconBorder,
                    }}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-b-[3px] bg-white/95 text-[26px] leading-none shadow-sm"
                  >
                    {visual.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl font-bold text-slate-800">
                        {selectedGame.name}
                      </h3>
                      <span className="nb-badge nb-badge-dark font-mono text-[11px]">
                        {effectiveMinPlayers}&ndash;{selectedGame.maxPlayers}{' '}
                        Spieler
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-slate-600">
                      {selectedGame.tagline}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedGameId(null)}
                  aria-label="Schliessen"
                  className="nb-btn nb-btn-dark shrink-0 p-2"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Modal-Inhalt: Alle Spiel-Einstellungen */}
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
                {error && <div className="nb-alert-box text-xs">{error}</div>}

                {!hasSettings && (
                  <div className="rounded-xl border-2 border-[#E2DCD0] bg-[#FAF7F1] p-4 text-sm font-semibold text-slate-600">
                    Keine zus&auml;tzlichen Einstellungen n&ouml;tig &ndash;
                    ihr k&ouml;nnt direkt loslegen!
                  </div>
                )}

                {/* Imposter (chameleon) */}
                {selectedGame.id === 'chameleon' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        <SlidersHorizontal className="h-3.5 w-3.5 text-teal-600" />
                        <span>Wortpaket</span>
                      </div>
                      <ThemeSelector
                        value={chamSettings.theme}
                        disabled={!isHost}
                        onChange={(theme) =>
                          onUpdateChameleonSettings({ theme })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-[#E2DCD0] bg-[#FAF7F1] px-4 py-3">
                      <div>
                        <p className="text-sm font-extrabold text-slate-800">
                          Letzte Chance (Wort erraten)
                        </p>
                        <p className="text-xs font-semibold text-slate-500">
                          Der enttarnte Imposter darf noch einmal das geheime
                          Wort tippen.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          onUpdateChameleonSettings({
                            lastChance: !chamSettings.lastChance,
                          })
                        }
                        className={`nb-btn shrink-0 px-3.5 py-1.5 text-xs ${
                          chamSettings.lastChance
                            ? 'nb-btn-cyan'
                            : 'nb-btn-dark'
                        }`}
                      >
                        {chamSettings.lastChance ? 'An' : 'Aus'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Fragen-Imposter */}
                {selectedGame.id === 'question-imposter' && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-teal-600" />
                      <span>Fragenpaket</span>
                    </div>
                    <ThemeSelector
                      value={qiSettings.theme}
                      disabled={!isHost}
                      onChange={(theme) =>
                        onUpdateQuestionImposterSettings({ theme })
                      }
                    />
                  </div>
                )}

                {/* Wavelength */}
                {selectedGame.id === 'wavelength' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Themenpaket
                      </span>
                      <ThemeSelector
                        value={wlSettings.theme}
                        disabled={!isHost}
                        onChange={(theme) =>
                          onUpdateWavelengthSettings({ theme })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Anzahl Runden
                      </span>
                      <div className="grid grid-cols-4 gap-2">
                        {WAVELENGTH_ROUND_OPTIONS.map((count) => (
                          <OptionPillButton
                            key={count}
                            active={wlSettings.rounds === count}
                            disabled={!isHost}
                            onClick={() =>
                              onUpdateWavelengthSettings({ rounds: count })
                            }
                          >
                            {count} R.
                          </OptionPillButton>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Quiz-Duell */}
                {selectedGame.id === 'quiz-duell' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Fragenpaket
                      </span>
                      <ThemeSelector
                        value={qdSettings.theme}
                        disabled={!isHost}
                        onChange={(theme) =>
                          onUpdateQuizDuellSettings({ theme })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Anzahl Fragen
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {QUIZ_ROUND_OPTIONS.map((count) => (
                          <OptionPillButton
                            key={count}
                            active={qdSettings.rounds === count}
                            disabled={!isHost}
                            onClick={() =>
                              onUpdateQuizDuellSettings({ rounds: count })
                            }
                          >
                            {count} Fragen
                          </OptionPillButton>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Pantomime */}
                {selectedGame.id === 'pantomime' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Begriffspaket
                      </span>
                      <ThemeSelector
                        value={pmSettings.theme}
                        disabled={!isHost}
                        onChange={(theme) =>
                          onUpdatePantomimeSettings({ theme })
                        }
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                          Zeit pro Zug
                        </span>
                        <div className="grid grid-cols-3 gap-2">
                          {SECONDS_OPTIONS.map((sec) => (
                            <OptionPillButton
                              key={sec}
                              active={pmSettings.roundSeconds === sec}
                              disabled={!isHost}
                              onClick={() =>
                                onUpdatePantomimeSettings({ roundSeconds: sec })
                              }
                            >
                              {sec}s
                            </OptionPillButton>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                          &Uuml;berspringen
                        </span>
                        <div className="grid grid-cols-3 gap-2">
                          {PANTOMIME_SKIP_OPTIONS.map((skips) => (
                            <OptionPillButton
                              key={skips}
                              active={pmSettings.skipsAllowed === skips}
                              disabled={!isHost}
                              onClick={() =>
                                onUpdatePantomimeSettings({
                                  skipsAllowed: skips,
                                })
                              }
                            >
                              {skips}&times;
                            </OptionPillButton>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Higher/Lower */}
                {selectedGame.id === 'higher-lower' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Themenpaket
                      </span>
                      <ThemeSelector
                        value={hlSettings.theme}
                        disabled={!isHost}
                        onChange={(theme) =>
                          onUpdateHigherLowerSettings({ theme })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Anzahl Runden
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {HIGHER_LOWER_ROUND_OPTIONS.map((count) => (
                          <OptionPillButton
                            key={count}
                            active={hlSettings.rounds === count}
                            disabled={!isHost}
                            onClick={() =>
                              onUpdateHigherLowerSettings({ rounds: count })
                            }
                          >
                            {count} Runden
                          </OptionPillButton>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Geo-Raten (worldle) */}
                {selectedGame.id === 'worldle' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Schwierigkeit
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {GEO_DIFFICULTY_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={!isHost}
                            onClick={() =>
                              onUpdateWorldleSettings({ difficulty: opt.value })
                            }
                            className={`rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition ${
                              geoSettings.difficulty === opt.value
                                ? 'border-teal-500 border-b-[3px] border-b-teal-600 bg-teal-400 text-slate-900'
                                : 'border-[#E2DCD0] border-b-[3px] border-b-[#CFC8BA] bg-[#FAF7F1] text-slate-600 hover:bg-white hover:text-slate-900'
                            } disabled:cursor-default disabled:opacity-75`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Anzahl L&auml;nder
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {ROUNDS_3_5_8.map((count) => (
                          <OptionPillButton
                            key={count}
                            active={geoSettings.rounds === count}
                            disabled={!isHost}
                            onClick={() =>
                              onUpdateWorldleSettings({ rounds: count })
                            }
                          >
                            {count} L&auml;nder
                          </OptionPillButton>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Stadt, Land, Fluss */}
                {selectedGame.id === 'stadt-land-fluss' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Kategorienpaket
                      </span>
                      <ThemeSelector
                        value={slfSettings.theme}
                        disabled={!isHost}
                        onChange={(theme) =>
                          onUpdateStadtLandFlussSettings({ theme })
                        }
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                          Buchstaben
                        </span>
                        <div className="grid grid-cols-3 gap-2">
                          {ROUNDS_3_5_8.map((count) => (
                            <OptionPillButton
                              key={count}
                              active={slfSettings.rounds === count}
                              disabled={!isHost}
                              onClick={() =>
                                onUpdateStadtLandFlussSettings({
                                  rounds: count,
                                })
                              }
                            >
                              {count}
                            </OptionPillButton>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                          Zeit / Runde
                        </span>
                        <div className="grid grid-cols-3 gap-2">
                          {SECONDS_OPTIONS.map((sec) => (
                            <OptionPillButton
                              key={sec}
                              active={slfSettings.roundSeconds === sec}
                              disabled={!isHost}
                              onClick={() =>
                                onUpdateStadtLandFlussSettings({
                                  roundSeconds: sec,
                                })
                              }
                            >
                              {sec}s
                            </OptionPillButton>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tabu */}
                {selectedGame.id === 'tabu' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Kartenpaket
                      </span>
                      <ThemeSelector
                        value={tbSettings.theme}
                        disabled={!isHost}
                        onChange={(theme) => onUpdateTabuSettings({ theme })}
                      />
                    </div>
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Zeit pro Erkl&auml;rer-Zug
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {SECONDS_OPTIONS.map((sec) => (
                          <OptionPillButton
                            key={sec}
                            active={tbSettings.roundSeconds === sec}
                            disabled={!isHost}
                            onClick={() =>
                              onUpdateTabuSettings({ roundSeconds: sec })
                            }
                          >
                            {sec}s
                          </OptionPillButton>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Just One */}
                {selectedGame.id === 'just-one' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Wortpaket
                      </span>
                      <ThemeSelector
                        value={joSettings.theme}
                        disabled={!isHost}
                        onChange={(theme) => onUpdateJustOneSettings({ theme })}
                      />
                    </div>
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Anzahl Karten
                      </span>
                      <div className="grid grid-cols-4 gap-2">
                        {JUST_ONE_ROUND_OPTIONS.map((count) => (
                          <OptionPillButton
                            key={count}
                            active={joSettings.rounds === count}
                            disabled={!isHost}
                            onClick={() =>
                              onUpdateJustOneSettings({ rounds: count })
                            }
                          >
                            {count}
                          </OptionPillButton>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Wordle */}
                {selectedGame.id === 'wordle' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Wortpaket
                      </span>
                      <ThemeSelector
                        value={wordleSettings.theme}
                        disabled={!isHost}
                        onChange={(theme) => onUpdateWordleSettings({ theme })}
                      />
                    </div>
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Wortl&auml;nge
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {WORDLE_LENGTH_OPTIONS.map((opt) => (
                          <OptionPillButton
                            key={String(opt.value)}
                            active={wordleSettings.wordLength === opt.value}
                            disabled={!isHost}
                            onClick={() =>
                              onUpdateWordleSettings({ wordLength: opt.value })
                            }
                          >
                            {opt.label}
                          </OptionPillButton>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Runden
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {WORDLE_ROUND_OPTIONS.map((count) => (
                          <OptionPillButton
                            key={count}
                            active={wordleSettings.rounds === count}
                            disabled={!isHost}
                            onClick={() =>
                              onUpdateWordleSettings({ rounds: count })
                            }
                          >
                            {count} Runden
                          </OptionPillButton>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Codenames: Einstellungen + Teams & Rollen */}
                {selectedGame.id === 'codenames' && (
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-2">
                        <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                          Wortpaket
                        </span>
                        <ThemeSelector
                          value={cnSettings.theme}
                          disabled={!isHost}
                          onChange={(theme) =>
                            onUpdateCodenamesSettings({ theme })
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#E2DCD0] bg-[#FAF7F1] px-3.5 py-2.5">
                        <span className="text-xs font-extrabold text-slate-800">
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
                          className={`nb-btn px-3 py-1 text-xs ${
                            cnSettings.assassinEnabled
                              ? 'nb-btn-cyan'
                              : 'nb-btn-dark'
                          }`}
                        >
                          {cnSettings.assassinEnabled ? 'An' : 'Aus'}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Teams &amp; Rollen
                      </span>
                      {isHost && (
                        <button
                          type="button"
                          onClick={onRandomizeCodenamesTeams}
                          className="nb-btn nb-btn-dark px-3 py-1.5 text-xs"
                        >
                          <Shuffle className="h-3.5 w-3.5 text-sky-600" />
                          <span>Zuf&auml;llig mischen</span>
                        </button>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      {/* Team Rot */}
                      <div className="space-y-2.5 rounded-xl border-2 border-rose-200 bg-rose-50 p-3.5">
                        <p className="text-xs font-extrabold uppercase tracking-wider text-rose-700">
                          Team Rot ({redMembers.length})
                        </p>
                        <div className="space-y-1.5">
                          {redMembers.length > 0 ? (
                            redMembers.map((p) => {
                              const role = cnAssignments[p.id]?.role;
                              return (
                                <div
                                  key={p.id}
                                  className="flex items-center justify-between rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs"
                                >
                                  <span className="truncate font-bold text-slate-800">
                                    {p.name}
                                  </span>
                                  <span
                                    className={`inline-flex shrink-0 items-center gap-1 font-bold ${
                                      role === 'spymaster'
                                        ? 'text-amber-600'
                                        : 'text-slate-500'
                                    }`}
                                  >
                                    {role === 'spymaster' ? (
                                      <>
                                        <Eye className="h-3 w-3" /> Chef
                                      </>
                                    ) : (
                                      <>
                                        <Search className="h-3 w-3" /> Ermittler
                                      </>
                                    )}
                                  </span>
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-xs font-semibold text-rose-400">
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
                                : 'nb-btn-dark'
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
                                : 'nb-btn-dark'
                            }`}
                          >
                            Als Ermittler
                          </button>
                        </div>
                      </div>

                      {/* Team Blau */}
                      <div className="space-y-2.5 rounded-xl border-2 border-sky-200 bg-sky-50 p-3.5">
                        <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
                          Team Blau ({blueMembers.length})
                        </p>
                        <div className="space-y-1.5">
                          {blueMembers.length > 0 ? (
                            blueMembers.map((p) => {
                              const role = cnAssignments[p.id]?.role;
                              return (
                                <div
                                  key={p.id}
                                  className="flex items-center justify-between rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-xs"
                                >
                                  <span className="truncate font-bold text-slate-800">
                                    {p.name}
                                  </span>
                                  <span
                                    className={`inline-flex shrink-0 items-center gap-1 font-bold ${
                                      role === 'spymaster'
                                        ? 'text-amber-600'
                                        : 'text-slate-500'
                                    }`}
                                  >
                                    {role === 'spymaster' ? (
                                      <>
                                        <Eye className="h-3 w-3" /> Chef
                                      </>
                                    ) : (
                                      <>
                                        <Search className="h-3 w-3" /> Ermittler
                                      </>
                                    )}
                                  </span>
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-xs font-semibold text-sky-400">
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
                                : 'nb-btn-dark'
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
                                : 'nb-btn-dark'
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

              {/* Modal-Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#E7E1D5] bg-[#EFEAE0] px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => setSelectedGameId(null)}
                  className="nb-btn nb-btn-dark px-4 py-2 text-xs"
                >
                  Schlie&szlig;en
                </button>

                {isHost ? (
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={() => onStartGame(selectedGame.id)}
                    className={`nb-btn px-5 py-2.5 text-sm ${
                      isRanked ? 'nb-btn-amber' : 'nb-btn-coral'
                    }`}
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>{startLabel}</span>
                  </button>
                ) : (
                  <span className="text-xs font-bold text-slate-500">
                    Nur der Host kann das Spiel starten.
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </main>
  );
}
