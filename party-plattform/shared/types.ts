// Gemeinsame TypeScript-Typen für Server und Client.
// Enthält ausschließlich Datenstrukturen, niemals Geheimnisse oder Server-Logik.

export type GameId =
  | 'bluff-pool'
  | 'chameleon'
  | 'question-imposter'
  | 'wavelength'
  | 'codenames'
  | 'quiz-duell'
  | 'pantomime'
  | 'higher-lower'
  | 'worldle'
  | 'stadt-land-fluss'
  | 'tabu'
  | 'just-one'
  | 'wordle';

export interface GameMetadata {
  id: GameId;
  name: string;
  tagline: string;
  minPlayers: number;
  maxPlayers: number;
  implemented: boolean;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

// ==========================================
// PERSISTENTES WETTKAMPF- & RANKING-SYSTEM
// ==========================================

export type MatchMode = 'locker' | 'ranked';

export type AvatarOverlay = 'none' | 'sunglasses' | 'party' | 'halo' | 'clown';

export type GameModeCategory = 'solo' | '2v2' | '3v3' | '4v4';

export type TeamModeCategory = '2v2' | '3v3' | '4v4';

export interface GameStatBreakdown {
  elo: number;
  wins: number;
  losses: number;
  matches: number;
}

export interface PlayerExtraStats {
  totalGames: number;
  fastestSolveCount: number;
  bluffTricks: number;
  closeLosses: number;
  bestAccuracy: number; // 0 bis 100 in %
}

// Öffentliches Spieler-Profil (NIEMALS pinHash!)
export interface PlayerRankingProfile {
  name: string;
  avatar: string | null;
  overlay: AvatarOverlay;
  isSoloCrown: boolean;
  solo: {
    elo: number;
    wins: number;
    losses: number;
    matches: number;
    winrate: number; // 0 bis 100 in %
    byGame: Partial<Record<GameId, GameStatBreakdown>>;
  };
  stats: PlayerExtraStats;
}

export interface TeamRankingEntry {
  key: string; // Alphabetisch sortiert, z. B. "Kaan & Max"
  size: 2 | 3 | 4;
  mode: TeamModeCategory;
  members: string[];
  elo: number;
  wins: number;
  losses: number;
  matches: number;
  winrate: number; // 0 bis 100 in %
  byGame: Partial<Record<GameId, GameStatBreakdown>>;
}

export interface MatchHistoryEntry {
  id: string;
  timestamp: number;
  gameId: GameId;
  mode: GameModeCategory;
  winners: string[];
  losers: string[];
  eloDelta: Record<string, number>;
  summary: string;
}

export type AwardTitleId =
  | 'scharfschuetze'
  | 'speedrunner'
  | 'luegner'
  | 'pechvogel';

export interface RankingAwardTitle {
  id: AwardTitleId;
  title: string;
  description: string;
  playerName: string;
  avatar: string | null;
  overlay: AvatarOverlay;
  valueLabel: string;
}

export interface RankingsResponse {
  gameFilter: GameId | null;
  soloCrownHolder: string | null;
  solo: PlayerRankingProfile[];
  teams: {
    '2v2': TeamRankingEntry[];
    '3v3': TeamRankingEntry[];
    '4v4': TeamRankingEntry[];
  };
  history: MatchHistoryEntry[];
  titles: RankingAwardTitle[];
}

export interface PublicPlayer {
  id: string;
  name: string;
  score: number;
  connected: boolean;
  isHost: boolean;
  rankedVerified: boolean;
  avatar: string | null;
  overlay: AvatarOverlay;
  isSoloCrown: boolean;
  soloElo: number | null;
  isSpectator?: boolean;
  joinNextRound?: boolean;
}

// ==========================================
// SPIEL 1: BLUFF-POOL
// ==========================================

export type BluffPoolPhase = 'SUBMIT' | 'VOTE' | 'REVEAL' | 'FINISHED';

export interface BluffPoolVoteOption {
  id: string;
  text: string;
  isOwn: boolean;
}

export interface BluffPoolRevealOption {
  id: string;
  text: string;
  isCorrect: boolean;
  authorNames: string[];
  voterNames: string[];
}

export interface BluffPoolPlayerSummary {
  playerId: string;
  name: string;
  roundDelta: number;
  matchScore: number;
}

export interface BluffPoolClientState {
  phase: BluffPoolPhase;
  round: number;
  totalRounds: number;
  prompt: string;
  endsAt: number | null;
  hasSubmitted: boolean;
  submittedPlayerIds: string[];
  hasVoted: boolean;
  votedPlayerIds: string[];
  myVoteOptionId: string | null;
  voteOptions: BluffPoolVoteOption[];
  revealOptions: BluffPoolRevealOption[];
  roundSummary: BluffPoolPlayerSummary[];
}

// ==========================================
// SPIEL 2: IMPOSTER (interne ID: 'chameleon')
// ==========================================

export type ChameleonTheme = 'normal' | 'anime' | 'gemischt';

export interface ChameleonSettings {
  theme: ChameleonTheme;
  lastChance: boolean;
}

export type ChameleonPhase =
  | 'REVEAL'
  | 'CLUES'
  | 'VOTING'
  | 'LAST_CHANCE'
  | 'RESULT';

export type ChameleonOutcome =
  | 'CHAMELEON_ESCAPED'
  | 'CHAMELEON_GUESSED_WORD'
  | 'PLAYERS_WIN';

export interface ChameleonClueEntry {
  playerId: string;
  playerName: string;
  text: string | null;
}

export interface ChameleonVoteBreakdown {
  targetPlayerId: string;
  targetName: string;
  voterNames: string[];
}

export interface ChameleonPlayerSummary {
  playerId: string;
  name: string;
  roundDelta: number;
  matchScore: number;
}

export interface ChameleonClientState {
  phase: ChameleonPhase;
  round: number;
  settings: ChameleonSettings;
  category: string;
  isChameleon: boolean;
  secretWord: string | null;
  endsAt: number | null;
  readyPlayerIds: string[];
  hasAcknowledged: boolean;
  turnOrder: string[];
  currentTurnPlayerId: string | null;
  clues: ChameleonClueEntry[];
  hasVoted: boolean;
  votedPlayerIds: string[];
  myVoteTargetId: string | null;
  accusedPlayerId: string | null;
  wasTie: boolean;
  chameleonId: string | null;
  chameleonName: string | null;
  chameleonGuess: string | null;
  outcome: ChameleonOutcome | null;
  voteBreakdown: ChameleonVoteBreakdown[];
  roundSummary: ChameleonPlayerSummary[];
}

// ==========================================
// SPIEL 3: FRAGEN-IMPOSTER
// ==========================================

export type QuestionImposterTheme = 'normal' | 'anime' | 'gemischt';

export interface QuestionImposterSettings {
  theme: QuestionImposterTheme;
}

export type QuestionImposterPhase = 'ANSWER' | 'REVEAL_AND_VOTE' | 'RESULT';
export type QuestionImposterOutcome = 'IMPOSTER_CAUGHT' | 'IMPOSTER_ESCAPED';

export interface QuestionImposterAnswerEntry {
  playerId: string;
  playerName: string;
  answer: string;
}

export interface QuestionImposterVoteBreakdown {
  targetPlayerId: string;
  targetName: string;
  voterNames: string[];
}

export interface QuestionImposterPlayerSummary {
  playerId: string;
  name: string;
  roundDelta: number;
  matchScore: number;
}

export interface QuestionImposterClientState {
  phase: QuestionImposterPhase;
  round: number;
  settings: QuestionImposterSettings;
  category: string;
  myQuestion: string;
  normalQuestion: string | null;
  imposterQuestion: string | null;
  endsAt: number | null;
  hasAnswered: boolean;
  answeredPlayerIds: string[];
  myAnswer: string | null;
  answers: QuestionImposterAnswerEntry[];
  hasVoted: boolean;
  votedPlayerIds: string[];
  myVoteTargetId: string | null;
  imposterId: string | null;
  imposterName: string | null;
  accusedPlayerId: string | null;
  wasTie: boolean;
  outcome: QuestionImposterOutcome | null;
  voteBreakdown: QuestionImposterVoteBreakdown[];
  roundSummary: QuestionImposterPlayerSummary[];
}

// ==========================================
// SPIEL 4: WAVELENGTH
// ==========================================

export type WavelengthTheme = 'normal' | 'anime' | 'gemischt';

export interface WavelengthSettings {
  theme: WavelengthTheme;
  rounds: number;
}

export type WavelengthPhase = 'CLUE' | 'GUESS' | 'REVEAL' | 'FINISHED';

export interface WavelengthGuessResult {
  playerId: string;
  playerName: string;
  guess: number;
  diff: number;
  points: number;
}

export interface WavelengthPlayerSummary {
  playerId: string;
  name: string;
  roundDelta: number;
  matchScore: number;
}

export interface WavelengthClientState {
  phase: WavelengthPhase;
  round: number;
  totalRounds: number;
  settings: WavelengthSettings;
  leftLabel: string;
  rightLabel: string;
  clueGiverId: string;
  clueGiverName: string;
  isClueGiver: boolean;
  clueText: string | null;
  target: number | null;
  endsAt: number | null;
  hasGuessed: boolean;
  myGuess: number | null;
  guessedPlayerIds: string[];
  expectedGuesserIds: string[];
  guesses: WavelengthGuessResult[];
  clueGiverBonus: number;
  roundSummary: WavelengthPlayerSummary[];
}

// ==========================================
// SPIEL 5: CODENAMES
// ==========================================

export type CodenamesTheme = 'normal' | 'anime' | 'gemischt';
export type CodenamesTeam = 'red' | 'blue';
export type CodenamesRole = 'spymaster' | 'operative';
export type CodenamesCardColor = 'red' | 'blue' | 'neutral' | 'assassin';
export type CodenamesPhase = 'CLUE' | 'GUESS' | 'RESULT';
export type CodenamesWinReason =
  | 'ALL_FOUND'
  | 'OPPONENT_COMPLETED'
  | 'ASSASSIN';

export interface CodenamesSettings {
  theme: CodenamesTheme;
  assassinEnabled: boolean;
}

export interface CodenamesPlayerAssignment {
  team: CodenamesTeam;
  role: CodenamesRole;
}

export interface CodenamesClientCard {
  index: number;
  word: string;
  revealed: boolean;
  revealedByTeam: CodenamesTeam | null;
  color: CodenamesCardColor | null;
}

export interface CodenamesClue {
  word: string | null;
  count: number;
  team: CodenamesTeam;
  spymasterName: string;
}

export interface CodenamesPlayerInfo {
  playerId: string;
  name: string;
  connected: boolean;
  team: CodenamesTeam;
  role: CodenamesRole;
}

export interface CodenamesLogEntry {
  id: string;
  text: string;
}

export interface CodenamesPlayerSummary {
  playerId: string;
  name: string;
  team: CodenamesTeam;
  roundDelta: number;
  matchScore: number;
}

export interface CodenamesClientState {
  phase: CodenamesPhase;
  round: number;
  settings: CodenamesSettings;
  startingTeam: CodenamesTeam;
  activeTeam: CodenamesTeam;
  myTeam: CodenamesTeam;
  myRole: CodenamesRole;
  board: CodenamesClientCard[];
  redRemaining: number;
  blueRemaining: number;
  currentClue: CodenamesClue | null;
  guessesRemaining: number;
  players: CodenamesPlayerInfo[];
  logs: CodenamesLogEntry[];
  winnerTeam: CodenamesTeam | null;
  winReason: CodenamesWinReason | null;
  roundSummary: CodenamesPlayerSummary[];
}

// ==========================================
// SPIEL 6: QUIZ-DUELL
// ==========================================

export type QuizDuellTheme = 'normal' | 'anime' | 'gemischt';
export type QuizDuellPhase =
  | 'BOARD'
  | 'QUESTION'
  | 'STEAL_BUZZ'
  | 'STEAL_ANSWER'
  | 'REVEAL'
  | 'RESULT';

export interface QuizDuellSettings {
  theme: QuizDuellTheme;
  rounds: number;
}

export interface QuizDuellBoardCell {
  col: number;
  row: number;
  category: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  points: number;
  used: boolean;
  winnerId: string | null;
  winnerName: string | null;
  wasSteal: boolean;
}

export interface QuizDuellPlayerReveal {
  playerId: string;
  name: string;
  chosenIndex: number | null;
  isCorrect: boolean;
  points: number;
  responseTimeMs: number | null;
  role?: 'active' | 'steal';
}

export interface QuizDuellPlayerSummary {
  playerId: string;
  name: string;
  roundDelta: number;
  matchScore: number;
  correctCount: number;
  totalQuestions: number;
  accuracyPercent: number;
}

export interface QuizDuellClientState {
  phase: QuizDuellPhase;
  round: number;
  totalRounds: number;
  settings: QuizDuellSettings;
  categories: string[];
  board: QuizDuellBoardCell[][];
  selectedCol: number | null;
  selectedRow: number | null;
  activePlayerId: string;
  activePlayerName: string;
  stealPlayerId: string | null;
  stealPlayerName: string | null;
  currentPoints: number;
  currentHalfPoints: number;
  currentDifficulty: number;
  category: string;
  question: string;
  options: string[];
  eliminatedOptionIndices: number[];
  activeChosenIndex: number | null;
  stealChosenIndex: number | null;
  lastOutcomeText: string | null;
  questionDurationMs: number;
  phaseDurationMs: number;
  endsAt: number | null;
  hasAnswered: boolean;
  myOptionIndex: number | null;
  answeredPlayerIds: string[];
  correctIndex: number | null;
  optionVoteCounts: number[];
  playerReveals: QuizDuellPlayerReveal[];
  leaderboard: QuizDuellPlayerSummary[];
}

// ==========================================
// SPIEL 7: PANTOMIME
// ==========================================

export type PantomimeTheme = 'normal' | 'anime' | 'gemischt';
export type PantomimeDifficulty = 'easy' | 'medium' | 'hard';
export type PantomimePhase = 'READY' | 'ACTING' | 'REVEAL' | 'RESULT';

export interface PantomimeSettings {
  theme: PantomimeTheme;
  roundSeconds: 45 | 60 | 90;
  skipsAllowed: 1 | 2 | 3;
}

export interface PantomimeGuessEntry {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  timestamp: number;
}

export interface PantomimePlayerSummary {
  playerId: string;
  name: string;
  roundDelta: number;
  matchScore: number;
  guessedCount: number;
}

export interface PantomimeClientState {
  phase: PantomimePhase;
  round: number;
  totalRounds: number;
  settings: PantomimeSettings;
  actorId: string;
  actorName: string;
  isActor: boolean;
  category: string | null;
  difficulty: PantomimeDifficulty | null;
  secretWord: string | null;
  skipsLeft: number;
  roundDurationMs: number;
  endsAt: number | null;
  liveGuesses: PantomimeGuessEntry[];
  winnerId: string | null;
  winnerName: string | null;
  winnerPoints: number;
  actorPoints: number;
  timeExpired: boolean;
  roundSummary: PantomimePlayerSummary[];
}

// ==========================================
// SPIEL 8: HIGHER/LOWER
// ==========================================

export type HigherLowerTheme = 'normal' | 'anime' | 'gemischt';
export type HigherLowerChoice = 'higher' | 'lower';
export type HigherLowerPhase = 'GUESS' | 'REVEAL' | 'RESULT';

export interface HigherLowerSettings {
  theme: HigherLowerTheme;
  rounds: 8 | 12 | 16;
}

export interface HigherLowerCard {
  id: string;
  metricGroup: string;
  metricLabel: string;
  unit: string;
  title: string;
  value: number | null;
}

export interface HigherLowerPlayerReveal {
  playerId: string;
  name: string;
  choice: HigherLowerChoice | null;
  isCorrect: boolean;
  points: number;
  streakBonus: number;
  currentStreak: number;
}

export interface HigherLowerPlayerSummary {
  playerId: string;
  name: string;
  roundDelta: number;
  matchScore: number;
  correctCount: number;
  currentStreak: number;
  bestStreak: number;
}

export interface HigherLowerClientState {
  phase: HigherLowerPhase;
  round: number;
  totalRounds: number;
  settings: HigherLowerSettings;
  leftCard: HigherLowerCard | null;
  rightCard: HigherLowerCard | null;
  guessDurationMs: number;
  endsAt: number | null;
  hasGuessed: boolean;
  myGuess: HigherLowerChoice | null;
  guessedPlayerIds: string[];
  correctChoice: HigherLowerChoice | null;
  playerReveals: HigherLowerPlayerReveal[];
  leaderboard: HigherLowerPlayerSummary[];
}

// ==========================================
// SPIEL 9: GEO-RATEN (interne ID: 'worldle')
// ==========================================

export type WorldleDifficulty = 'easy' | 'mixed';
export type WorldlePhase = 'GUESS' | 'REVEAL' | 'RESULT';

export interface WorldleSettings {
  rounds: 3 | 5 | 8;
  difficulty: WorldleDifficulty;
}

export interface WorldleCountryChoice {
  code: string;
  name: string;
}

export interface WorldleGuessFeedback {
  countryCode: string;
  countryName: string;
  distanceKm: number;
  directionArrow: string;
  proximityPercent: number;
  isCorrect: boolean;
}

export interface WorldlePlayerProgress {
  playerId: string;
  name: string;
  attemptsUsed: number;
  solved: boolean;
  exhausted: boolean;
}

export interface WorldleRevealedCountry {
  code: string;
  name: string;
  continent: string;
  capital: string;
  populationMio: number;
}

export interface WorldlePlayerReveal {
  playerId: string;
  name: string;
  solved: boolean;
  attemptsUsed: number;
  solveTimeMs: number | null;
  points: number;
}

export interface WorldlePlayerSummary {
  playerId: string;
  name: string;
  roundDelta: number;
  matchScore: number;
  solvedCount: number;
  totalRounds: number;
}

export interface WorldleClientState {
  phase: WorldlePhase;
  round: number;
  totalRounds: number;
  settings: WorldleSettings;
  maxAttempts: number;
  guessDurationMs: number;
  endsAt: number | null;
  populationHint: string | null;
  regionHint: string | null;
  firstLetterHint: string | null;
  capitalHint: string | null;
  countryChoices: WorldleCountryChoice[];
  myGuesses: WorldleGuessFeedback[];
  mySolved: boolean;
  myExhausted: boolean;
  playerProgress: WorldlePlayerProgress[];
  revealedCountry: WorldleRevealedCountry | null;
  playerReveals: WorldlePlayerReveal[];
  leaderboard: WorldlePlayerSummary[];
}

// ==========================================
// SPIEL 10: STADT, LAND, FLUSS
// ==========================================

export type StadtLandFlussTheme = 'normal' | 'anime' | 'gemischt';
export type StadtLandFlussPhase = 'FILL' | 'REVIEW' | 'RESULT';
export type StadtLandFlussScoreReason =
  | 'SOLE'
  | 'UNIQUE'
  | 'DUPLICATE'
  | 'EMPTY'
  | 'WRONG_LETTER'
  | 'VETOED';

export interface StadtLandFlussSettings {
  theme: StadtLandFlussTheme;
  rounds: 3 | 5 | 8;
  roundSeconds: 45 | 60 | 90;
}

export interface StadtLandFlussReviewCell {
  playerId: string;
  playerName: string;
  rawText: string;
  autoInvalid: boolean;
  invalidReason: 'EMPTY' | 'WRONG_LETTER' | null;
  vetoVoterIds: string[];
  vetoThreshold: number;
  isVetoed: boolean;
  points: number;
  scoreReason: StadtLandFlussScoreReason;
}

export interface StadtLandFlussReviewCategory {
  categoryIndex: number;
  categoryName: string;
  cells: StadtLandFlussReviewCell[];
}

export interface StadtLandFlussPlayerSummary {
  playerId: string;
  name: string;
  roundDelta: number;
  matchScore: number;
  validCount: number;
  uniqueCount: number;
}

export interface StadtLandFlussClientState {
  phase: StadtLandFlussPhase;
  round: number;
  totalRounds: number;
  settings: StadtLandFlussSettings;
  letter: string;
  categories: string[];
  roundDurationMs: number;
  endsAt: number | null;
  stoppedByName: string | null;
  hasSubmitted: boolean;
  submittedPlayerIds: string[];
  myAnswers: string[];
  reviewCategories: StadtLandFlussReviewCategory[];
  leaderboard: StadtLandFlussPlayerSummary[];
}

// ==========================================
// SPIEL 11: TABU
// ==========================================

export type TabuTheme = 'normal' | 'anime' | 'gemischt';
export type TabuPhase = 'READY' | 'PLAYING' | 'TURN_END' | 'RESULT';
export type TabuRole = 'describer' | 'watchdog' | 'guesser';
export type TabuCardOutcome = 'GUESSED' | 'TABU' | 'SKIPPED' | 'EXPIRED';

export interface TabuSettings {
  theme: TabuTheme;
  roundSeconds: 45 | 60 | 90;
}

export interface TabuCard {
  id: string;
  word: string;
  forbidden: string[];
}

export interface TabuTurnCardRecord {
  word: string;
  outcome: TabuCardOutcome;
  guesserName: string | null;
  describerDelta: number;
}

export interface TabuGuessEntry {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  timestamp: number;
}

export interface TabuPlayerSummary {
  playerId: string;
  name: string;
  turnDelta: number;
  matchScore: number;
  explainedCount: number;
  guessedCount: number;
}

export interface TabuClientState {
  phase: TabuPhase;
  round: number;
  totalRounds: number;
  settings: TabuSettings;
  describerId: string;
  describerName: string;
  watchdogId: string;
  watchdogName: string;
  myRole: TabuRole;
  currentCard: TabuCard | null;
  roundDurationMs: number;
  endsAt: number | null;
  turnScore: number;
  turnGuessedCount: number;
  turnTabuCount: number;
  turnSkippedCount: number;
  turnCards: TabuTurnCardRecord[];
  lastEventText: string | null;
  liveGuesses: TabuGuessEntry[];
  leaderboard: TabuPlayerSummary[];
}

// ==========================================
// SPIEL 12: JUST ONE
// ==========================================

export type JustOneTheme = 'normal' | 'anime' | 'gemischt';
export type JustOnePhase = 'CLUE' | 'FILTER' | 'GUESS' | 'REVEAL' | 'RESULT';
export type JustOneRole = 'guesser' | 'clueGiver';
export type JustOneCancelReason = 'DUPLICATE' | 'MATCHES_WORD' | 'MANUAL';

export interface JustOneSettings {
  theme: JustOneTheme;
  rounds: 6 | 8 | 10 | 13;
}

export interface JustOneClueItem {
  playerId: string;
  playerName: string;
  text: string;
  isCancelled: boolean;
  autoCancelled: boolean;
  cancelReason: JustOneCancelReason | null;
}

export interface JustOnePlayerSummary {
  playerId: string;
  name: string;
  roundDelta: number;
  matchScore: number;
  validCluesCount: number;
  guessedCorrectCount: number;
}

export interface JustOneClientState {
  phase: JustOnePhase;
  round: number;
  totalRounds: number;
  settings: JustOneSettings;
  guesserId: string;
  guesserName: string;
  myRole: JustOneRole;
  secretWord: string | null;
  clueDurationMs: number;
  endsAt: number | null;
  expectedClueGiverIds: string[];
  submittedCluePlayerIds: string[];
  hasSubmittedClue: boolean;
  myClueText: string | null;
  clues: JustOneClueItem[];
  totalSubmittedClues: number;
  cancelledCluesCount: number;
  guesserInput: string | null;
  didPass: boolean;
  wasCorrect: boolean;
  overriddenByHost: boolean;
  teamScore: number;
  leaderboard: JustOnePlayerSummary[];
}

// ==========================================
// SPIEL 13: WORDLE
// ==========================================

export type WordleTheme = 'normal' | 'anime' | 'gemischt';
export type WordleWordLength = 5 | 6 | 'gemischt';
export type WordlePhase = 'GUESS' | 'REVEAL' | 'RESULT';
export type WordleLetterStatus = 'correct' | 'present' | 'absent';

export interface WordleSettings {
  theme: WordleTheme;
  wordLength: WordleWordLength;
  rounds: 3 | 5 | 7;
}

export interface WordleGuessRow {
  word: string;
  statuses: WordleLetterStatus[];
}

export interface WordlePlayerProgress {
  playerId: string;
  name: string;
  attemptsUsed: number;
  solved: boolean;
  exhausted: boolean;
  patterns: WordleLetterStatus[][];
}

export interface WordlePlayerReveal {
  playerId: string;
  name: string;
  solved: boolean;
  attemptsUsed: number;
  solveTimeMs: number | null;
  gotSpeedBonus: boolean;
  points: number;
  patterns: WordleLetterStatus[][];
}

export interface WordlePlayerSummary {
  playerId: string;
  name: string;
  roundDelta: number;
  matchScore: number;
  solvedCount: number;
  totalRounds: number;
  avgAttempts: number | null;
}

export interface WordleClientState {
  phase: WordlePhase;
  round: number;
  totalRounds: number;
  settings: WordleSettings;
  wordLength: number;
  maxAttempts: number;
  guessDurationMs: number;
  endsAt: number | null;
  myGuesses: WordleGuessRow[];
  mySolved: boolean;
  myExhausted: boolean;
  playerProgress: WordlePlayerProgress[];
  revealedWord: string | null;
  playerReveals: WordlePlayerReveal[];
  leaderboard: WordlePlayerSummary[];
}

export type ActiveGameClientState = (
  | BluffPoolClientState
  | ChameleonClientState
  | QuestionImposterClientState
  | WavelengthClientState
  | CodenamesClientState
  | QuizDuellClientState
  | PantomimeClientState
  | HigherLowerClientState
  | WorldleClientState
  | StadtLandFlussClientState
  | TabuClientState
  | JustOneClientState
  | WordleClientState
) & {
  isPaused?: boolean;
  isSpectator?: boolean;
};

export type RoomStatus = 'LOBBY' | 'IN_GAME';

export interface ClientRoomState {
  roomCode: string;
  status?: RoomStatus;
  hostId: string;
  myPlayerId: string;
  matchMode: MatchMode;
  isPaused?: boolean;
  pausedRemainingMs?: number | null;
  lastRankedMatch: MatchHistoryEntry | null;
  players: PublicPlayer[];
  availableGames: GameMetadata[];
  chameleonSettings: ChameleonSettings;
  questionImposterSettings: QuestionImposterSettings;
  wavelengthSettings: WavelengthSettings;
  codenamesSettings: CodenamesSettings;
  codenamesAssignments: Record<string, CodenamesPlayerAssignment>;
  quizDuellSettings: QuizDuellSettings;
  pantomimeSettings: PantomimeSettings;
  higherLowerSettings: HigherLowerSettings;
  worldleSettings: WorldleSettings;
  stadtLandFlussSettings: StadtLandFlussSettings;
  tabuSettings: TabuSettings;
  justOneSettings: JustOneSettings;
  wordleSettings: WordleSettings;
  activeGameId: GameId | null;
  gameState: ActiveGameClientState | null;
}


