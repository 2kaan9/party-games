// Gemeinsame TypeScript-Typen für Server und Client.
// Enthält ausschließlich Datenstrukturen, niemals Geheimnisse oder Server-Logik.

export type GameId =
  | 'bluff-pool'
  | 'chameleon'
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
  score: number; // Globale Punkte über den gesamten Abend
  connected: boolean;
  isHost: boolean;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

// ==========================================
// SPIEL 1: BLUFF-POOL (Gefilterter Client-State)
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
  text: string | null; // null, wenn nur im Discord-Call gesagt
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
  secretWord: string | null; // Für das Chamäleon bis RESULT strikt null!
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
  chameleonId: string | null; // Erst ab LAST_CHANCE / RESULT befüllt
  chameleonName: string | null;
  chameleonGuess: string | null;
  outcome: ChameleonOutcome | null;
  voteBreakdown: ChameleonVoteBreakdown[];
  roundSummary: ChameleonPlayerSummary[];
}

export type ActiveGameClientState = BluffPoolClientState | ChameleonClientState;

export interface ClientRoomState {
  roomCode: string;
  hostId: string;
  myPlayerId: string;
  players: PublicPlayer[];
  availableGames: GameMetadata[];
  chameleonSettings: ChameleonSettings;
  activeGameId: GameId | null;
  gameState: ActiveGameClientState | null;
}