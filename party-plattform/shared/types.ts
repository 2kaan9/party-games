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
  isOwn: boolean; // Nur für den jeweiligen Spieler true -> im UI deaktiviert
}

export interface BluffPoolRevealOption {
  id: string;
  text: string;
  isCorrect: boolean;
  authorNames: string[]; // Leer bei der echten Antwort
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
  endsAt: number | null; // Unix-Timestamp in ms für den Countdown
  hasSubmitted: boolean;
  submittedPlayerIds: string[];
  hasVoted: boolean;
  votedPlayerIds: string[];
  myVoteOptionId: string | null;
  // Während VOTE befüllt (ohne Lösung & Autoren):
  voteOptions: BluffPoolVoteOption[];
  // Erst ab REVEAL befüllt:
  revealOptions: BluffPoolRevealOption[];
  roundSummary: BluffPoolPlayerSummary[];
}

// Union-Typ für aktive Spielzustände (wird bei Spiel 2–6 erweitert)
export type ActiveGameClientState = BluffPoolClientState;

export interface ClientRoomState {
  roomCode: string;
  hostId: string;
  myPlayerId: string;
  players: PublicPlayer[];
  availableGames: GameMetadata[];
  activeGameId: GameId | null;
  gameState: ActiveGameClientState | null;
}