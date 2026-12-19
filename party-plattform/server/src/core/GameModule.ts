import { ActionResult, GameId } from '../../../shared/types';

export interface InternalPlayer {
  id: string;
  name: string;
  socketId: string | null;
  score: number;
  connected: boolean;
}

// Schnittstelle, über die ein Minispiel mit der Lobby-Engine spricht
export interface GameContext {
  roomCode: string;
  getPlayers: () => InternalPlayer[];
  getHostId: () => string;
  addScore: (playerId: string, delta: number) => void;
  broadcastState: () => void;
  endGame: () => void;
  // Pausierbare Server-Timer (werden bei Host-Pause eingefroren & mit Restzeit fortgesetzt)
  scheduleTimer: (callback: () => void, delayMs: number) => NodeJS.Timeout;
  cancelTimer: (timer: NodeJS.Timeout | null) => void;
}

// Jedes der 13 Minispiele implementiert exakt dieses Interface
export interface GameModule {
  readonly id: GameId;
  start(): void;
  handleAction(
    playerId: string,
    actionType: string,
    payload: unknown
  ): ActionResult;
  // ANTI-CHEAT: Gibt ausschließlich den für genau diesen Spieler erlaubten State zurück
  getClientState(playerId: string): unknown;
  onPlayerDisconnect?(playerId: string): void;
  onPlayerReconnect?(playerId: string): void;
  destroy(): void;
}
