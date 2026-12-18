import { Server, Socket } from 'socket.io';
import {
  ActionResult,
  ActiveGameClientState,
  ChameleonSettings,
  ChameleonTheme,
  ClientRoomState,
  GameId,
  PublicPlayer,
  QuestionImposterSettings,
  QuestionImposterTheme,
  WavelengthSettings,
  WavelengthTheme,
} from '../../../shared/types';
import { GameContext, GameModule, InternalPlayer } from './GameModule';
import { AVAILABLE_GAMES, createGameInstance } from './gameRegistry';

interface Room {
  code: string;
  hostId: string;
  players: Map<string, InternalPlayer>;
  chameleonSettings: ChameleonSettings;
  questionImposterSettings: QuestionImposterSettings;
  wavelengthSettings: WavelengthSettings;
  activeGameId: GameId | null;
  activeGame: GameModule | null;
  cleanupTimer: NodeJS.Timeout | null;
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS_PER_ROOM = 8;
const EMPTY_ROOM_TTL_MS = 10 * 60 * 1000;
const VALID_THEMES: (ChameleonTheme & QuestionImposterTheme & WavelengthTheme)[] = [
  'normal',
  'anime',
  'gemischt',
];
const VALID_WAVELENGTH_ROUNDS = [4, 6, 8, 10];

export class RoomManager {
  private rooms = new Map<string, Room>();
  private socketToSession = new Map<
    string,
    { roomCode: string; playerId: string }
  >();

  constructor(private readonly io: Server) {}

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Konnte keinen freien Raum-Code erzeugen.');
  }

  private sanitizeName(raw: string): string {
    return raw.trim().replace(/\s+/g, ' ').slice(0, 18);
  }

  public createRoom(
    socket: Socket,
    playerId: string,
    rawName: string
  ): ActionResult<{ roomCode: string }> {
    const name = this.sanitizeName(rawName);
    if (name.length < 2) {
      return { ok: false, error: 'Bitte gib einen Namen mit mindestens 2 Zeichen ein.' };
    }

    this.detachSocketFromCurrentRoom(socket.id);

    const code = this.generateRoomCode();
    const player: InternalPlayer = {
      id: playerId,
      name,
      socketId: socket.id,
      score: 0,
      connected: true,
    };

    const room: Room = {
      code,
      hostId: playerId,
      players: new Map([[playerId, player]]),
      chameleonSettings: {
        theme: 'normal',
        lastChance: true,
      },
      questionImposterSettings: {
        theme: 'normal',
      },
      wavelengthSettings: {
        theme: 'normal',
        rounds: 6,
      },
      activeGameId: null,
      activeGame: null,
      cleanupTimer: null,
    };

    this.rooms.set(code, room);
    this.socketToSession.set(socket.id, { roomCode: code, playerId });
    this.broadcastRoomState(room);

    return { ok: true, data: { roomCode: code } };
  }

  public joinRoom(
    socket: Socket,
    rawCode: string,
    playerId: string,
    rawName: string
  ): ActionResult<{ roomCode: string }> {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);

    if (!room) {
      return { ok: false, error: `Raum "${code}" wurde nicht gefunden.` };
    }

    const name = this.sanitizeName(rawName);
    if (name.length < 2) {
      return { ok: false, error: 'Bitte gib einen Namen mit mindestens 2 Zeichen ein.' };
    }

    const existing = room.players.get(playerId);
    if (existing) {
      return this.reconnectPlayer(socket, code, playerId, name);
    }

    if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
      return { ok: false, error: `Der Raum ist bereits voll (max. ${MAX_PLAYERS_PER_ROOM} Spieler).` };
    }

    if (room.activeGame) {
      return {
        ok: false,
        error: 'Es läuft gerade ein Spiel. Bitte warte bis zur nächsten Lobby-Pause.',
      };
    }

    const nameTaken = Array.from(room.players.values()).some(
      (p) => p.name.toLowerCase() === name.toLowerCase()
    );
    if (nameTaken) {
      return { ok: false, error: `Der Name "${name}" ist in diesem Raum bereits vergeben.` };
    }

    this.detachSocketFromCurrentRoom(socket.id);
    this.cancelCleanupTimer(room);

    room.players.set(playerId, {
      id: playerId,
      name,
      socketId: socket.id,
      score: 0,
      connected: true,
    });

    this.socketToSession.set(socket.id, { roomCode: code, playerId });
    this.broadcastRoomState(room);

    return { ok: true, data: { roomCode: code } };
  }

  public reconnectPlayer(
    socket: Socket,
    rawCode: string,
    playerId: string,
    rawName?: string
  ): ActionResult<{ roomCode: string }> {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Der vorherige Raum existiert nicht mehr.' };
    }

    const player = room.players.get(playerId);
    if (!player) {
      return { ok: false, error: 'Spieler-Sitzung im Raum nicht mehr vorhanden.' };
    }

    if (player.socketId && player.socketId !== socket.id) {
      this.socketToSession.delete(player.socketId);
    }

    player.socketId = socket.id;
    player.connected = true;
    if (rawName) {
      const cleaned = this.sanitizeName(rawName);
      if (cleaned.length >= 2) player.name = cleaned;
    }

    this.cancelCleanupTimer(room);
    this.socketToSession.set(socket.id, { roomCode: code, playerId });
    room.activeGame?.onPlayerReconnect?.(playerId);
    this.broadcastRoomState(room);

    return { ok: true, data: { roomCode: code } };
  }

  public leaveRoom(socketId: string): void {
    const session = this.socketToSession.get(socketId);
    if (!session) return;

    this.socketToSession.delete(socketId);
    const room = this.rooms.get(session.roomCode);
    if (!room) return;

    room.players.delete(session.playerId);

    if (room.players.size === 0) {
      this.destroyRoom(room);
      return;
    }

    if (room.hostId === session.playerId) {
      const nextHost =
        Array.from(room.players.values()).find((p) => p.connected) ??
        Array.from(room.players.values())[0];
      room.hostId = nextHost.id;
    }

    this.broadcastRoomState(room);
  }

  public handleDisconnect(socketId: string): void {
    const session = this.socketToSession.get(socketId);
    if (!session) return;

    this.socketToSession.delete(socketId);
    const room = this.rooms.get(session.roomCode);
    if (!room) return;

    const player = room.players.get(session.playerId);
    if (!player || player.socketId !== socketId) return;

    player.connected = false;
    player.socketId = null;

    room.activeGame?.onPlayerDisconnect?.(player.id);
    this.broadcastRoomState(room);

    const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
    if (!anyConnected) {
      this.scheduleCleanupTimer(room);
    }
  }

  public updateChameleonSettings(
    socketId: string,
    partial: Partial<ChameleonSettings>
  ): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;

    if (partial.theme !== undefined) {
      if (!VALID_THEMES.includes(partial.theme)) {
        return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
      }
      room.chameleonSettings.theme = partial.theme;
    }

    if (partial.lastChance !== undefined) {
      room.chameleonSettings.lastChance = Boolean(partial.lastChance);
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public updateQuestionImposterSettings(
    socketId: string,
    partial: Partial<QuestionImposterSettings>
  ): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;

    if (partial.theme !== undefined) {
      if (!VALID_THEMES.includes(partial.theme)) {
        return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
      }
      room.questionImposterSettings.theme = partial.theme;
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public updateWavelengthSettings(
    socketId: string,
    partial: Partial<WavelengthSettings>
  ): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;

    if (partial.theme !== undefined) {
      if (!VALID_THEMES.includes(partial.theme)) {
        return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
      }
      room.wavelengthSettings.theme = partial.theme;
    }

    if (partial.rounds !== undefined) {
      const rounds = Number(partial.rounds);
      if (!VALID_WAVELENGTH_ROUNDS.includes(rounds)) {
        return { ok: false, error: 'Ungültige Rundenanzahl ausgewählt.' };
      }
      room.wavelengthSettings.rounds = rounds;
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public resetScores(socketId: string): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    for (const player of room.players.values()) {
      player.score = 0;
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public startGame(socketId: string, gameId: GameId): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    const meta = AVAILABLE_GAMES.find((g) => g.id === gameId);
    if (!meta || !meta.implemented) {
      return { ok: false, error: 'Dieses Spiel ist noch nicht freigeschaltet.' };
    }

    const connectedCount = Array.from(room.players.values()).filter((p) => p.connected).length;
    if (connectedCount < meta.minPlayers) {
      return {
        ok: false,
        error: `Für "${meta.name}" werden mindestens ${meta.minPlayers} verbundene Spieler benötigt.`,
      };
    }

    room.activeGame?.destroy();

    const gameContext: GameContext = {
      roomCode: room.code,
      getPlayers: () => Array.from(room.players.values()),
      getHostId: () => room.hostId,
      addScore: (playerId, delta) => {
        const p = room.players.get(playerId);
        if (p) p.score += delta;
      },
      broadcastState: () => this.broadcastRoomState(room),
      endGame: () => this.stopActiveGame(room),
    };

    const instance = createGameInstance(gameId, gameContext, {
      chameleonSettings: { ...room.chameleonSettings },
      questionImposterSettings: { ...room.questionImposterSettings },
      wavelengthSettings: { ...room.wavelengthSettings },
    });
    if (!instance) {
      return { ok: false, error: 'Spielmodul konnte nicht geladen werden.' };
    }

    room.activeGameId = gameId;
    room.activeGame = instance;
    instance.start();

    return { ok: true };
  }

  public endGame(socketId: string): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    this.stopActiveGame(ctx.data.room);
    return { ok: true };
  }

  public handleGameAction(
    socketId: string,
    actionType: string,
    payload: unknown
  ): ActionResult {
    const session = this.socketToSession.get(socketId);
    if (!session) {
      return { ok: false, error: 'Du bist mit keinem Raum verbunden.' };
    }

    const room = this.rooms.get(session.roomCode);
    if (!room || !room.activeGame) {
      return { ok: false, error: 'Es läuft aktuell kein Spiel.' };
    }

    return room.activeGame.handleAction(session.playerId, actionType, payload);
  }

  public broadcastRoomState(room: Room): void {
    const publicPlayers: PublicPlayer[] = Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      connected: p.connected,
      isHost: p.id === room.hostId,
    }));

    for (const player of room.players.values()) {
      if (!player.connected || !player.socketId) continue;

      const personalizedGameState = room.activeGame
        ? (room.activeGame.getClientState(player.id) as ActiveGameClientState)
        : null;

      const stateForSocket: ClientRoomState = {
        roomCode: room.code,
        hostId: room.hostId,
        myPlayerId: player.id,
        players: publicPlayers,
        availableGames: AVAILABLE_GAMES,
        chameleonSettings: { ...room.chameleonSettings },
        questionImposterSettings: { ...room.questionImposterSettings },
        wavelengthSettings: { ...room.wavelengthSettings },
        activeGameId: room.activeGameId,
        gameState: personalizedGameState,
      };

      this.io.to(player.socketId).emit('room:state', stateForSocket);
    }
  }

  private stopActiveGame(room: Room): void {
    room.activeGame?.destroy();
    room.activeGame = null;
    room.activeGameId = null;
    this.broadcastRoomState(room);
  }

  private getHostSession(
    socketId: string
  ): ActionResult<{ room: Room; playerId: string }> {
    const session = this.socketToSession.get(socketId);
    if (!session) {
      return { ok: false, error: 'Nicht mit einem Raum verbunden.' };
    }
    const room = this.rooms.get(session.roomCode);
    if (!room) {
      return { ok: false, error: 'Raum existiert nicht mehr.' };
    }
    if (room.hostId !== session.playerId) {
      return { ok: false, error: 'Diese Aktion darf nur der Host ausführen.' };
    }
    return { ok: true, data: { room, playerId: session.playerId } };
  }

  private detachSocketFromCurrentRoom(socketId: string): void {
    if (this.socketToSession.has(socketId)) {
      this.leaveRoom(socketId);
    }
  }

  private scheduleCleanupTimer(room: Room): void {
    this.cancelCleanupTimer(room);
    room.cleanupTimer = setTimeout(() => {
      const stillEmpty = Array.from(room.players.values()).every((p) => !p.connected);
      if (stillEmpty) {
        this.destroyRoom(room);
      }
    }, EMPTY_ROOM_TTL_MS);
  }

  private cancelCleanupTimer(room: Room): void {
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
  }

  private destroyRoom(room: Room): void {
    this.cancelCleanupTimer(room);
    room.activeGame?.destroy();
    this.rooms.delete(room.code);
  }
}
