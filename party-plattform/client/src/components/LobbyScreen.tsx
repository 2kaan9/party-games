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
  iconBg: string;
  iconBorder: string;
  hoverBorder: string;
  hoverTopBorder: string;
  hoverGlow: string;
  titleHover: string;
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
    iconBg: 'linear-gradient(135deg, rgba(167, 139, 250, 0.34), rgba(124, 58, 237, 0.18))',
    iconBorder: 'rgba(182, 157, 248, 0.42)',
    hoverBorder: 'rgba(182, 157, 248, 0.56)',
    hoverTopBorder: 'rgba(221, 214, 254, 0.72)',
    hoverGlow: 'rgba(167, 139, 250, 0.24)',
    titleHover: '#DDD6FE',
  },
  chameleon: {
    icon: '\u{1F98E}',
    categories: ['bluff'],
    iconBg: 'linear-gradient(135deg, rgba(245, 130, 98, 0.34), rgba(234, 88, 12, 0.16))',
    iconBorder: 'rgba(245, 130, 98, 0.44)',
    hoverBorder: 'rgba(245, 130, 98, 0.58)',
    hoverTopBorder: 'rgba(255, 194, 176, 0.74)',
    hoverGlow: 'rgba(245, 130, 98, 0.24)',
    titleHover: '#FFC2B0',
  },
  'question-imposter': {
    icon: '\u{2753}',
    categories: ['bluff'],
    iconBg: 'linear-gradient(135deg, rgba(251, 113, 133, 0.32), rgba(245, 130, 98, 0.18))',
    iconBorder: 'rgba(251, 146, 130, 0.44)',
    hoverBorder: 'rgba(251, 133, 118, 0.58)',
    hoverTopBorder: 'rgba(254, 202, 202, 0.74)',
    hoverGlow: 'rgba(251, 113, 133, 0.23)',
    titleHover: '#FECACA',
  },
  wavelength: {
    icon: '\u{1F30A}',
    categories: ['bluff', 'teams-quiz'],
    iconBg: 'linear-gradient(135deg, rgba(100, 181, 246, 0.34), rgba(56, 189, 248, 0.16))',
    iconBorder: 'rgba(100, 181, 246, 0.44)',
    hoverBorder: 'rgba(100, 181, 246, 0.58)',
    hoverTopBorder: 'rgba(186, 230, 253, 0.74)',
    hoverGlow: 'rgba(100, 181, 246, 0.24)',
    titleHover: '#BAE6FD',
  },
  codenames: {
    icon: '\u{1F575}\u{FE0F}',
    categories: ['words', 'teams-quiz'],
    iconBg: 'linear-gradient(135deg, rgba(245, 185, 66, 0.34), rgba(217, 119, 6, 0.18))',
    iconBorder: 'rgba(245, 198, 92, 0.46)',
    hoverBorder: 'rgba(245, 198, 92, 0.6)',
    hoverTopBorder: 'rgba(253, 230, 138, 0.76)',
    hoverGlow: 'rgba(245, 185, 66, 0.24)',
    titleHover: '#FDE68A',
  },
  'quiz-duell': {
    icon: '\u{26A1}',
    categories: ['teams-quiz'],
    iconBg: 'linear-gradient(135deg, rgba(245, 201, 99, 0.34), rgba(234, 179, 8, 0.16))',
    iconBorder: 'rgba(245, 201, 99, 0.45)',
    hoverBorder: 'rgba(245, 201, 99, 0.58)',
    hoverTopBorder: 'rgba(254, 240, 138, 0.76)',
    hoverGlow: 'rgba(245, 201, 99, 0.24)',
    titleHover: '#FEF08A',
  },
  pantomime: {
    icon: '\u{1F64C}',
    categories: ['bluff', 'teams-quiz'],
    iconBg: 'linear-gradient(135deg, rgba(244, 143, 177, 0.34), rgba(245, 130, 98, 0.18))',
    iconBorder: 'rgba(244, 143, 177, 0.44)',
    hoverBorder: 'rgba(244, 143, 177, 0.58)',
    hoverTopBorder: 'rgba(251, 207, 232, 0.74)',
    hoverGlow: 'rgba(244, 143, 177, 0.23)',
    titleHover: '#FBCFE8',
  },
  'higher-lower': {
    icon: '\u{1F4C8}',
    categories: ['bluff', 'teams-quiz'],
    iconBg: 'linear-gradient(135deg, rgba(84, 198, 190, 0.34), rgba(16, 185, 129, 0.16))',
    iconBorder: 'rgba(84, 198, 190, 0.44)',
    hoverBorder: 'rgba(84, 198, 190, 0.58)',
    hoverTopBorder: 'rgba(167, 243, 208, 0.74)',
    hoverGlow: 'rgba(84, 198, 190, 0.24)',
    titleHover: '#A7F3D0',
  },
  worldle: {
    icon: '\u{1F30D}',
    categories: ['bluff'],
    iconBg: 'linear-gradient(135deg, rgba(45, 212, 191, 0.34), rgba(14, 165, 233, 0.16))',
    iconBorder: 'rgba(56, 217, 192, 0.44)',
    hoverBorder: 'rgba(56, 217, 192, 0.58)',
    hoverTopBorder: 'rgba(153, 246, 228, 0.74)',
    hoverGlow: 'rgba(45, 212, 191, 0.24)',
    titleHover: '#99F6E4',
  },
  'stadt-land-fluss': {
    icon: '\u{270F}\u{FE0F}',
    categories: ['words'],
    iconBg: 'linear-gradient(135deg, rgba(251, 146, 60, 0.34), rgba(234, 88, 12, 0.16))',
    iconBorder: 'rgba(251, 146, 60, 0.44)',
    hoverBorder: 'rgba(251, 146, 60, 0.58)',
    hoverTopBorder: 'rgba(254, 215, 170, 0.74)',
    hoverGlow: 'rgba(251, 146, 60, 0.24)',
    titleHover: '#FED7AA',
  },
  tabu: {
    icon: '\u{1F910}',
    categories: ['words', 'teams-quiz'],
    iconBg: 'linear-gradient(135deg, rgba(244, 114, 182, 0.34), rgba(219, 39, 119, 0.16))',
    iconBorder: 'rgba(244, 114, 182, 0.44)',
    hoverBorder: 'rgba(244, 114, 182, 0.58)',
    hoverTopBorder: 'rgba(251, 207, 232, 0.74)',
    hoverGlow: 'rgba(244, 114, 182, 0.24)',
    titleHover: '#FBCFE8',
  },
  'just-one': {
    icon: '\u{1F4A1}',
    categories: ['words', 'teams-quiz'],
    iconBg: 'linear-gradient(135deg, rgba(163, 230, 53, 0.3), rgba(84, 198, 190, 0.18))',
    iconBorder: 'rgba(154, 230, 120, 0.44)',
    hoverBorder: 'rgba(154, 230, 120, 0.58)',
    hoverTopBorder: 'rgba(217, 249, 157, 0.74)',
    hoverGlow: 'rgba(163, 230, 53, 0.22)',
    titleHover: '#D9F99D',
  },
  wordle: {
    icon: '\u{1F524}',
    categories: ['words'],
    iconBg: 'linear-gradient(135deg, rgba(74, 222, 128, 0.32), rgba(52, 211, 153, 0.16))',
    iconBorder: 'rgba(74, 222, 128, 0.44)',
    hoverBorder: 'rgba(74, 222, 128, 0.58)',
    hoverTopBorder: 'rgba(187, 247, 208, 0.74)',
    hoverGlow: 'rgba(74, 222, 128, 0.22)',
    titleHover: '#BBF7D0',
  },
};

const FALLBACK_VISUAL: GameVisualMeta = {
  icon: '\u{1F3AE}',
  categories: ['bluff'],
  iconBg: 'linear-gradient(135deg, rgba(245, 130, 98, 0.3), rgba(182, 157, 248, 0.16))',
  iconBorder: 'rgba(255, 255, 255, 0.22)',
  hoverBorder: 'rgba(245, 130, 98, 0.55)',
  hoverTopBorder: 'rgba(255, 194, 176, 0.72)',
  hoverGlow: 'rgba(245, 130, 98, 0.22)',
  titleHover: '#FFC2B0',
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
          className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
            value === opt.value
              ? 'border-[#54C6BE]/60 bg-[#54C6BE] text-[#12292D] shadow-sm'
              : 'border-white/12 bg-white/6 text-[#C5C0E0] hover:border-white/25 hover:bg-white/10 hover:text-[#F8F6FF]'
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
      className={`rounded-xl border px-2.5 py-2 font-mono text-xs font-bold transition ${
        active
          ? 'border-[#54C6BE]/60 bg-[#54C6BE] text-[#12292D] shadow-sm'
          : 'border-white/12 bg-white/6 text-[#C5C0E0] hover:border-white/25 hover:bg-white/10 hover:text-[#F8F6FF]'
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
        <div className="nb-alert-box mb-5 text-sm font-medium">{error}</div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Linke Spalte (Sticky): Raumcode, Modus, Inline-PIN, Zuschauer & Spielerliste */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-4">
          <div className="nb-card space-y-4 rounded-2xl p-5">
            {/* Raumcode + Link kopieren */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-black/20 px-3.5 py-2.5">
              <div className="min-w-0">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#C5C0E0]">
                  Raum-Code
                </span>
                <span className="font-mono text-lg font-extrabold tracking-widest text-[#F8F6FF]">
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
                    <Link2 className="h-3.5 w-3.5 text-[#54C6BE]" />
                    <span>Link kopieren</span>
                  </>
                )}
              </button>
            </div>

            {/* Kompakter Locker / Wettkampf-Umschalter */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-black/20 p-1">
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => onSetMatchMode('locker')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    !isRanked
                      ? 'bg-[#54C6BE] text-[#12292D] shadow-sm'
                      : 'text-[#C5C0E0] hover:text-[#F8F6FF]'
                  } disabled:cursor-default`}
                >
                  Locker
                </button>
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => onSetMatchMode('ranked')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    isRanked
                      ? 'bg-[#F5C963] text-[#2A210F] shadow-sm'
                      : 'text-[#C5C0E0] hover:text-[#FAE19E]'
                  } disabled:cursor-default`}
                >
                  <Trophy className="h-3 w-3" />
                  <span>Wettkampf</span>
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-[#C5C0E0]/85">
                {isRanked
                  ? 'Ranked aktiv: Matches z\u00e4hlen f\u00fcrs Elo-Ranking (4-stellige PIN n\u00f6tig).'
                  : 'Lockerer Abend ohne Elo und ohne PIN.'}
              </p>
            </div>

            {/* Kompakte Inline-PIN-Verifizierung direkt in der Sidebar */}
            {isRanked && myPlayer && (
              <div className="rounded-xl border border-[#F5C963]/30 bg-[#F5C963]/10 p-3 text-xs">
                {isMySpectator ? (
                  <p className="flex items-center gap-1.5 font-medium text-[#9BE8E2]">
                    <Eye className="h-3.5 w-3.5 shrink-0" />
                    <span>Als Zuschauer brauchst du keine PIN.</span>
                  </p>
                ) : myPlayer.rankedVerified ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#9BE8E2]">
                      <ShieldCheck className="h-4 w-4 text-[#54C6BE]" />
                      <span>PIN best&auml;tigt</span>
                    </span>
                    {myPlayer.soloElo !== null && (
                      <span className="font-mono font-bold text-[#F5C963]">
                        {myPlayer.soloElo} Elo
                      </span>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handlePinSubmit} className="space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold text-[#FAE19E]">
                      <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#F5C963]" />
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
                        className="nb-input flex-1 py-1.5 text-center font-mono text-sm font-bold tracking-widest"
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
                  <p className="mt-1.5 text-[11px] font-medium text-[#FFC2B0]">
                    {pinError}
                  </p>
                )}
                {pinSuccess && (
                  <p className="mt-1.5 text-[11px] font-medium text-[#9BE8E2]">
                    {pinSuccess}
                  </p>
                )}

                {unverifiedConnected.length > 0 && (
                  <p className="mt-2 border-t border-white/10 pt-2 text-[11px] text-[#FAE19E]/90">
                    PIN fehlt noch:{' '}
                    <strong className="text-[#F8F6FF]">
                      {unverifiedConnected.map((p) => p.name).join(', ')}
                    </strong>
                  </p>
                )}
              </div>
            )}

            {/* Spieler-Header + Reset */}
            <div className="border-t border-white/10 pt-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#64B5F6]" />
                  <h2 className="text-sm font-bold text-[#F8F6FF]">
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
                    className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/6 px-2 py-1 text-[11px] font-semibold text-[#C5C0E0] transition hover:bg-white/12 hover:text-[#F8F6FF]"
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
                      <Eye className="h-3.5 w-3.5 text-[#54C6BE]" />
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
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition ${
                        isMe
                          ? 'border-[#54C6BE]/40 bg-[#54C6BE]/10'
                          : 'border-white/10 bg-black/20'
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
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                player.connected
                                  ? 'bg-[#54C6BE]'
                                  : 'bg-white/25'
                              }`}
                            />
                            <span className="truncate text-sm font-semibold text-[#F8F6FF]">
                              {player.name}
                              {isMe && (
                                <span className="ml-1 text-xs font-normal text-[#9BE8E2]">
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
                              <span className="font-mono text-[10px] font-semibold text-[#C5C0E0]/85">
                                {player.soloElo} Elo
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1 rounded-lg bg-white/8 px-2 py-1 font-mono text-xs font-bold text-[#F8F6FF]">
                        {idx === 0 && player.score > 0 && (
                          <Trophy className="h-3 w-3 text-[#F5C963]" />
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

        {/* Rechte Spalte: Kategorie-Filter-Pills & Kompakte Spielkarten im 2-3er Grid */}
        <section className="lg:col-span-8">
          <div className="mb-3.5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[#F8F6FF]">
                Minispiel w&auml;hlen
              </h2>
              <p className="mt-0.5 text-sm text-[#C5C0E0]">
                {isHost
                  ? 'Klicke auf ein Spiel f\u00fcr Einstellungen, Teams und Start.'
                  : 'Warte auf den Host \u2013 f\u00fcr Codenames-Teams oder Infos kannst du jede Karte anklicken.'}
              </p>
            </div>
          </div>

          {/* Unaufdringliche Kategorie-Filter-Pills */}
          <div className="mb-4 flex flex-wrap items-center gap-1.5">
            {CATEGORY_FILTERS.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? 'border-[#54C6BE]/55 bg-[#54C6BE]/20 text-[#9BE8E2] shadow-sm'
                      : 'border-white/10 bg-white/5 text-[#C5C0E0] hover:border-white/20 hover:bg-white/10 hover:text-[#F8F6FF]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {filteredGames.map((game) => {
              const effectiveMinPlayers = isRanked
                ? Math.max(2, game.minPlayers)
                : game.minPlayers;
              const visual = GAME_VISUALS[game.id] ?? FALLBACK_VISUAL;

              const cardStyle = {
                '--game-border-hover': visual.hoverBorder,
                '--game-border-top-hover': visual.hoverTopBorder,
                '--game-glow': visual.hoverGlow,
                '--game-title-hover': visual.titleHover,
              } as CSSProperties;

              return (
                <button
                  key={game.id}
                  type="button"
                  disabled={!game.implemented}
                  onClick={() => setSelectedGameId(game.id)}
                  style={cardStyle}
                  className={`nb-card party-game-card group flex flex-col justify-between rounded-2xl p-4 text-left ${
                    game.implemented
                      ? 'cursor-pointer'
                      : 'cursor-not-allowed opacity-50'
                  }`}
                >
                  <div>
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <span
                        aria-hidden="true"
                        style={{
                          background: visual.iconBg,
                          borderColor: visual.iconBorder,
                        }}
                        className="party-game-icon flex h-11 w-11 items-center justify-center rounded-xl border text-2xl shadow-sm transition-transform duration-200"
                      >
                        {visual.icon}
                      </span>

                      <span className="rounded-full border border-white/12 bg-black/25 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#C5C0E0]">
                        {game.implemented
                          ? `${effectiveMinPlayers}\u2013${game.maxPlayers} Sp.`
                          : 'Bald'}
                      </span>
                    </div>

                    <h3 className="party-game-title text-base font-extrabold text-[#F8F6FF] transition-colors duration-150">
                      {game.name}
                    </h3>
                    <p
                      title={game.tagline}
                      className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#C5C0E0]"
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

      {/* Zentrales Setup-Modal fuer das ausgewaehlte Minispiel */}
      {selectedGame && (() => {
        const { effectiveMinPlayers, canStart, startLabel } =
          getStartStatus(selectedGame);
        const visual = GAME_VISUALS[selectedGame.id] ?? FALLBACK_VISUAL;
        const hasSettings = selectedGame.id !== 'bluff-pool';

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#14132C]/75 p-3 backdrop-blur-sm sm:p-5"
            onClick={() => setSelectedGameId(null)}
          >
            <div
              className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#2D2959]/95 shadow-2xl backdrop-blur-md"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal-Header */}
              <div className="flex items-start justify-between gap-3 border-b border-white/10 bg-black/15 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    style={{
                      background: visual.iconBg,
                      borderColor: visual.iconBorder,
                    }}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border text-2xl shadow-sm"
                  >
                    {visual.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-extrabold text-[#F8F6FF]">
                        {selectedGame.name}
                      </h3>
                      <span className="nb-badge nb-badge-dark font-mono text-[11px]">
                        {effectiveMinPlayers}&ndash;{selectedGame.maxPlayers}{' '}
                        Spieler
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#C5C0E0]">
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
                {error && (
                  <div className="nb-alert-box text-xs font-semibold">
                    {error}
                  </div>
                )}

                {!hasSettings && (
                  <div className="rounded-xl border border-white/10 bg-white/6 p-4 text-sm text-[#C5C0E0]">
                    Keine zus&auml;tzlichen Einstellungen n&ouml;tig &ndash;
                    ihr k&ouml;nnt direkt loslegen!
                  </div>
                )}

                {/* Imposter (chameleon) */}
                {selectedGame.id === 'chameleon' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#C5C0E0]">
                        <SlidersHorizontal className="h-3.5 w-3.5 text-[#54C6BE]" />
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

                    <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/6 px-4 py-3">
                      <div>
                        <p className="text-sm font-semibold text-[#F8F6FF]">
                          Letzte Chance (Wort erraten)
                        </p>
                        <p className="text-xs text-[#C5C0E0]">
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
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#C5C0E0]">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#54C6BE]" />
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
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                        <span className="block text-xs font-bold text-[#C5C0E0]">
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
                        <span className="block text-xs font-bold text-[#C5C0E0]">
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
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                            className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                              geoSettings.difficulty === opt.value
                                ? 'border-[#54C6BE]/60 bg-[#54C6BE] text-[#12292D]'
                                : 'border-white/12 bg-white/6 text-[#C5C0E0] hover:bg-white/10 hover:text-[#F8F6FF]'
                            } disabled:cursor-default disabled:opacity-75`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                        <span className="block text-xs font-bold text-[#C5C0E0]">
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
                        <span className="block text-xs font-bold text-[#C5C0E0]">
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
                      <span className="block text-xs font-bold text-[#C5C0E0]">
                        Kartenpaket
                      </span>
                      <ThemeSelector
                        value={tbSettings.theme}
                        disabled={!isHost}
                        onChange={(theme) => onUpdateTabuSettings({ theme })}
                      />
                    </div>
                    <div className="space-y-2">
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                      <span className="block text-xs font-bold text-[#C5C0E0]">
                        Wortpaket
                      </span>
                      <ThemeSelector
                        value={joSettings.theme}
                        disabled={!isHost}
                        onChange={(theme) => onUpdateJustOneSettings({ theme })}
                      />
                    </div>
                    <div className="space-y-2">
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                      <span className="block text-xs font-bold text-[#C5C0E0]">
                        Wortpaket
                      </span>
                      <ThemeSelector
                        value={wordleSettings.theme}
                        disabled={!isHost}
                        onChange={(theme) => onUpdateWordleSettings({ theme })}
                      />
                    </div>
                    <div className="space-y-2">
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                      <span className="block text-xs font-bold text-[#C5C0E0]">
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
                        <span className="block text-xs font-bold text-[#C5C0E0]">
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

                      <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/6 px-3.5 py-2.5">
                        <span className="text-xs font-semibold text-[#F8F6FF]">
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
                      <span className="text-xs font-bold uppercase tracking-wider text-[#C5C0E0]">
                        Teams &amp; Rollen
                      </span>
                      {isHost && (
                        <button
                          type="button"
                          onClick={onRandomizeCodenamesTeams}
                          className="nb-btn nb-btn-dark px-3 py-1.5 text-xs"
                        >
                          <Shuffle className="h-3.5 w-3.5 text-[#54C6BE]" />
                          <span>Zuf&auml;llig mischen</span>
                        </button>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      {/* Team Rot */}
                      <div className="space-y-2.5 rounded-xl border border-[#F58262]/35 bg-[#F58262]/10 p-3.5">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#FFC2B0]">
                          Team Rot ({redMembers.length})
                        </p>
                        <div className="space-y-1.5">
                          {redMembers.length > 0 ? (
                            redMembers.map((p) => {
                              const role = cnAssignments[p.id]?.role;
                              return (
                                <div
                                  key={p.id}
                                  className="flex items-center justify-between rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs"
                                >
                                  <span className="truncate font-semibold text-[#F8F6FF]">
                                    {p.name}
                                  </span>
                                  <span
                                    className={`inline-flex shrink-0 items-center gap-1 font-semibold ${
                                      role === 'spymaster'
                                        ? 'text-[#F5C963]'
                                        : 'text-[#C5C0E0]'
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
                            <p className="text-xs text-[#C5C0E0]/70">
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
                      <div className="space-y-2.5 rounded-xl border border-[#64B5F6]/35 bg-[#64B5F6]/10 p-3.5">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#B6DFFC]">
                          Team Blau ({blueMembers.length})
                        </p>
                        <div className="space-y-1.5">
                          {blueMembers.length > 0 ? (
                            blueMembers.map((p) => {
                              const role = cnAssignments[p.id]?.role;
                              return (
                                <div
                                  key={p.id}
                                  className="flex items-center justify-between rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs"
                                >
                                  <span className="truncate font-semibold text-[#F8F6FF]">
                                    {p.name}
                                  </span>
                                  <span
                                    className={`inline-flex shrink-0 items-center gap-1 font-semibold ${
                                      role === 'spymaster'
                                        ? 'text-[#F5C963]'
                                        : 'text-[#C5C0E0]'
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
                            <p className="text-xs text-[#C5C0E0]/70">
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
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-black/15 px-5 py-3.5">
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
                    className={`nb-btn px-5 py-2.5 text-sm font-extrabold ${
                      isRanked ? 'nb-btn-amber' : 'nb-btn-coral'
                    }`}
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>{startLabel}</span>
                  </button>
                ) : (
                  <span className="text-xs font-medium text-[#C5C0E0]">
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
