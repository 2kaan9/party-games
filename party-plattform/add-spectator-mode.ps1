$ErrorActionPreference = 'Stop'

# Sicherstellen, dass das Skript im Projekt-Root (party-plattform/) läuft
if ((Test-Path 'party-plattform\shared\types.ts') -and -not (Test-Path 'shared\types.ts')) {
  Set-Location 'party-plattform'
}
if (-not (Test-Path 'shared\types.ts')) {
  throw "Bitte das Skript im Ordner 'party-plattform' (oder direkt darüber) ausführen."
}

function Resolve-ExistingFile {
  param(
    [string]$DefaultPath,
    [string]$SearchRoot,
    [string]$FileName
  )
  if (Test-Path $DefaultPath) {
    return $DefaultPath
  }
  $found = Get-ChildItem -Path $SearchRoot -Filter $FileName -Recurse -File -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($found) {
    return $found.FullName
  }
  throw "Datei nicht gefunden: $DefaultPath"
}

function Update-ExactBlocks {
  param(
    [string]$Path,
    [array]$Replacements
  )
  $raw = Get-Content -Path $Path -Raw -Encoding UTF8
  $normalized = $raw -replace "`r`n", "`n"

  foreach ($item in $Replacements) {
    $old = ($item.Old -replace "`r`n", "`n")
    $new = ($item.New -replace "`r`n", "`n")
    $label = $item.Label

    if (-not $normalized.Contains($old)) {
      if ($normalized.Contains($new)) {
        Write-Host "  [Skip] $Path -> '$label' ist bereits enthalten." -ForegroundColor DarkGray
        continue
      }
      throw "Ankerblock '$label' wurde in '$Path' nicht gefunden. Abbruch ohne Dateiänderung."
    }

    $idx = $normalized.IndexOf($old)
    $normalized = $normalized.Substring(0, $idx) + $new + $normalized.Substring($idx + $old.Length)
  }

  $finalText = $normalized -replace "`n", "`r`n"
  Set-Content -Path $Path -Value $finalText -Encoding UTF8
  Write-Host "[OK] Aktualisiert: $Path" -ForegroundColor Green
}

$typesPath       = Resolve-ExistingFile 'shared\types.ts' 'shared' 'types.ts'
$roomManagerPath = Resolve-ExistingFile 'server\src\core\RoomManager.ts' 'server\src' 'RoomManager.ts'
$serverIndexPath = Resolve-ExistingFile 'server\src\index.ts' 'server\src' 'index.ts'
$lobbyPath       = Resolve-ExistingFile 'client\src\components\LobbyScreen.tsx' 'client\src' 'LobbyScreen.tsx'
$topBarPath      = Resolve-ExistingFile 'client\src\components\TopBar.tsx' 'client\src' 'TopBar.tsx'
$gameRouterPath  = Resolve-ExistingFile 'client\src\games\GameRouter.tsx' 'client\src' 'GameRouter.tsx'

if (Test-Path 'client\src\vite-env.d.ts') {
  Write-Host "[Info] client\src\vite-env.d.ts bleibt unverändert." -ForegroundColor Cyan
}

# ============================================================================
# 1) shared/types.ts
# ============================================================================
Update-ExactBlocks -Path $typesPath -Replacements @(
  @{
    Label = 'PublicPlayer Spectator-Felder'
    Old = @'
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
}
'@
    New = @'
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
'@
  },
  @{
    Label = 'ActiveGameClientState & ClientRoomState Status/Spectator'
    Old = @'
) & {
  isPaused?: boolean;
};

export interface ClientRoomState {
  roomCode: string;
  hostId: string;
  myPlayerId: string;
  matchMode: MatchMode;
  isPaused?: boolean;
'@
    New = @'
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
'@
  }
)

# ============================================================================
# 2) server/src/core/RoomManager.ts
# ============================================================================
Update-ExactBlocks -Path $roomManagerPath -Replacements @(
  @{
    Label = 'Imports, RoomPlayer & Room.status'
    Old = @'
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

interface ManagedTimer {
  initialHandle: NodeJS.Timeout;
  currentHandle: NodeJS.Timeout | null;
  callback: () => void;
  firesAt: number;
  remainingMs: number | null;
  cancelled: boolean;
}

interface Room {
  code: string;
  hostId: string;
  matchMode: MatchMode;
  isPaused: boolean;
  pausedAt: number | null;
  pausedRemainingMs: number | null;
  managedTimers: Map<NodeJS.Timeout, ManagedTimer>;
  players: Map<string, InternalPlayer>;
'@
    New = @'
  QuizDuellClientState,
  QuizDuellSettings,
  RoomStatus,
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

interface RoomPlayer extends InternalPlayer {
  isSpectator?: boolean;
  joinNextRound?: boolean;
}

interface ManagedTimer {
  initialHandle: NodeJS.Timeout;
  currentHandle: NodeJS.Timeout | null;
  callback: () => void;
  firesAt: number;
  remainingMs: number | null;
  cancelled: boolean;
}

interface Room {
  code: string;
  status: RoomStatus;
  hostId: string;
  matchMode: MatchMode;
  isPaused: boolean;
  pausedAt: number | null;
  pausedRemainingMs: number | null;
  managedTimers: Map<NodeJS.Timeout, ManagedTimer>;
  players: Map<string, RoomPlayer>;
'@
  },
  @{
    Label = 'Zuschauer-Helper & Anti-Spoiler Sanitizer'
    Old = @'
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
'@
    New = @'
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

  private getActivePlayers(room: Room): RoomPlayer[] {
    return Array.from(room.players.values()).filter((p) => !p.isSpectator);
  }

  private getActiveConnectedPlayers(room: Room): RoomPlayer[] {
    return Array.from(room.players.values()).filter(
      (p) => p.connected && !p.isSpectator
    );
  }

  private getSampleActivePlayerId(room: Room): string {
    const host = room.players.get(room.hostId);
    if (host && !host.isSpectator) return host.id;
    const firstActive = this.getActivePlayers(room)[0];
    return firstActive?.id ?? room.hostId ?? Array.from(room.players.keys())[0] ?? '';
  }

  private promoteWaitingSpectators(room: Room): boolean {
    let promoted = false;
    for (const player of room.players.values()) {
      if (player.joinNextRound) {
        player.isSpectator = false;
        player.joinNextRound = false;
        if (!room.codenamesAssignments.has(player.id)) {
          this.autoAssignPlayerToCodenames(room, player.id);
        }
        promoted = true;
      }
    }
    return promoted;
  }

  private sanitizeSpectatorGameState(
    gameId: GameId,
    raw: Record<string, unknown>
  ): Record<string, unknown> {
    const s: Record<string, unknown> = { ...raw, isSpectator: true };
    const phase = typeof s.phase === 'string' ? s.phase : '';

    // Persönliche Eingabe-/Aktions-Flags neutralisieren
    const falseFields = [
      'hasSubmitted',
      'hasVoted',
      'hasAnswered',
      'hasGuessed',
      'hasAcknowledged',
      'hasSubmittedClue',
      'mySolved',
      'myExhausted',
      'isChameleon',
      'isClueGiver',
      'isActor',
    ];
    for (const field of falseFields) {
      if (field in s) s[field] = false;
    }

    const nullFields = [
      'myVoteOptionId',
      'myVoteTargetId',
      'myOptionIndex',
      'myGuess',
      'myAnswer',
      'myClueText',
    ];
    for (const field of nullFields) {
      if (field in s) s[field] = null;
    }

    if ('myGuesses' in s) s.myGuesses = [];
    if ('myAnswers' in s) s.myAnswers = [];

    // Spielspezifischer Anti-Spoiler (keine geheimen Rollen, Zielwörter oder privaten Hinweise)
    switch (gameId) {
      case 'bluff-pool': {
        if (Array.isArray(s.voteOptions)) {
          s.voteOptions = s.voteOptions.map((opt) =>
            opt && typeof opt === 'object'
              ? { ...(opt as Record<string, unknown>), isOwn: false }
              : opt
          );
        }
        break;
      }
      case 'chameleon': {
        s.isChameleon = false;
        if (phase !== 'RESULT') {
          s.secretWord = null;
          s.chameleonId = null;
          s.chameleonName = null;
        }
        break;
      }
      case 'question-imposter': {
        if (phase !== 'RESULT') {
          s.myQuestion =
            'Zuschauer-Modus: Geheime Fragen werden erst bei der Auflösung sichtbar.';
          s.normalQuestion = null;
          s.imposterQuestion = null;
          s.imposterId = null;
          s.imposterName = null;
        }
        break;
      }
      case 'wavelength': {
        s.isClueGiver = false;
        if (phase !== 'REVEAL' && phase !== 'FINISHED') {
          s.target = null;
        }
        break;
      }
      case 'codenames': {
        s.myRole = 'operative';
        if (s.myTeam !== 'red' && s.myTeam !== 'blue') {
          s.myTeam = 'red';
        }
        if (phase !== 'RESULT' && Array.isArray(s.board)) {
          s.board = s.board.map((card) => {
            if (!card || typeof card !== 'object') return card;
            const c = card as Record<string, unknown>;
            return c.revealed ? c : { ...c, color: null };
          });
        }
        break;
      }
      case 'quiz-duell': {
        if (phase === 'QUESTION') {
          s.correctIndex = null;
        }
        break;
      }
      case 'pantomime': {
        s.isActor = false;
        if (phase !== 'REVEAL' && phase !== 'RESULT') {
          s.secretWord = null;
        }
        break;
      }
      case 'higher-lower': {
        if (phase === 'GUESS') {
          s.correctChoice = null;
          if (s.rightCard && typeof s.rightCard === 'object') {
            s.rightCard = {
              ...(s.rightCard as Record<string, unknown>),
              value: null,
            };
          }
        }
        break;
      }
      case 'worldle': {
        if (phase === 'GUESS') {
          s.revealedCountry = null;
        }
        break;
      }
      case 'tabu': {
        s.myRole = 'guesser';
        if (phase !== 'TURN_END' && phase !== 'RESULT') {
          s.currentCard = null;
        }
        break;
      }
      case 'just-one': {
        s.myRole = 'guesser';
        if (phase !== 'REVEAL' && phase !== 'RESULT') {
          s.secretWord = null;
        }
        if (phase === 'CLUE' || phase === 'FILTER') {
          s.clues = [];
        }
        break;
      }
      case 'wordle': {
        if (phase === 'GUESS') {
          s.revealedWord = null;
        }
        break;
      }
      default:
        break;
    }

    return s;
  }
'@
  },
  @{
    Label = 'togglePause Sample-Player-ID'
    Old = @'
    const sampleState = room.activeGame.getClientState(room.hostId) as {
      phase?: string;
      endsAt?: number | null;
    } | null;
'@
    New = @'
    const sampleState = room.activeGame.getClientState(
      this.getSampleActivePlayerId(room)
    ) as {
      phase?: string;
      endsAt?: number | null;
    } | null;
'@
  },
  @{
    Label = 'createRoom Status & Spectator-Defaults'
    Old = @'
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
'@
    New = @'
    const player: RoomPlayer = {
      id: playerId,
      name: displayName,
      socketId: socket.id,
      score: 0,
      connected: true,
      isSpectator: false,
      joinNextRound: false,
    };

    const verifiedPlayers = new Map<string, string>();
    if (preVerified && preVerified.toLowerCase() === displayName.toLowerCase()) {
      verifiedPlayers.set(playerId, preVerified);
    }

    const room: Room = {
      code,
      status: 'LOBBY',
      hostId: playerId,
'@
  },
  @{
    Label = 'joinRoom Nachjoin als Zuschauer während IN_GAME'
    Old = @'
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
'@
    New = @'
    const joiningMidGame = room.status === 'IN_GAME' || Boolean(room.activeGame);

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
      isSpectator: joiningMidGame,
      joinNextRound: joiningMidGame,
    });
    if (preVerified && preVerified.toLowerCase() === displayName.toLowerCase()) {
      room.verifiedPlayers.set(playerId, preVerified);
    }
    if (!joiningMidGame) {
      this.autoAssignPlayerToCodenames(room, playerId);
    }

    this.socketToSession.set(socket.id, { roomCode: code, playerId });
    this.broadcastRoomState(room);

    return { ok: true, data: { roomCode: code } };
'@
  },
  @{
    Label = 'reconnectPlayer, leaveRoom, handleDisconnect & toggleSpectator'
    Old = @'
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
'@
    New = @'
    this.cancelCleanupTimer(room);
    this.socketToSession.set(socket.id, { roomCode: code, playerId });
    if (!player.isSpectator) {
      room.activeGame?.onPlayerReconnect?.(playerId);
    }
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
        Array.from(room.players.values()).find((p) => p.connected && !p.isSpectator) ??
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

    if (!player.isSpectator) {
      room.activeGame?.onPlayerDisconnect?.(player.id);
    }
    this.broadcastRoomState(room);

    const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
    if (!anyConnected) {
      this.scheduleCleanupTimer(room);
    }
  }

  public toggleSpectator(
    socketId: string
  ): ActionResult<{ isSpectator: boolean; joinNextRound: boolean }> {
    const session = this.socketToSession.get(socketId);
    if (!session) {
      return { ok: false, error: 'Du bist mit keinem Raum verbunden.' };
    }

    const room = this.rooms.get(session.roomCode);
    if (!room) {
      return { ok: false, error: 'Raum existiert nicht mehr.' };
    }

    if (room.status === 'IN_GAME' || room.activeGame) {
      return {
        ok: false,
        error: 'Der Zuschauer-Status kann nur in der Lobby gewechselt werden.',
      };
    }

    const player = room.players.get(session.playerId);
    if (!player) {
      return { ok: false, error: 'Spieler nicht im Raum gefunden.' };
    }

    const nextSpectator = !Boolean(player.isSpectator);
    player.isSpectator = nextSpectator;
    player.joinNextRound = false;

    if (nextSpectator) {
      room.codenamesAssignments.delete(player.id);
    } else if (!room.codenamesAssignments.has(player.id)) {
      this.autoAssignPlayerToCodenames(room, player.id);
    }

    this.broadcastRoomState(room);
    return {
      ok: true,
      data: {
        isSpectator: nextSpectator,
        joinNextRound: false,
      },
    };
  }
'@
  },
  @{
    Label = 'Codenames-Zuweisung ignoriert Zuschauer'
    Old = @'
    if (!room.players.has(targetId)) {
      return { ok: false, error: 'Spieler nicht im Raum gefunden.' };
    }

    if (!VALID_TEAMS.includes(payload.team) || !VALID_ROLES.includes(payload.role)) {
      return { ok: false, error: 'Ungültige Team- oder Rollenwahl.' };
    }
'@
    New = @'
    const targetPlayer = room.players.get(targetId);
    if (!targetPlayer) {
      return { ok: false, error: 'Spieler nicht im Raum gefunden.' };
    }
    if (targetPlayer.isSpectator) {
      return {
        ok: false,
        error: 'Zuschauer können keinem Codenames-Team zugewiesen werden.',
      };
    }

    if (!VALID_TEAMS.includes(payload.team) || !VALID_ROLES.includes(payload.role)) {
      return { ok: false, error: 'Ungültige Team- oder Rollenwahl.' };
    }
'@
  },
  @{
    Label = 'randomizeCodenamesTeams nur aktive Spieler'
    Old = @'
    const { room } = ctx.data;
    const shuffled = shuffle(Array.from(room.players.values()));
    room.codenamesAssignments.clear();
'@
    New = @'
    const { room } = ctx.data;
    const shuffled = shuffle(this.getActivePlayers(room));
    room.codenamesAssignments.clear();
'@
  },
  @{
    Label = 'swapCodenamesTeamsAndRoles, rematch, launchGame & handleGameAction'
    Old = @'
    // 2. Geheimdienstchef in jedem Team an den nächsten Spieler weitergeben
    const players = Array.from(room.players.values());
    for (const team of ['red', 'blue'] as CodenamesTeam[]) {
      const members = players.filter(
        (p) => room.codenamesAssignments.get(p.id)?.team === team
      );
      if (members.length < 2) continue;

      const currentChefIdx = members.findIndex(
        (p) => room.codenamesAssignments.get(p.id)?.role === 'spymaster'
      );
      const nextChefIdx =
        currentChefIdx >= 0 ? (currentChefIdx + 1) % members.length : 0;

      members.forEach((member, idx) => {
        room.codenamesAssignments.set(member.id, {
          team,
          role: idx === nextChefIdx ? 'spymaster' : 'operative',
        });
      });
    }
  }

  private rotatePlayerOrder(room: Room): void {
    const entries = Array.from(room.players.entries());
    if (entries.length < 2) return;
    const [first, ...rest] = entries;
    room.players = new Map([...rest, first]);
  }

  public startGame(socketId: string, gameId: GameId): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    return this.launchGame(ctx.data.room, gameId);
  }

  public rematch(socketId: string, swapTeams = false): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    if (!room.activeGame || !room.activeGameId) {
      return { ok: false, error: 'Es läuft aktuell kein Spiel für ein Rematch.' };
    }

    const sampleState = room.activeGame.getClientState(room.hostId) as {
      phase?: string;
    } | null;

    if (sampleState?.phase !== 'RESULT' && sampleState?.phase !== 'FINISHED') {
      return {
        ok: false,
        error: 'Ein Rematch ist erst in der Ergebnisansicht möglich.',
      };
    }

    const gameId = room.activeGameId;

    if (swapTeams) {
      if (gameId === 'codenames') {
        this.swapCodenamesTeamsAndRoles(room);
      } else {
        this.rotatePlayerOrder(room);
      }
    }

    return this.launchGame(room, gameId);
  }

  private launchGame(room: Room, gameId: GameId): ActionResult {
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
    this.clearAllRoomTimers(room);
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
      scheduleTimer: (callback, delayMs) =>
        this.scheduleRoomTimer(room, callback, delayMs),
      cancelTimer: (timer) => this.cancelRoomTimer(room, timer),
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

    if (room.isPaused) {
      return {
        ok: false,
        error: 'Das Spiel ist aktuell durch den Host pausiert.',
      };
    }

    return room.activeGame.handleAction(session.playerId, actionType, payload);
  }
'@
    New = @'
    // 2. Geheimdienstchef in jedem Team an den nächsten Spieler weitergeben
    const players = this.getActivePlayers(room);
    for (const team of ['red', 'blue'] as CodenamesTeam[]) {
      const members = players.filter(
        (p) => room.codenamesAssignments.get(p.id)?.team === team
      );
      if (members.length < 2) continue;

      const currentChefIdx = members.findIndex(
        (p) => room.codenamesAssignments.get(p.id)?.role === 'spymaster'
      );
      const nextChefIdx =
        currentChefIdx >= 0 ? (currentChefIdx + 1) % members.length : 0;

      members.forEach((member, idx) => {
        room.codenamesAssignments.set(member.id, {
          team,
          role: idx === nextChefIdx ? 'spymaster' : 'operative',
        });
      });
    }
  }

  private rotatePlayerOrder(room: Room): void {
    const entries = Array.from(room.players.entries());
    if (entries.length < 2) return;
    const [first, ...rest] = entries;
    room.players = new Map([...rest, first]);
  }

  public startGame(socketId: string, gameId: GameId): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    return this.launchGame(ctx.data.room, gameId);
  }

  public rematch(socketId: string, swapTeams = false): ActionResult {
    const ctx = this.getHostSession(socketId);
    if (!ctx.ok || !ctx.data) return { ok: false, error: ctx.error };

    const { room } = ctx.data;
    if (!room.activeGame || !room.activeGameId) {
      return { ok: false, error: 'Es läuft aktuell kein Spiel für ein Rematch.' };
    }

    const sampleState = room.activeGame.getClientState(
      this.getSampleActivePlayerId(room)
    ) as {
      phase?: string;
    } | null;

    if (sampleState?.phase !== 'RESULT' && sampleState?.phase !== 'FINISHED') {
      return {
        ok: false,
        error: 'Ein Rematch ist erst in der Ergebnisansicht möglich.',
      };
    }

    // Nachjoin-Zuschauer vor dem Rematch automatisch zu normalen Spielern machen
    this.promoteWaitingSpectators(room);

    const gameId = room.activeGameId;

    if (swapTeams) {
      if (gameId === 'codenames') {
        this.swapCodenamesTeamsAndRoles(room);
      } else {
        this.rotatePlayerOrder(room);
      }
    }

    return this.launchGame(room, gameId);
  }

  private launchGame(room: Room, gameId: GameId): ActionResult {
    const meta = AVAILABLE_GAMES.find((g) => g.id === gameId);
    if (!meta || !meta.implemented) {
      return { ok: false, error: 'Dieses Spiel ist noch nicht freigeschaltet.' };
    }

    // Zuschauer werden bei Spielerzahl, PIN-Prüfung und Teams ignoriert
    const connectedPlayers = this.getActiveConnectedPlayers(room);
    if (connectedPlayers.length < meta.minPlayers) {
      return {
        ok: false,
        error: `Für "${meta.name}" werden mindestens ${meta.minPlayers} aktive Spieler benötigt.`,
      };
    }

    if (room.matchMode === 'ranked') {
      if (connectedPlayers.length < 2) {
        return {
          ok: false,
          error: 'Für ein gewertetes Wettkampf-Match werden mindestens 2 aktive Spieler benötigt.',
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
    this.clearAllRoomTimers(room);
    room.activeMatchRecorded = false;
    room.lastRankedMatch = null;

    const gameContext: GameContext = {
      roomCode: room.code,
      getPlayers: () => this.getActivePlayers(room),
      getHostId: () => room.hostId,
      addScore: (playerId, delta) => {
        const p = room.players.get(playerId);
        if (p && !p.isSpectator) p.score += delta;
      },
      broadcastState: () => this.broadcastRoomState(room),
      endGame: () => this.stopActiveGame(room),
      scheduleTimer: (callback, delayMs) =>
        this.scheduleRoomTimer(room, callback, delayMs),
      cancelTimer: (timer) => this.cancelRoomTimer(room, timer),
    };

    const assignmentsRecord: Record<string, CodenamesPlayerAssignment> = {};
    for (const [pid, assign] of room.codenamesAssignments.entries()) {
      const p = room.players.get(pid);
      if (p && !p.isSpectator) {
        assignmentsRecord[pid] = { ...assign };
      }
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

    room.status = 'IN_GAME';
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

    const player = room.players.get(session.playerId);
    if (!player) {
      return { ok: false, error: 'Spieler nicht im Raum gefunden.' };
    }

    if (player.isSpectator) {
      return {
        ok: false,
        error: 'Als Zuschauer kannst du in dieser Runde keine Aktionen ausführen.',
      };
    }

    if (room.isPaused) {
      return {
        ok: false,
        error: 'Das Spiel ist aktuell durch den Host pausiert.',
      };
    }

    // Falls aus RESULT/FINISHED eine neue Runde im Spielmodul gestartet wird,
    // alle Nachjoin-Zuschauer vorher zu normalen Spielern hochstufen.
    const currentState = room.activeGame.getClientState(
      this.getSampleActivePlayerId(room)
    ) as { phase?: string } | null;
    if (currentState?.phase === 'RESULT' || currentState?.phase === 'FINISHED') {
      this.promoteWaitingSpectators(room);
    }

    return room.activeGame.handleAction(session.playerId, actionType, payload);
  }
'@
  },
  @{
    Label = 'maybeRecordFinishedRankedMatch & buildRecordMatchInput ignorieren Zuschauer'
    Old = @'
    const samplePlayerId =
      room.hostId || Array.from(room.players.keys())[0] || '';
    const sampleState = room.activeGame.getClientState(samplePlayerId) as {
      phase?: string;
    } | null;
'@
    New = @'
    const samplePlayerId = this.getSampleActivePlayerId(room);
    const sampleState = room.activeGame.getClientState(samplePlayerId) as {
      phase?: string;
    } | null;
'@
  },
  @{
    Label = 'buildRecordMatchInput filtert Zuschauer aus Codenames & Solo-Wertung'
    Old = @'
  private buildRecordMatchInput(
    _room: Room,
    gameId: GameId,
    state: ActiveGameClientState
  ): RecordMatchInput | null {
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

    const rawState = state as unknown as Record<string, unknown>;
    const rawList: GenericStandingRow[] = Array.isArray(rawState.leaderboard)
      ? (rawState.leaderboard as GenericStandingRow[])
      : Array.isArray(rawState.roundSummary)
      ? (rawState.roundSummary as GenericStandingRow[])
      : [];

    if (rawList.length < 2) return null;

    const useRoundDelta =
      gameId === 'chameleon' || gameId === 'question-imposter';

    const extraStatsByName = this.extractGameExtraStats(gameId, state);

    const scored = rawList.map((row) => ({
'@
    New = @'
  private buildRecordMatchInput(
    room: Room,
    gameId: GameId,
    state: ActiveGameClientState
  ): RecordMatchInput | null {
    const spectatorIds = new Set<string>();
    const spectatorNames = new Set<string>();
    for (const p of room.players.values()) {
      if (p.isSpectator) {
        spectatorIds.add(p.id);
        spectatorNames.add(p.name.toLowerCase());
      }
    }
    const isSpectatorEntry = (playerId?: string, name?: string): boolean => {
      if (playerId && spectatorIds.has(playerId)) return true;
      if (name && spectatorNames.has(name.toLowerCase())) return true;
      return false;
    };

    if (gameId === 'codenames') {
      const cn = state as CodenamesClientState;
      if (!cn.winnerTeam) return null;

      const activeCnPlayers = cn.players.filter(
        (p) => !isSpectatorEntry(p.playerId, p.name)
      );
      const redNames = activeCnPlayers
        .filter((p) => p.team === 'red')
        .map((p) => p.name);
      const blueNames = activeCnPlayers
        .filter((p) => p.team === 'blue')
        .map((p) => p.name);

      const winningTeam = cn.winnerTeam === 'red' ? redNames : blueNames;
      const losingTeam = cn.winnerTeam === 'red' ? blueNames : redNames;

      if (winningTeam.length === 0 || losingTeam.length === 0) return null;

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

    const rawState = state as unknown as Record<string, unknown>;
    const rawList: GenericStandingRow[] = (
      Array.isArray(rawState.leaderboard)
        ? (rawState.leaderboard as GenericStandingRow[])
        : Array.isArray(rawState.roundSummary)
        ? (rawState.roundSummary as GenericStandingRow[])
        : []
    ).filter((row) => !isSpectatorEntry(row.playerId, row.name));

    if (rawList.length < 2) return null;

    const useRoundDelta =
      gameId === 'chameleon' || gameId === 'question-imposter';

    const extraStatsByName = this.extractGameExtraStats(gameId, state);

    const scored = rawList.map((row) => ({
'@
  },
  @{
    Label = 'broadcastRoomState Anti-Spoiler & stopActiveGame Promotion'
    Old = @'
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

      let personalizedGameState: ActiveGameClientState | null = null;
      if (room.activeGame) {
        const rawState = room.activeGame.getClientState(player.id) as Record<
          string,
          unknown
        >;
        const patched: Record<string, unknown> = {
          ...rawState,
          isPaused: room.isPaused,
        };
        if (room.isPaused && 'endsAt' in patched) {
          patched.endsAt = null;
        }
        personalizedGameState = patched as unknown as ActiveGameClientState;
      }

      const stateForSocket: ClientRoomState = {
        roomCode: room.code,
        hostId: room.hostId,
        myPlayerId: player.id,
        matchMode: room.matchMode,
        isPaused: room.isPaused,
        pausedRemainingMs: room.pausedRemainingMs,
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
    this.clearAllRoomTimers(room);
    room.activeGame = null;
    room.activeGameId = null;
    room.activeMatchRecorded = false;
    room.lastRankedMatch = null;
    this.broadcastRoomState(room);
  }
'@
    New = @'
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
        isSpectator: Boolean(p.isSpectator),
        joinNextRound: Boolean(p.joinNextRound),
      };
    });

    const assignmentsRecord: Record<string, CodenamesPlayerAssignment> = {};
    for (const [pid, assign] of room.codenamesAssignments.entries()) {
      assignmentsRecord[pid] = { ...assign };
    }

    const sampleActiveId = this.getSampleActivePlayerId(room);

    for (const player of room.players.values()) {
      if (!player.connected || !player.socketId) continue;

      let personalizedGameState: ActiveGameClientState | null = null;
      if (room.activeGame && room.activeGameId) {
        let rawState: Record<string, unknown>;
        if (player.isSpectator) {
          try {
            const candidate = room.activeGame.getClientState(player.id);
            rawState = (candidate ??
              room.activeGame.getClientState(sampleActiveId)) as Record<
              string,
              unknown
            >;
          } catch {
            rawState = room.activeGame.getClientState(sampleActiveId) as Record<
              string,
              unknown
            >;
          }
        } else {
          rawState = room.activeGame.getClientState(player.id) as Record<
            string,
            unknown
          >;
        }

        let patched: Record<string, unknown> = {
          ...rawState,
          isPaused: room.isPaused,
          isSpectator: Boolean(player.isSpectator),
        };
        if (room.isPaused && 'endsAt' in patched) {
          patched.endsAt = null;
        }
        if (player.isSpectator) {
          patched = this.sanitizeSpectatorGameState(room.activeGameId, patched);
        }
        personalizedGameState = patched as unknown as ActiveGameClientState;
      }

      const stateForSocket: ClientRoomState = {
        roomCode: room.code,
        status: room.status,
        hostId: room.hostId,
        myPlayerId: player.id,
        matchMode: room.matchMode,
        isPaused: room.isPaused,
        pausedRemainingMs: room.pausedRemainingMs,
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
    this.clearAllRoomTimers(room);
    room.status = 'LOBBY';
    room.activeGame = null;
    room.activeGameId = null;
    room.activeMatchRecorded = false;
    room.lastRankedMatch = null;
    this.promoteWaitingSpectators(room);
    this.broadcastRoomState(room);
  }
'@
  }
)

# ============================================================================
# 3) server/src/index.ts (vollständige Datei)
# ============================================================================
$serverIndexContent = @'
import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server } from 'socket.io';
import {
  ActionResult,
  AvatarOverlay,
  ChameleonSettings,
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
  RankingsResponse,
  StadtLandFlussSettings,
  TabuSettings,
  WavelengthSettings,
  WordleSettings,
  WorldleSettings,
} from '../../shared/types';
import { AVAILABLE_GAMES } from './core/gameRegistry';
import { RankingStore } from './core/RankingStore';
import { RoomManager } from './core/RoomManager';

const PORT = Number(process.env.PORT) || 3001;

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', message: 'Party-Plattform Server läuft.' });
});

const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const rankingStore = new RankingStore();
const roomManager = new RoomManager(io, rankingStore);

io.on('connection', (socket) => {
  console.log(`[Socket] Verbunden: ${socket.id}`);

  socket.on(
    'room:create',
    (
      payload: { playerId: string; playerName: string },
      callback?: (res: ActionResult<{ roomCode: string }>) => void
    ) => {
      callback?.(roomManager.createRoom(socket, payload.playerId, payload.playerName));
    }
  );

  socket.on(
    'room:join',
    (
      payload: { roomCode: string; playerId: string; playerName: string },
      callback?: (res: ActionResult<{ roomCode: string }>) => void
    ) => {
      callback?.(
        roomManager.joinRoom(socket, payload.roomCode, payload.playerId, payload.playerName)
      );
    }
  );

  socket.on(
    'room:reconnect',
    (
      payload: { roomCode: string; playerId: string; playerName?: string },
      callback?: (res: ActionResult<{ roomCode: string }>) => void
    ) => {
      callback?.(
        roomManager.reconnectPlayer(
          socket,
          payload.roomCode,
          payload.playerId,
          payload.playerName
        )
      );
    }
  );

  socket.on('room:leave', () => {
    roomManager.leaveRoom(socket.id);
  });

  socket.on('room:resetScores', (callback?: (res: ActionResult) => void) => {
    callback?.(roomManager.resetScores(socket.id));
  });

  // ==========================================================
  // ZUSCHAUER- / NACHJOIN-MODUS & KOMFORT-UPGRADE B1
  // ==========================================================

  socket.on(
    'room:toggleSpectator',
    (
      payloadOrCallback?:
        | unknown
        | ((
            res: ActionResult<{ isSpectator: boolean; joinNextRound: boolean }>
          ) => void),
      maybeCallback?: (
        res: ActionResult<{ isSpectator: boolean; joinNextRound: boolean }>
      ) => void
    ) => {
      const callback =
        typeof payloadOrCallback === 'function' ? payloadOrCallback : maybeCallback;
      callback?.(roomManager.toggleSpectator(socket.id));
    }
  );

  socket.on(
    'room:togglePause',
    (callback?: (res: ActionResult<{ isPaused: boolean }>) => void) => {
      callback?.(roomManager.togglePause(socket.id));
    }
  );

  socket.on(
    'room:rematch',
    (
      payloadOrCallback?:
        | { swapTeams?: boolean }
        | ((res: ActionResult) => void),
      maybeCallback?: (res: ActionResult) => void
    ) => {
      const callback =
        typeof payloadOrCallback === 'function' ? payloadOrCallback : maybeCallback;
      const swapTeams =
        typeof payloadOrCallback === 'object' && payloadOrCallback !== null
          ? Boolean(payloadOrCallback.swapTeams)
          : false;

      callback?.(roomManager.rematch(socket.id, swapTeams));
    }
  );

  // ==========================================================
  // WETTKAMPF- & RANKING-EVENTS
  // ==========================================================

  socket.on(
    'room:setMatchMode',
    (
      payload: { mode?: MatchMode; matchMode?: MatchMode },
      callback?: (res: ActionResult) => void
    ) => {
      const nextMode = payload?.mode ?? payload?.matchMode;
      if (!nextMode) {
        callback?.({ ok: false, error: 'Kein Spielmodus angegeben.' });
        return;
      }
      callback?.(roomManager.setMatchMode(socket.id, nextMode));
    }
  );

  socket.on(
    'ranking:auth',
    (
      payload: { name: string; pin: string },
      callback?: (
        res: ActionResult<{ profile: PlayerRankingProfile; created: boolean }>
      ) => void
    ) => {
      const name = typeof payload?.name === 'string' ? payload.name : '';
      const pin = typeof payload?.pin === 'string' ? payload.pin : '';
      callback?.(roomManager.authenticateRankingPlayer(socket.id, name, pin));
    }
  );

  socket.on(
    'ranking:setOverlay',
    (
      payload: { name: string; pin: string; overlay: AvatarOverlay },
      callback?: (res: ActionResult<PlayerRankingProfile>) => void
    ) => {
      const name = typeof payload?.name === 'string' ? payload.name : '';
      const pin = typeof payload?.pin === 'string' ? payload.pin : '';
      callback?.(
        roomManager.setPlayerOverlay(socket.id, name, pin, payload?.overlay)
      );
    }
  );

  socket.on(
    'ranking:get',
    (
      payloadOrCallback?:
        | { gameId?: GameId | null }
        | ((res: ActionResult<RankingsResponse>) => void),
      maybeCallback?: (res: ActionResult<RankingsResponse>) => void
    ) => {
      const callback =
        typeof payloadOrCallback === 'function' ? payloadOrCallback : maybeCallback;

      const rawGameId =
        typeof payloadOrCallback === 'object' && payloadOrCallback !== null
          ? payloadOrCallback.gameId
          : undefined;

      const validGameId =
        rawGameId && AVAILABLE_GAMES.some((g) => g.id === rawGameId)
          ? rawGameId
          : undefined;

      const data = rankingStore.getPublicRankings(validGameId);
      callback?.({ ok: true, data });
    }
  );

  // ==========================================================
  // SPIEL-EINSTELLUNGEN & STEUERUNG
  // ==========================================================

  socket.on(
    'room:updateChameleonSettings',
    (payload: Partial<ChameleonSettings>, callback?: (res: ActionResult) => void) => {
      callback?.(roomManager.updateChameleonSettings(socket.id, payload));
    }
  );

  socket.on(
    'room:updateQuestionImposterSettings',
    (
      payload: Partial<QuestionImposterSettings>,
      callback?: (res: ActionResult) => void
    ) => {
      callback?.(roomManager.updateQuestionImposterSettings(socket.id, payload));
    }
  );

  socket.on(
    'room:updateWavelengthSettings',
    (payload: Partial<WavelengthSettings>, callback?: (res: ActionResult) => void) => {
      callback?.(roomManager.updateWavelengthSettings(socket.id, payload));
    }
  );

  socket.on(
    'room:updateCodenamesSettings',
    (payload: Partial<CodenamesSettings>, callback?: (res: ActionResult) => void) => {
      callback?.(roomManager.updateCodenamesSettings(socket.id, payload));
    }
  );

  socket.on(
    'room:updateQuizDuellSettings',
    (payload: Partial<QuizDuellSettings>, callback?: (res: ActionResult) => void) => {
      callback?.(roomManager.updateQuizDuellSettings(socket.id, payload));
    }
  );

  socket.on(
    'room:updatePantomimeSettings',
    (payload: Partial<PantomimeSettings>, callback?: (res: ActionResult) => void) => {
      callback?.(roomManager.updatePantomimeSettings(socket.id, payload));
    }
  );

  socket.on(
    'room:updateHigherLowerSettings',
    (payload: Partial<HigherLowerSettings>, callback?: (res: ActionResult) => void) => {
      callback?.(roomManager.updateHigherLowerSettings(socket.id, payload));
    }
  );

  socket.on(
    'room:updateWorldleSettings',
    (payload: Partial<WorldleSettings>, callback?: (res: ActionResult) => void) => {
      callback?.(roomManager.updateWorldleSettings(socket.id, payload));
    }
  );

  socket.on(
    'room:updateStadtLandFlussSettings',
    (
      payload: Partial<StadtLandFlussSettings>,
      callback?: (res: ActionResult) => void
    ) => {
      callback?.(roomManager.updateStadtLandFlussSettings(socket.id, payload));
    }
  );

  socket.on(
    'room:updateTabuSettings',
    (payload: Partial<TabuSettings>, callback?: (res: ActionResult) => void) => {
      callback?.(roomManager.updateTabuSettings(socket.id, payload));
    }
  );

  socket.on(
    'room:updateJustOneSettings',
    (payload: Partial<JustOneSettings>, callback?: (res: ActionResult) => void) => {
      callback?.(roomManager.updateJustOneSettings(socket.id, payload));
    }
  );

  socket.on(
    'room:updateWordleSettings',
    (payload: Partial<WordleSettings>, callback?: (res: ActionResult) => void) => {
      callback?.(roomManager.updateWordleSettings(socket.id, payload));
    }
  );

  socket.on(
    'room:setCodenamesAssignment',
    (
      payload: { targetPlayerId?: string; team: CodenamesTeam; role: CodenamesRole },
      callback?: (res: ActionResult) => void
    ) => {
      callback?.(roomManager.setCodenamesAssignment(socket.id, payload));
    }
  );

  socket.on(
    'room:randomizeCodenamesTeams',
    (callback?: (res: ActionResult) => void) => {
      callback?.(roomManager.randomizeCodenamesTeams(socket.id));
    }
  );

  socket.on(
    'room:startGame',
    (payload: { gameId: GameId }, callback?: (res: ActionResult) => void) => {
      callback?.(roomManager.startGame(socket.id, payload.gameId));
    }
  );

  socket.on('room:endGame', (callback?: (res: ActionResult) => void) => {
    callback?.(roomManager.endGame(socket.id));
  });

  socket.on(
    'game:action',
    (
      payload: { type: string; data?: unknown },
      callback?: (res: ActionResult) => void
    ) => {
      callback?.(roomManager.handleGameAction(socket.id, payload.type, payload.data));
    }
  );

  socket.on('disconnect', () => {
    console.log(`[Socket] Getrennt: ${socket.id}`);
    roomManager.handleDisconnect(socket.id);
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Party-Plattform Server aktiv auf http://localhost:${PORT}`);
});
'@
Set-Content -Path $serverIndexPath -Value $serverIndexContent -Encoding UTF8
Write-Host "[OK] Geschrieben: $serverIndexPath" -ForegroundColor Green

# ============================================================================
# 4) client/src/components/LobbyScreen.tsx
# ============================================================================
Update-ExactBlocks -Path $lobbyPath -Replacements @(
  @{
    Label = 'LobbyScreenProps onToggleSpectator'
    Old = @'
interface LobbyScreenProps {
  roomState: ClientRoomState;
  error: string | null;
  onStartGame: (gameId: GameId) => void;
  onResetScores: () => void;
  onSetMatchMode: (mode: MatchMode) => void;
'@
    New = @'
interface LobbyScreenProps {
  roomState: ClientRoomState;
  error: string | null;
  onStartGame: (gameId: GameId) => void;
  onResetScores: () => void;
  onToggleSpectator?: () => void;
  onSetMatchMode: (mode: MatchMode) => void;
'@
  },
  @{
    Label = 'LobbyScreen Parameter & Zuschauer-Filter'
    Old = @'
export function LobbyScreen({
  roomState,
  error,
  onStartGame,
  onResetScores,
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

  const connectedPlayers = roomState.players.filter((p) => p.connected);
  const connectedCount = connectedPlayers.length;
  const unverifiedConnected = connectedPlayers.filter((p) => !p.rankedVerified);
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
    (p) => cnAssignments[p.id]?.team === 'red'
  );
  const blueMembers = roomState.players.filter(
    (p) => cnAssignments[p.id]?.team === 'blue'
  );
'@
    New = @'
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
'@
  },
  @{
    Label = 'PIN-Box ignoriert Zuschauer im Wettkampf-Modus'
    Old = @'
        {/* Kompakte PIN-Verifizierung im Wettkampf-Modus */}
        {isRanked && myPlayer && (
          <div
            className={`mb-6 rounded-2xl border p-4 ${
              myPlayer.rankedVerified
                ? 'border-emerald-500/40 bg-emerald-500/10'
                : 'border-amber-500/50 bg-slate-900/95'
            }`}
          >
            {myPlayer.rankedVerified ? (
'@
    New = @'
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
'@
  },
  @{
    Label = 'Lobby Spielerliste: Zuschauen/Mitspielen Button & 👁-Badge'
    Old = @'
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-indigo-400" />
                  <h2 className="font-bold text-white">
                    Spieler ({roomState.players.length}/10)
                  </h2>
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
                      }`}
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
                            {isRanked && (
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
'@
    New = @'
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
'@
  },
  @{
    Label = 'Codenames Team-Buttons für Zuschauer deaktivieren (Rot)'
    Old = @'
                              <div className="grid grid-cols-2 gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSetCodenamesAssignment('red', 'spymaster')
                                  }
                                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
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
                                  onClick={() =>
                                    onSetCodenamesAssignment('red', 'operative')
                                  }
                                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                                    myCnAssign?.team === 'red' &&
                                    myCnAssign?.role === 'operative'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-slate-900 text-rose-200 hover:bg-rose-900/50'
                                  }`}
                                >
                                  Als Ermittler
                                </button>
                              </div>
'@
    New = @'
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
'@
  },
  @{
    Label = 'Codenames Team-Buttons für Zuschauer deaktivieren (Blau)'
    Old = @'
                              <div className="grid grid-cols-2 gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSetCodenamesAssignment('blue', 'spymaster')
                                  }
                                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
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
                                  onClick={() =>
                                    onSetCodenamesAssignment('blue', 'operative')
                                  }
                                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                                    myCnAssign?.team === 'blue' &&
                                    myCnAssign?.role === 'operative'
                                      ? 'bg-sky-600 text-white'
                                      : 'bg-slate-900 text-sky-200 hover:bg-sky-900/50'
                                  }`}
                                >
                                  Als Ermittler
                                </button>
                              </div>
'@
    New = @'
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
'@
  }
)

# ============================================================================
# 5) client/src/components/TopBar.tsx (vollständige Datei)
# ============================================================================
$topBarContent = @'
import { useState } from 'react';
import {
  Check,
  Copy,
  LogOut,
  Pause,
  Play,
  StopCircle,
  Trophy,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ClientRoomState } from '../../../shared/types';

interface TopBarProps {
  roomState: ClientRoomState;
  connected: boolean;
  onLeave: () => void;
  onEndGame: () => void;
  onOpenRankings: () => void;
  onTogglePause: () => void;
}

export function TopBar({
  roomState,
  connected,
  onLeave,
  onEndGame,
  onOpenRankings,
  onTogglePause,
}: TopBarProps) {
  const [copied, setCopied] = useState(false);
  const isHost = roomState.hostId === roomState.myPlayerId;
  const isRanked = roomState.matchMode === 'ranked';
  const isPaused = Boolean(roomState.isPaused);

  const myPlayer = roomState.players.find((p) => p.id === roomState.myPlayerId);
  const isSpectator = Boolean(myPlayer?.isSpectator);
  const spectatorCount = roomState.players.filter(
    (p) => p.connected && p.isSpectator
  ).length;

  const currentPhase = (roomState.gameState as { phase?: string } | null)?.phase;
  const isTerminalPhase =
    currentPhase === 'RESULT' || currentPhase === 'FINISHED';
  const canPause = Boolean(roomState.activeGameId) && !isTerminalPhase;

  const frozenSeconds =
    typeof roomState.pausedRemainingMs === 'number' &&
    roomState.pausedRemainingMs > 0
      ? Math.ceil(roomState.pausedRemainingMs / 1000)
      : null;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomState.roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignorieren, Code bleibt gut lesbar sichtbar
    }
  };

  return (
    <header
      className={`sticky top-0 z-20 border-b backdrop-blur ${
        isPaused
          ? 'border-amber-400/60 bg-slate-950/95'
          : isRanked
          ? 'border-amber-500/40 bg-slate-950/95'
          : 'border-slate-800 bg-slate-950/90'
      }`}
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-lg font-extrabold tracking-tight text-white">
            Party<span className="text-indigo-400">Box</span>
          </span>

          <button
            onClick={handleCopyCode}
            title="Raum-Code kopieren"
            className="flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1 font-mono text-sm font-bold tracking-widest text-indigo-300 transition hover:bg-indigo-500/25"
          >
            <span>{roomState.roomCode}</span>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>

          {isRanked && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
              <Trophy className="h-3 w-3" />
              <span>Wettkampf</span>
            </span>
          )}

          {isSpectator ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-sky-300">
              <span>👁</span>
              <span>Zuschauer</span>
            </span>
          ) : (
            spectatorCount > 0 && (
              <span
                title={`${spectatorCount} Zuschauer im Raum`}
                className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-bold text-sky-300"
              >
                <span>👁</span>
                <span>{spectatorCount}</span>
              </span>
            )
          )}

          <span
            className={`flex items-center gap-1 text-xs font-medium ${
              connected ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {connected ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {connected ? 'Verbunden' : 'Verbinde neu…'}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenRankings}
            title="Wettkampf-Rangliste öffnen"
            className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
          >
            <span>🏆</span>
            <span className="hidden sm:inline">Rangliste</span>
          </button>

          {isHost && canPause && (
            <button
              type="button"
              onClick={onTogglePause}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                isPaused
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                  : 'border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
              }`}
            >
              {isPaused ? (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Weiter</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </>
              )}
            </button>
          )}

          {isHost && roomState.activeGameId && (
            <button
              onClick={onEndGame}
              className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
            >
              <StopCircle className="h-4 w-4" />
              <span>Zur Lobby</span>
            </button>
          )}

          <button
            onClick={onLeave}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
            <span>Verlassen</span>
          </button>
        </div>
      </div>

      {/* Klares Pause-Banner für alle Spieler */}
      {isPaused && roomState.activeGameId && (
        <div className="border-t border-amber-500/40 bg-amber-500/20 px-4 py-2.5">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-amber-100 sm:text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span>⏸ Pause durch Host</span>
              {frozenSeconds !== null && (
                <span className="rounded-md bg-slate-950/60 px-2 py-0.5 font-mono text-xs text-amber-300">
                  Timer eingefroren bei {frozenSeconds}s
                </span>
              )}
            </div>

            {isHost && (
              <button
                type="button"
                onClick={onTogglePause}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Spiel fortsetzen</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
'@
Set-Content -Path $topBarPath -Value $topBarContent -Encoding UTF8
Write-Host "[OK] Geschrieben: $topBarPath" -ForegroundColor Green

# ============================================================================
# 6) client/src/games/GameRouter.tsx (vollständige Datei)
# ============================================================================
$gameRouterContent = @'
import { ReactNode } from 'react';
import {
  ActionResult,
  BluffPoolClientState,
  ChameleonClientState,
  ClientRoomState,
  CodenamesClientState,
  HigherLowerClientState,
  JustOneClientState,
  PantomimeClientState,
  QuestionImposterClientState,
  QuizDuellClientState,
  StadtLandFlussClientState,
  TabuClientState,
  WavelengthClientState,
  WordleClientState,
  WorldleClientState,
} from '../../../shared/types';
import { BluffPoolView } from './bluffPool/BluffPoolView';
import { ChameleonView } from './chameleon/ChameleonView';
import { QuestionImposterView } from './questionImposter/QuestionImposterView';
import { WavelengthView } from './wavelength/WavelengthView';
import { CodenamesView } from './codenames/CodenamesView';
import { QuizDuellView } from './quizDuell/QuizDuellView';
import { PantomimeView } from './pantomime/PantomimeView';
import { HigherLowerView } from './higherLower/HigherLowerView';
import { WorldleView } from './worldle/WorldleView';
import { StadtLandFlussView } from './stadtLandFluss/StadtLandFlussView';
import { TabuView } from './tabu/TabuView';
import { JustOneView } from './justOne/JustOneView';
import { WordleView } from './wordle/WordleView';

interface GameRouterProps {
  roomState: ClientRoomState;
  onGameAction: (
    type: string,
    data?: unknown,
    callback?: (res: ActionResult) => void
  ) => void;
  onEndGame: () => void;
}

export function GameRouter({
  roomState,
  onGameAction,
  onEndGame,
}: GameRouterProps) {
  const myPlayer = roomState.players.find((p) => p.id === roomState.myPlayerId);
  const isSpectator = Boolean(myPlayer?.isSpectator);
  const joinNextRound = Boolean(myPlayer?.joinNextRound);

  const effectiveOnGameAction: GameRouterProps['onGameAction'] = isSpectator
    ? (_type, _data, callback) => {
        callback?.({
          ok: false,
          error: 'Im Zuschauer-Modus sind Spielaktionen deaktiviert.',
        });
      }
    : onGameAction;

  let gameView: ReactNode;
  switch (roomState.activeGameId) {
    case 'bluff-pool':
      gameView = (
        <BluffPoolView
          roomState={roomState}
          gameState={roomState.gameState as BluffPoolClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'chameleon':
      gameView = (
        <ChameleonView
          roomState={roomState}
          gameState={roomState.gameState as ChameleonClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'question-imposter':
      gameView = (
        <QuestionImposterView
          roomState={roomState}
          gameState={roomState.gameState as QuestionImposterClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'wavelength':
      gameView = (
        <WavelengthView
          roomState={roomState}
          gameState={roomState.gameState as WavelengthClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'codenames':
      gameView = (
        <CodenamesView
          roomState={roomState}
          gameState={roomState.gameState as CodenamesClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'quiz-duell':
      gameView = (
        <QuizDuellView
          roomState={roomState}
          gameState={roomState.gameState as QuizDuellClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'pantomime':
      gameView = (
        <PantomimeView
          roomState={roomState}
          gameState={roomState.gameState as PantomimeClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'higher-lower':
      gameView = (
        <HigherLowerView
          roomState={roomState}
          gameState={roomState.gameState as HigherLowerClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'worldle':
      gameView = (
        <WorldleView
          roomState={roomState}
          gameState={roomState.gameState as WorldleClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'stadt-land-fluss':
      gameView = (
        <StadtLandFlussView
          roomState={roomState}
          gameState={roomState.gameState as StadtLandFlussClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'tabu':
      gameView = (
        <TabuView
          roomState={roomState}
          gameState={roomState.gameState as TabuClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'just-one':
      gameView = (
        <JustOneView
          roomState={roomState}
          gameState={roomState.gameState as JustOneClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'wordle':
      gameView = (
        <WordleView
          roomState={roomState}
          gameState={roomState.gameState as WordleClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    default:
      gameView = (
        <div className="mx-auto max-w-xl px-4 py-16 text-center text-slate-400">
          Unbekanntes Spielmodul.
        </div>
      );
      break;
  }

  if (!isSpectator) {
    return <>{gameView}</>;
  }

  return (
    <div>
      <div className="mx-auto max-w-5xl px-4 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs font-semibold text-sky-200 sm:text-sm">
          <span>
            {joinNextRound
              ? '👁 Du schaust gerade zu – du steigst automatisch in der nächsten Runde ein.'
              : '👁 Du schaust diese Runde zu – in der Lobby kannst du wieder auf „Mitspielen“ wechseln.'}
          </span>
          <span className="rounded-md bg-slate-950/60 px-2 py-0.5 text-[11px] font-bold text-sky-300">
            Zuschauer-Modus
          </span>
        </div>
      </div>

      <fieldset
        disabled
        onSubmitCapture={(e) => e.preventDefault()}
        onKeyDownCapture={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
          }
        }}
        className="m-0 w-full min-w-0 border-0 p-0 [&_button]:pointer-events-none [&_button]:opacity-50 [&_form]:pointer-events-none [&_input]:pointer-events-none [&_input]:opacity-40 [&_select]:pointer-events-none [&_select]:opacity-40 [&_textarea]:pointer-events-none [&_textarea]:opacity-40"
      >
        {gameView}
      </fieldset>
    </div>
  );
}
'@
Set-Content -Path $gameRouterPath -Value $gameRouterContent -Encoding UTF8
Write-Host "[OK] Geschrieben: $gameRouterPath" -ForegroundColor Green

# ============================================================================
# 7) Optional: onToggleSpectator in client/src/App.tsx automatisch verdrahten
# ============================================================================
$appPath = 'client\src\App.tsx'
if (Test-Path $appPath) {
  $appRaw = Get-Content -Path $appPath -Raw -Encoding UTF8
  if ($appRaw -notmatch 'room:toggleSpectator') {
    $socketMatch = [regex]::Match(
      $appRaw,
      "([A-Za-z_`$][\w`$]*(?:\.current)?\??)\.emit\(\s*['""]room:(?:togglePause|resetScores)['""]"
    )
    if ($socketMatch.Success -and ($appRaw -match '<LobbyScreen') -and ($appRaw -match 'onResetScores=')) {
      $socketExpr = $socketMatch.Groups[1].Value
      $errAction = if ($appRaw -match '\bsetError\(') {
        'if (res && !res.ok && res.error) setError(res.error);'
      } else {
        'if (res && !res.ok && res.error) console.warn(res.error);'
      }
      $propSnippet = "onToggleSpectator={() => { $socketExpr.emit('room:toggleSpectator', (res?: { ok: boolean; error?: string }) => { $errAction }); }}`r`n          onResetScores="
      $updatedApp = [regex]::Replace($appRaw, 'onResetScores=', [System.Text.RegularExpressions.MatchEvaluator]{ param($m) $propSnippet }, 1)
      Set-Content -Path $appPath -Value $updatedApp -Encoding UTF8
      Write-Host "[OK] Auto-Verdrahtung in $appPath ergänzt (onToggleSpectator -> $socketExpr.emit('room:toggleSpectator'))." -ForegroundColor Green
    } else {
      Write-Host "[Hinweis] Konnte Socket-Aufruf in $appPath nicht eindeutig erkennen. Bitte übergib onToggleSpectator={() => socket.emit('room:toggleSpectator', ...)} manuell an <LobbyScreen />." -ForegroundColor Yellow
    }
  } else {
    Write-Host "[Skip] $appPath enthält bereits room:toggleSpectator." -ForegroundColor DarkGray
  }
}

# ============================================================================
# 8) Build-Prüfung für server & client
# ============================================================================
Write-Host "`n=== Build: server ===" -ForegroundColor Cyan
Push-Location server
try {
  npm run build
  if ($LASTEXITCODE -ne 0) {
    throw "server build fehlgeschlagen (Exit-Code $LASTEXITCODE)"
  }
} finally {
  Pop-Location
}

Write-Host "`n=== Build: client ===" -ForegroundColor Cyan
Push-Location client
try {
  npm run build
  if ($LASTEXITCODE -ne 0) {
    throw "client build fehlgeschlagen (Exit-Code $LASTEXITCODE)"
  }
} finally {
  Pop-Location
}

Write-Host "`nFertig! Zuschauer- / Nachjoin-Modus erfolgreich eingebaut und gebaut." -ForegroundColor Green