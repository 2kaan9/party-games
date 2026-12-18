// Gemeinsame TypeScript-Typen für Server und Client.
// Enthält ausschließlich Datenstrukturen, niemals Geheimnisse oder Server-Logik.

export type GameId =
  | 'bluff-pool'
  | 'chameleon'
  | 'question-imposter'
  | 'wavelength'
  | 'codenames'
  | 'quiz-duell'
  | 'pantomime';

export interface GameMetadata {
  id: GameId;
  name: string;
  tagline: string;
  minPlayers: number;
  maxPlayers: number;
  implemented: boolean;
}

export interface PublicPlayer {
  id: string;
  name: string;
  score: number;
  connected: boolean;
  isHost: boolean;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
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
// SPIEL 2: DAS CHAMÄLEON / IMPOSTER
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
  normalQuestion: string | null; // Erst ab REVEAL_AND_VOTE sichtbar
  imposterQuestion: string | null; // Erst ab RESULT sichtbar
  endsAt: number | null;
  hasAnswered: boolean;
  answeredPlayerIds: string[];
  myAnswer: string | null;
  answers: QuestionImposterAnswerEntry[];
  hasVoted: boolean;
  votedPlayerIds: string[];
  myVoteTargetId: string | null;
  imposterId: string | null; // Erst ab RESULT sichtbar
  imposterName: string | null;
  accusedPlayerId: string | null;
  wasTie: boolean;
  outcome: QuestionImposterOutcome | null;
  voteBreakdown: QuestionImposterVoteBreakdown[];
  roundSummary: QuestionImposterPlayerSummary[];
}

export type ActiveGameClientState =
  | BluffPoolClientState
  | ChameleonClientState
  | QuestionImposterClientState;

export interface ClientRoomState {
  roomCode: string;
  hostId: string;
  myPlayerId: string;
  players: PublicPlayer[];
  availableGames: GameMetadata[];
  chameleonSettings: ChameleonSettings;
  questionImposterSettings: QuestionImposterSettings;
  activeGameId: GameId | null;
  gameState: ActiveGameClientState | null;
}