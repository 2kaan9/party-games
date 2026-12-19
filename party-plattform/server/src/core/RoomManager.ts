import { Server, Socket } from 'socket.io';
import {
  ActionResult,
  ActiveGameClientState,
  AvatarOverlay,
  BluffPoolClientState,
  ChameleonClientState,
  ChameleonSettings,
  ClientRoomState,
  CodenamesClientState,
  CodenamesPlayerAssignment,
  CodenamesRole,
  CodenamesSettings,
  CodenamesTeam,
  GameId,
  HigherLowerClientState,
  HigherLowerSettings,
  JustOneSettings,
  MatchHistoryEntry,
  MatchMode,
  PantomimeSettings,
  PlayerRankingProfile,
  PublicPlayer,
  QuestionImposterClientState,
  QuestionImposterSettings,
  QuizDuellClientState,
  QuizDuellSettings,
  StadtLandFlussSettings,
  TabuSettings,
  TeamModeCategory,
  WavelengthSettings,
  WordleClientState,
  WordleSettings,
  WordleWordLength,
  WorldleClientState,
  WorldleSettings,
} from '../../../shared/types';
import { GameContext, GameModule, InternalPlayer } from './GameModule';
import { AVAILABLE_GAMES, createGameInstance } from './gameRegistry';
import {
  PlayerMatchStatDelta,
  RankingStore,
  RecordMatchInput,
  RecordSoloParticipant,
} from './RankingStore';

interface Room {
  code: string;
  hostId: string;
  matchMode: MatchMode;
  players: Map<string, InternalPlayer>;
  // Verifizierte Spieler im Raum: playerId -> kanonischer Profilname aus RankingStore
  verifiedPlayers: Map<string, string>;
  // Schutz gegen Doppel-Einträge (z. B. bei Reconnect in RESULT/FINISHED)
  activeMatchRecorded: boolean;
  lastRankedMatch: MatchHistoryEntry | null;
  chameleonSettings: ChameleonSettings;
  questionImposterSettings: QuestionImposterSettings;
  wavelengthSettings: WavelengthSettings;
  codenamesSettings: CodenamesSettings;
  codenamesAssignments: Map<string, CodenamesPlayerAssignment>;
  quizDuellSettings: QuizDuellSettings;
  pantomimeSettings: PantomimeSettings;
  higherLowerSettings: HigherLowerSettings;
  worldleSettings: WorldleSettings;
  stadtLandFlussSettings: StadtLandFlussSettings;
  tabuSettings: TabuSettings;
  justOneSettings: JustOneSettings;
  wordleSettings: WordleSettings;
  activeGameId: GameId | null;
  activeGame: GameModule | null;
  cleanupTimer: NodeJS.Timeout | null;
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS_PER_ROOM = 10;
const EMPTY_ROOM_TTL_MS = 10 * 60 * 1000;
const VALID_MATCH_MODES: MatchMode[] = ['locker', 'ranked'];
const VALID_THEMES = ['normal', 'anime', 'gemischt'] as const;
const VALID_WAVELENGTH_ROUNDS = [4, 6, 8, 10];
const VALID_QUIZ_ROUNDS = [5, 10, 15];
const VALID_SECONDS_45_60_90 = [45, 60, 90] as const;
const VALID_PANTOMIME_SKIPS = [1, 2, 3] as const;
const VALID_HIGHER_LOWER_ROUNDS = [8, 12, 16] as const;
const VALID_ROUNDS_3_5_8 = [3, 5, 8] as const;
const VALID_JUST_ONE_ROUNDS = [6, 8, 10, 13] as const;
const VALID_WORDLE_ROUNDS = [3, 5, 7] as const;
const VALID_WORDLE_LENGTHS: WordleWordLength[] = [5, 6, 'gemischt'];
const VALID_WORLDLE_DIFFICULTIES = ['easy', 'mixed'] as const;
const VALID_TEAMS: CodenamesTeam[] = ['red', 'blue'];
const VALID_ROLES: CodenamesRole[] = ['spymaster', 'operative'];

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface GenericStandingRow {
  playerId?: string;
  name: string;
  matchScore?: number;
  roundDelta?: number;
  accuracyPercent?: number;
  correctCount?: number;
  solvedCount?: number;
  totalRounds?: number;
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private socketToSession = new Map<
    string,
    { roomCode: string; playerId: string }
  >();
  // Merkt sich eine vor dem Raumbeitritt erfolgte PIN-Verifizierung pro Socket
  private socketVerifiedName = new Map<string, string>();

  constructor(
    private readonly io: Server,
    private readonly rankingStore: RankingStore
  ) {}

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

  private isPlayerVerifiedInRoom(room: Room, player: InternalPlayer): boolean {
    const verifiedName = room.verifiedPlayers.get(player.id);
    if (!verifiedName) return false;
    return verifiedName.toLowerCase() === player.name.toLowerCase();
  }

  private autoAssignPlayerToCodenames(room: Room, playerId: string): void {
    const entries = Array.from(room.codenamesAssignments.values());
    const redCount = entries.filter((a) => a.team === 'red').length;
    const blueCount = entries.filter((a) => a.team === 'blue').length;
    const team: CodenamesTeam = redCount <= blueCount ? 'red' : 'blue';
    const hasSpymaster = entries.some(
      (a) => a.team === team && a.role === 'spymaster'
    );
    room.codenamesAssignments.set(playerId, {
      team,
      role: hasSpymaster ? 'operative' : 'spymaster',
    });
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
    const preVerified = this.socketVerifiedName.get(socket.id);
    const displayName =
      preVerified && preVerified.toLowerCase() === name.toLowerCase()
        ? preVerified
        : name;

    const player: InternalPlayer = {
      id: playerId,
      name: displayName,
      socketId: socket.id,
      score: 0,
      connected: true,
    };

    const verifiedPlayers = new Map<string, string>();
    if (preVerified && preVerified.toLowerCase() === displayName.toLowerCase()) {
      verifiedPlayers.set(playerId, preVerified);
    }

    const room: Room = {
      code,
      hostId: playerId,
      matchMode: 'locker',
      players: new Map([[playerId, player]]),
      verifiedPlayers,
      activeMatchRecorded: false,
      lastRankedMatch: null,
      chameleonSettings: { theme: 'normal', lastChance: true },
      questionImposterSettings: { theme: 'normal' },
      wavelengthSettings: { theme: 'normal', rounds: 6 },
      codenamesSettings: { theme: 'normal', assassinEnabled: true },
      codenamesAssignments: new Map(),
      quizDuellSettings: { theme: 'normal', rounds: 10 },
      pantomimeSettings: { theme: 'normal', roundSeconds: 60, skipsAllowed: 2 },
      higherLowerSettings: { theme: 'normal', rounds: 12 },
      worldleSettings: { rounds: 5, difficulty: 'easy' },
      stadtLandFlussSettings: { theme: 'normal', rounds: 5, roundSeconds: 60 },
      tabuSettings: { theme: 'normal', roundSeconds: 60 },
      justOneSettings: { theme: 'normal', rounds: 8 },
      wordleSettings: { theme: 'normal', wordLength: 5, rounds: 3 },
      activeGameId: null,
      activeGame: null,
      cleanupTimer: null,
    };

    this.autoAssignPlayerToCodenames(room, playerId);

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

    const preVerified = this.socketVerifiedName.get(socket.id);
    const displayName =
      preVerified && preVerified.toLowerCase() === name.toLowerCase()
        ? preVerified
        : name;

    const nameTaken = Array.from(room.players.values()).some(
      (p) => p.name.toLowerCase() === displayName.toLowerCase()
    );
    if (nameTaken) {
      return { ok: false, error: `Der Name "${displayName}" ist in diesem Raum bereits vergeben.` };
    }

    this.detachSocketFromCurrentRoom(socket.id);
    this.cancelCleanupTimer(room);

    room.players.set(playerId, {
      id: playerId,
      name: displayName,
      socketId: socket.id,
      score: 0,
      connected: true,
    });
    if (preVerified && preVerified.toLowerCase() === displayName.toLowerCase()) {
      room.verifiedPlayers.set(playerId, preVerified);
    }
    this.autoAssignPlayerToCodenames(room, playerId);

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

    // Nur bei unbestätigten Profilen darf Reconnect den Namen überschreiben
    if (rawName && !this.isPlayerVerifiedInRoom(room, player)) {
      const cleaned = this.sanitizeName(rawName);
      if (cleaned.length >= 2) player.name = cleaned;
    }

    const verifiedName = room.verifiedPlayers.get(playerId);
    if (verifiedName) {
      this.socketVerifiedName.set(socket.id, verifiedName);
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
    room.verifiedPlayers.delete(session.playerId);
    room.codenamesAssignments.delete(session.playerId);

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
    this.socketVerifiedName.delete(socketId);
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

  // ==========================================================================
  // WETTKAMPF-MODUS & PIN-AUTHENTIFIZIERUNG
  // ==========================================================================

  public setMatchMode(socketId: string, mode: MatchMode): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    if (room.activeGame) {
      return {
        ok: false,
        error: 'Der Spielmodus kann nur in der Lobby gewechselt werden.',
      };
    }

    if (!VALID_MATCH_MODES.includes(mode)) {
      return { ok: false, error: 'Ungültiger Spielmodus ausgewählt.' };
    }

    room.matchMode = mode;
    this.broadcastRoomState(room);
    return { ok: true };
  }

  public authenticateRankingPlayer(
    socketId: string,
    rawName: string,
    rawPin: string
  ): ActionResult<{ profile: PlayerRankingProfile; created: boolean }> {
    const authResult = this.rankingStore.verifyOrCreatePlayer(rawName, rawPin);
    if (!authResult.ok || !authResult.data) {
      return authResult;
    }

    const { profile } = authResult.data;
    const session = this.socketToSession.get(socketId);

    if (session) {
      const room = this.rooms.get(session.roomCode);
      const player = room?.players.get(session.playerId);

      if (room && player) {
        // Prüfen, ob der gewünschte Profilname bereits von einem anderen Spieler im Raum genutzt wird
        const takenByOther = Array.from(room.players.values()).some(
          (other) =>
            other.id !== player.id &&
            other.name.toLowerCase() === profile.name.toLowerCase()
        );
        if (takenByOther) {
          return {
            ok: false,
            error: `Der Profilname "${profile.name}" ist in diesem Raum bereits von jemand anderem belegt.`,
          };
        }

        if (
          room.activeGame &&
          player.name.toLowerCase() !== profile.name.toLowerCase()
        ) {
          return {
            ok: false,
            error: 'Während eines laufenden Spiels kann der Profilname nicht geändert werden.',
          };
        }

        player.name = profile.name;
        room.verifiedPlayers.set(player.id, profile.name);
        this.socketVerifiedName.set(socketId, profile.name);
        this.broadcastRoomState(room);
      }
    } else {
      // Vorab-Verifizierung vor Raumbeitritt merken
      this.socketVerifiedName.set(socketId, profile.name);
    }

    return authResult;
  }

  public setPlayerOverlay(
    socketId: string,
    rawName: string,
    rawPin: string,
    overlay: AvatarOverlay
  ): ActionResult<PlayerRankingProfile> {
    const result = this.rankingStore.setOverlay(rawName, rawPin, overlay);
    if (!result.ok || !result.data) {
      return result;
    }

    // Falls der Spieler aktuell in einem Raum ist, direkt für alle sichtbar machen
    const session = this.socketToSession.get(socketId);
    if (session) {
      const room = this.rooms.get(session.roomCode);
      if (room) {
        this.broadcastRoomState(room);
      }
    }

    return result;
  }

  // ==========================================================================
  // SPIEL-EINSTELLUNGEN
  // ==========================================================================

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

  public updateCodenamesSettings(
    socketId: string,
    partial: Partial<CodenamesSettings>
  ): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    if (partial.theme !== undefined) {
      if (!VALID_THEMES.includes(partial.theme)) {
        return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
      }
      room.codenamesSettings.theme = partial.theme;
    }
    if (partial.assassinEnabled !== undefined) {
      room.codenamesSettings.assassinEnabled = Boolean(partial.assassinEnabled);
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public updateQuizDuellSettings(
    socketId: string,
    partial: Partial<QuizDuellSettings>
  ): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    if (partial.theme !== undefined) {
      if (!VALID_THEMES.includes(partial.theme)) {
        return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
      }
      room.quizDuellSettings.theme = partial.theme;
    }
    if (partial.rounds !== undefined) {
      const rounds = Number(partial.rounds);
      if (!VALID_QUIZ_ROUNDS.includes(rounds)) {
        return { ok: false, error: 'Ungültige Fragenanzahl ausgewählt.' };
      }
      room.quizDuellSettings.rounds = rounds;
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public updatePantomimeSettings(
    socketId: string,
    partial: Partial<PantomimeSettings>
  ): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    if (partial.theme !== undefined) {
      if (!VALID_THEMES.includes(partial.theme)) {
        return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
      }
      room.pantomimeSettings.theme = partial.theme;
    }
    if (partial.roundSeconds !== undefined) {
      const secs = Number(partial.roundSeconds);
      if (!VALID_SECONDS_45_60_90.includes(secs as 45 | 60 | 90)) {
        return { ok: false, error: 'Ungültige Rundendauer ausgewählt.' };
      }
      room.pantomimeSettings.roundSeconds = secs as 45 | 60 | 90;
    }
    if (partial.skipsAllowed !== undefined) {
      const skips = Number(partial.skipsAllowed);
      if (!VALID_PANTOMIME_SKIPS.includes(skips as 1 | 2 | 3)) {
        return { ok: false, error: 'Ungültige Skip-Anzahl ausgewählt.' };
      }
      room.pantomimeSettings.skipsAllowed = skips as 1 | 2 | 3;
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public updateHigherLowerSettings(
    socketId: string,
    partial: Partial<HigherLowerSettings>
  ): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    if (partial.theme !== undefined) {
      if (!VALID_THEMES.includes(partial.theme)) {
        return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
      }
      room.higherLowerSettings.theme = partial.theme;
    }
    if (partial.rounds !== undefined) {
      const rounds = Number(partial.rounds);
      if (!VALID_HIGHER_LOWER_ROUNDS.includes(rounds as 8 | 12 | 16)) {
        return { ok: false, error: 'Ungültige Vergleichsanzahl ausgewählt.' };
      }
      room.higherLowerSettings.rounds = rounds as 8 | 12 | 16;
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public updateWorldleSettings(
    socketId: string,
    partial: Partial<WorldleSettings>
  ): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    if (partial.rounds !== undefined) {
      const rounds = Number(partial.rounds);
      if (!VALID_ROUNDS_3_5_8.includes(rounds as 3 | 5 | 8)) {
        return { ok: false, error: 'Ungültige Rundenanzahl ausgewählt.' };
      }
      room.worldleSettings.rounds = rounds as 3 | 5 | 8;
    }
    if (partial.difficulty !== undefined) {
      if (!VALID_WORLDLE_DIFFICULTIES.includes(partial.difficulty)) {
        return { ok: false, error: 'Ungültige Schwierigkeit ausgewählt.' };
      }
      room.worldleSettings.difficulty = partial.difficulty;
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public updateStadtLandFlussSettings(
    socketId: string,
    partial: Partial<StadtLandFlussSettings>
  ): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    if (partial.theme !== undefined) {
      if (!VALID_THEMES.includes(partial.theme)) {
        return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
      }
      room.stadtLandFlussSettings.theme = partial.theme;
    }
    if (partial.rounds !== undefined) {
      const rounds = Number(partial.rounds);
      if (!VALID_ROUNDS_3_5_8.includes(rounds as 3 | 5 | 8)) {
        return { ok: false, error: 'Ungültige Rundenanzahl ausgewählt.' };
      }
      room.stadtLandFlussSettings.rounds = rounds as 3 | 5 | 8;
    }
    if (partial.roundSeconds !== undefined) {
      const secs = Number(partial.roundSeconds);
      if (!VALID_SECONDS_45_60_90.includes(secs as 45 | 60 | 90)) {
        return { ok: false, error: 'Ungültige Rundendauer ausgewählt.' };
      }
      room.stadtLandFlussSettings.roundSeconds = secs as 45 | 60 | 90;
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public updateTabuSettings(
    socketId: string,
    partial: Partial<TabuSettings>
  ): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    if (partial.theme !== undefined) {
      if (!VALID_THEMES.includes(partial.theme)) {
        return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
      }
      room.tabuSettings.theme = partial.theme;
    }
    if (partial.roundSeconds !== undefined) {
      const secs = Number(partial.roundSeconds);
      if (!VALID_SECONDS_45_60_90.includes(secs as 45 | 60 | 90)) {
        return { ok: false, error: 'Ungültige Rundendauer ausgewählt.' };
      }
      room.tabuSettings.roundSeconds = secs as 45 | 60 | 90;
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public updateJustOneSettings(
    socketId: string,
    partial: Partial<JustOneSettings>
  ): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    if (partial.theme !== undefined) {
      if (!VALID_THEMES.includes(partial.theme)) {
        return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
      }
      room.justOneSettings.theme = partial.theme;
    }
    if (partial.rounds !== undefined) {
      const rounds = Number(partial.rounds);
      if (!VALID_JUST_ONE_ROUNDS.includes(rounds as 6 | 8 | 10 | 13)) {
        return { ok: false, error: 'Ungültige Kartenanzahl ausgewählt.' };
      }
      room.justOneSettings.rounds = rounds as 6 | 8 | 10 | 13;
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public updateWordleSettings(
    socketId: string,
    partial: Partial<WordleSettings>
  ): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    if (partial.theme !== undefined) {
      if (!VALID_THEMES.includes(partial.theme)) {
        return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
      }
      room.wordleSettings.theme = partial.theme;
    }
    if (partial.wordLength !== undefined) {
      if (!VALID_WORDLE_LENGTHS.includes(partial.wordLength)) {
        return { ok: false, error: 'Ungültige Wortlänge ausgewählt.' };
      }
      room.wordleSettings.wordLength = partial.wordLength;
    }
    if (partial.rounds !== undefined) {
      const rounds = Number(partial.rounds);
      if (!VALID_WORDLE_ROUNDS.includes(rounds as 3 | 5 | 7)) {
        return { ok: false, error: 'Ungültige Rundenanzahl ausgewählt.' };
      }
      room.wordleSettings.rounds = rounds as 3 | 5 | 7;
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public setCodenamesAssignment(
    socketId: string,
    payload: { targetPlayerId?: string; team: CodenamesTeam; role: CodenamesRole }
  ): ActionResult {
    const session = this.socketToSession.get(socketId);
    if (!session) return { ok: false, error: 'Nicht mit einem Raum verbunden.' };

    const room = this.rooms.get(session.roomCode);
    if (!room) return { ok: false, error: 'Raum existiert nicht mehr.' };

    if (room.activeGame) {
      return { ok: false, error: 'Teams können nur in der Lobby geändert werden.' };
    }

    const targetId = payload.targetPlayerId ?? session.playerId;
    if (targetId !== session.playerId && room.hostId !== session.playerId) {
      return { ok: false, error: 'Nur der Host darf andere Spieler verschieben.' };
    }

    if (!room.players.has(targetId)) {
      return { ok: false, error: 'Spieler nicht im Raum gefunden.' };
    }

    if (!VALID_TEAMS.includes(payload.team) || !VALID_ROLES.includes(payload.role)) {
      return { ok: false, error: 'Ungültige Team- oder Rollenwahl.' };
    }

    if (payload.role === 'spymaster') {
      for (const [pid, assign] of room.codenamesAssignments.entries()) {
        if (pid !== targetId && assign.team === payload.team && assign.role === 'spymaster') {
          room.codenamesAssignments.set(pid, {
            team: payload.team,
            role: 'operative',
          });
        }
      }
    }

    room.codenamesAssignments.set(targetId, {
      team: payload.team,
      role: payload.role,
    });

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public randomizeCodenamesTeams(socketId: string): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    const shuffled = shuffle(Array.from(room.players.values()));
    room.codenamesAssignments.clear();

    const half = Math.ceil(shuffled.length / 2);
    const redGroup = shuffled.slice(0, half);
    const blueGroup = shuffled.slice(half);

    redGroup.forEach((p, idx) => {
      room.codenamesAssignments.set(p.id, {
        team: 'red',
        role: idx === 0 ? 'spymaster' : 'operative',
      });
    });

    blueGroup.forEach((p, idx) => {
      room.codenamesAssignments.set(p.id, {
        team: 'blue',
        role: idx === 0 ? 'spymaster' : 'operative',
      });
    });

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

  // ==========================================================================
  // SPIELSTART & RANKED-VERIFIZIERUNGSPFLICHT
  // ==========================================================================

  public startGame(socketId: string, gameId: GameId): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    const meta = AVAILABLE_GAMES.find((g) => g.id === gameId);
    if (!meta || !meta.implemented) {
      return { ok: false, error: 'Dieses Spiel ist noch nicht freigeschaltet.' };
    }

    const connectedPlayers = Array.from(room.players.values()).filter((p) => p.connected);
    if (connectedPlayers.length < meta.minPlayers) {
      return {
        ok: false,
        error: `Für "${meta.name}" werden mindestens ${meta.minPlayers} verbundene Spieler benötigt.`,
      };
    }

    // Im Wettkampf-Modus müssen mindestens 2 Spieler dabei und ALLE per PIN verifiziert sein
    if (room.matchMode === 'ranked') {
      if (connectedPlayers.length < 2) {
        return {
          ok: false,
          error: 'Für ein gewertetes Wettkampf-Match werden mindestens 2 Spieler benötigt.',
        };
      }

      const unverifiedNames = connectedPlayers
        .filter((p) => !this.isPlayerVerifiedInRoom(room, p))
        .map((p) => p.name);

      if (unverifiedNames.length > 0) {
        return {
          ok: false,
          error: `Wettkampf-Start gesperrt – folgende Spieler müssen erst ihre 4-stellige PIN bestätigen: ${unverifiedNames.join(', ')}.`,
        };
      }
    }

    if (gameId === 'codenames') {
      for (const p of connectedPlayers) {
        if (!room.codenamesAssignments.has(p.id)) {
          this.autoAssignPlayerToCodenames(room, p.id);
        }
      }

      const checkTeam = (team: CodenamesTeam) => {
        const members = connectedPlayers.filter(
          (p) => room.codenamesAssignments.get(p.id)?.team === team
        );
        const chefs = members.filter(
          (p) => room.codenamesAssignments.get(p.id)?.role === 'spymaster'
        );
        const ops = members.filter(
          (p) => room.codenamesAssignments.get(p.id)?.role === 'operative'
        );
        return chefs.length === 1 && ops.length >= 1;
      };

      if (!checkTeam('red') || !checkTeam('blue')) {
        return {
          ok: false,
          error:
            'Für Codenames braucht jedes Team genau 1 Geheimdienstchef und mind. 1 Ermittler. Nutze ggf. „Zufällig mischen“.',
        };
      }
    }

    room.activeGame?.destroy();
    room.activeMatchRecorded = false;
    room.lastRankedMatch = null;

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

    const assignmentsRecord: Record<string, CodenamesPlayerAssignment> = {};
    for (const [pid, assign] of room.codenamesAssignments.entries()) {
      assignmentsRecord[pid] = { ...assign };
    }

    const instance = createGameInstance(gameId, gameContext, {
      chameleonSettings: { ...room.chameleonSettings },
      questionImposterSettings: { ...room.questionImposterSettings },
      wavelengthSettings: { ...room.wavelengthSettings },
      codenamesSettings: { ...room.codenamesSettings },
      codenamesAssignments: assignmentsRecord,
      quizDuellSettings: { ...room.quizDuellSettings },
      pantomimeSettings: { ...room.pantomimeSettings },
      higherLowerSettings: { ...room.higherLowerSettings },
      worldleSettings: { ...room.worldleSettings },
      stadtLandFlussSettings: { ...room.stadtLandFlussSettings },
      tabuSettings: { ...room.tabuSettings },
      justOneSettings: { ...room.justOneSettings },
      wordleSettings: { ...room.wordleSettings },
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

  // ==========================================================================
  // AUTOMATISCHE RANKED-WERTUNG BEI REGULÄREM MATCH-ENDE (RESULT / FINISHED)
  // ==========================================================================

  private maybeRecordFinishedRankedMatch(room: Room): void {
    if (!room.activeGame || !room.activeGameId) return;

    const samplePlayerId =
      room.hostId || Array.from(room.players.keys())[0] || '';
    const sampleState = room.activeGame.getClientState(samplePlayerId) as {
      phase?: string;
    } | null;

    const phase = sampleState?.phase;
    const isTerminalPhase = phase === 'RESULT' || phase === 'FINISHED';

    if (!isTerminalPhase) {
      // Neue Runde oder „Nochmal spielen“ gestartet -> Sperre für nächste Wertung zurücksetzen
      room.activeMatchRecorded = false;
      room.lastRankedMatch = null;
      return;
    }

    // Im Locker-Modus oder bereits gewertet -> nichts eintragen
    if (room.matchMode !== 'ranked' || room.activeMatchRecorded) {
      return;
    }

    room.activeMatchRecorded = true;

    const matchInput = this.buildRecordMatchInput(
      room,
      room.activeGameId,
      sampleState as ActiveGameClientState
    );

    if (!matchInput) return;

    const recorded = this.rankingStore.recordMatch(matchInput);
    if (recorded.ok && recorded.data) {
      room.lastRankedMatch = recorded.data;
    } else if (recorded.error) {
      console.warn(
        `[RoomManager] Ranked-Match (${room.activeGameId}) nicht gewertet: ${recorded.error}`
      );
    }
  }

  private buildRecordMatchInput(
    room: Room,
    gameId: GameId,
    state: ActiveGameClientState
  ): RecordMatchInput | null {
    // 1. Team-Spiel: Codenames (2v2 / 3v3 / 4v4, bei ungleicher Teamgröße Fallback auf Solo)
    if (gameId === 'codenames') {
      const cn = state as CodenamesClientState;
      if (!cn.winnerTeam) return null;

      const redNames = cn.players
        .filter((p) => p.team === 'red')
        .map((p) => p.name);
      const blueNames = cn.players
        .filter((p) => p.team === 'blue')
        .map((p) => p.name);

      const winningTeam = cn.winnerTeam === 'red' ? redNames : blueNames;
      const losingTeam = cn.winnerTeam === 'red' ? blueNames : redNames;

      if (
        winningTeam.length === losingTeam.length &&
        (winningTeam.length === 2 ||
          winningTeam.length === 3 ||
          winningTeam.length === 4)
      ) {
        const mode = `${winningTeam.length}v${winningTeam.length}` as TeamModeCategory;
        return {
          gameId,
          mode,
          winningTeam,
          losingTeam,
          summary: `Codenames (${mode}): ${winningTeam.join(' & ')} gewinnt gegen ${losingTeam.join(' & ')}`,
        };
      }

      const participants: RecordSoloParticipant[] = [
        ...winningTeam.map((name) => ({ name, rank: 1, score: 1000 })),
        ...losingTeam.map((name) => ({ name, rank: 2, score: 0 })),
      ];
      return {
        gameId,
        mode: 'solo',
        participants,
        summary: `Codenames: Team ${cn.winnerTeam === 'red' ? 'Rot' : 'Blau'} gewinnt`,
      };
    }

    // 2. Alle übrigen Spiele -> Solo-Wertung (Jeder gegen jeden)
    const rawState = state as unknown as Record<string, unknown>;
    const rawList: GenericStandingRow[] = Array.isArray(rawState.leaderboard)
      ? (rawState.leaderboard as GenericStandingRow[])
      : Array.isArray(rawState.roundSummary)
      ? (rawState.roundSummary as GenericStandingRow[])
      : [];

    if (rawList.length < 2) return null;

    // Bei Einzelrunden-Spielen mit RESULT pro Runde (Imposter / Fragen-Imposter) zählt roundDelta
    const useRoundDelta =
      gameId === 'chameleon' || gameId === 'question-imposter';

    const extraStatsByName = this.extractGameExtraStats(gameId, state);

    const scored = rawList.map((row) => ({
      name: row.name,
      score: useRoundDelta ? (row.roundDelta ?? 0) : (row.matchScore ?? 0),
      row,
    }));

    scored.sort((a, b) => b.score - a.score);

    const participants: RecordSoloParticipant[] = [];
    let currentRank = 1;

    scored.forEach((entry, idx) => {
      if (idx > 0 && entry.score < scored[idx - 1].score) {
        currentRank = idx + 1;
      }

      const statDelta: PlayerMatchStatDelta = {
        ...(extraStatsByName.get(entry.name.toLowerCase()) ?? {}),
      };

      // Trefferquote aus Spielen mit Genauigkeits-Metrik übernehmen
      if (typeof entry.row.accuracyPercent === 'number') {
        statDelta.accuracyPercent = entry.row.accuracyPercent;
      } else if (
        typeof entry.row.correctCount === 'number' &&
        typeof rawState.totalRounds === 'number' &&
        rawState.totalRounds > 0
      ) {
        statDelta.accuracyPercent = Math.round(
          (entry.row.correctCount / rawState.totalRounds) * 100
        );
      } else if (
        typeof entry.row.solvedCount === 'number' &&
        typeof entry.row.totalRounds === 'number' &&
        entry.row.totalRounds > 0
      ) {
        statDelta.accuracyPercent = Math.round(
          (entry.row.solvedCount / entry.row.totalRounds) * 100
        );
      }

      participants.push({
        name: entry.name,
        rank: currentRank,
        score: entry.score,
        statDelta,
      });
    });

    const gameMeta = AVAILABLE_GAMES.find((g) => g.id === gameId);
    const winners = participants
      .filter((p) => p.rank === 1)
      .map((p) => p.name);

    return {
      gameId,
      mode: 'solo',
      participants,
      summary: `${gameMeta?.name ?? gameId}: ${winners.join(' & ')} gewinnt (${participants.length} Spieler)`,
    };
  }

  private extractGameExtraStats(
    gameId: GameId,
    state: ActiveGameClientState
  ): Map<string, PlayerMatchStatDelta> {
    const map = new Map<string, PlayerMatchStatDelta>();

    const addStat = (name: string, patch: PlayerMatchStatDelta) => {
      const key = name.toLowerCase();
      const prev = map.get(key) ?? {};
      map.set(key, {
        fastestSolveCount:
          (prev.fastestSolveCount ?? 0) + (patch.fastestSolveCount ?? 0),
        bluffTricks: (prev.bluffTricks ?? 0) + (patch.bluffTricks ?? 0),
        closeLosses: (prev.closeLosses ?? 0) + (patch.closeLosses ?? 0),
        accuracyPercent: patch.accuracyPercent ?? prev.accuracyPercent,
      });
    };

    if (gameId === 'bluff-pool') {
      const bp = state as BluffPoolClientState;
      for (const opt of bp.revealOptions) {
        if (!opt.isCorrect && opt.voterNames.length > 0) {
          for (const author of opt.authorNames) {
            addStat(author, { bluffTricks: opt.voterNames.length });
          }
        }
      }
    } else if (gameId === 'chameleon') {
      const ch = state as ChameleonClientState;
      if (
        ch.chameleonName &&
        (ch.outcome === 'CHAMELEON_ESCAPED' ||
          ch.outcome === 'CHAMELEON_GUESSED_WORD')
      ) {
        addStat(ch.chameleonName, { bluffTricks: 1 });
      }
    } else if (gameId === 'question-imposter') {
      const qi = state as QuestionImposterClientState;
      if (qi.imposterName && qi.outcome === 'IMPOSTER_ESCAPED') {
        addStat(qi.imposterName, { bluffTricks: 1 });
      }
    } else if (gameId === 'wordle') {
      const wd = state as WordleClientState;
      for (const rev of wd.playerReveals) {
        if (rev.gotSpeedBonus) {
          addStat(rev.name, { fastestSolveCount: 1 });
        }
      }
    } else if (gameId === 'quiz-duell') {
      const qd = state as QuizDuellClientState;
      const fastestCorrect = qd.playerReveals
        .filter((r) => r.isCorrect && r.responseTimeMs !== null)
        .sort((a, b) => (a.responseTimeMs ?? Infinity) - (b.responseTimeMs ?? Infinity))[0];
      if (fastestCorrect) {
        addStat(fastestCorrect.name, { fastestSolveCount: 1 });
      }
    } else if (gameId === 'worldle') {
      const geo = state as WorldleClientState;
      const fastestSolved = geo.playerReveals
        .filter((r) => r.solved && r.solveTimeMs !== null)
        .sort((a, b) => (a.solveTimeMs ?? Infinity) - (b.solveTimeMs ?? Infinity))[0];
      if (fastestSolved) {
        addStat(fastestSolved.name, { fastestSolveCount: 1 });
      }
    } else if (gameId === 'higher-lower') {
      const hl = state as HigherLowerClientState;
      for (const entry of hl.leaderboard) {
        if (hl.totalRounds > 0) {
          addStat(entry.name, {
            accuracyPercent: Math.round((entry.correctCount / hl.totalRounds) * 100),
          });
        }
      }
    }

    return map;
  }

  // ==========================================================================
  // KERN-SICHERHEIT: Individuell gefiltertes State-Broadcast pro Socket
  // ==========================================================================

  public broadcastRoomState(room: Room): void {
    // Vor dem Aussenden prüfen, ob das laufende Spiel gerade regulär beendet wurde
    this.maybeRecordFinishedRankedMatch(room);

    const publicPlayers: PublicPlayer[] = Array.from(room.players.values()).map((p) => {
      const profile = this.rankingStore.getPlayerProfile(p.name);
      return {
        id: p.id,
        name: p.name,
        score: p.score,
        connected: p.connected,
        isHost: p.id === room.hostId,
        rankedVerified: this.isPlayerVerifiedInRoom(room, p),
        avatar: profile?.avatar ?? null,
        overlay: profile?.overlay ?? 'none',
        isSoloCrown: profile?.isSoloCrown ?? false,
        soloElo: profile?.solo.elo ?? null,
      };
    });

    const assignmentsRecord: Record<string, CodenamesPlayerAssignment> = {};
    for (const [pid, assign] of room.codenamesAssignments.entries()) {
      assignmentsRecord[pid] = { ...assign };
    }

    for (const player of room.players.values()) {
      if (!player.connected || !player.socketId) continue;

      const personalizedGameState = room.activeGame
        ? (room.activeGame.getClientState(player.id) as ActiveGameClientState)
        : null;

      const stateForSocket: ClientRoomState = {
        roomCode: room.code,
        hostId: room.hostId,
        myPlayerId: player.id,
        matchMode: room.matchMode,
        lastRankedMatch: room.lastRankedMatch,
        players: publicPlayers,
        availableGames: AVAILABLE_GAMES,
        chameleonSettings: { ...room.chameleonSettings },
        questionImposterSettings: { ...room.questionImposterSettings },
        wavelengthSettings: { ...room.wavelengthSettings },
        codenamesSettings: { ...room.codenamesSettings },
        codenamesAssignments: assignmentsRecord,
        quizDuellSettings: { ...room.quizDuellSettings },
        pantomimeSettings: { ...room.pantomimeSettings },
        higherLowerSettings: { ...room.higherLowerSettings },
        worldleSettings: { ...room.worldleSettings },
        stadtLandFlussSettings: { ...room.stadtLandFlussSettings },
        tabuSettings: { ...room.tabuSettings },
        justOneSettings: { ...room.justOneSettings },
        wordleSettings: { ...room.wordleSettings },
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
    room.activeMatchRecorded = false;
    room.lastRankedMatch = null;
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
