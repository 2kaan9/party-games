"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RoomManager = void 0;
const gameRegistry_1 = require("./gameRegistry");
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS_PER_ROOM = 10;
const EMPTY_ROOM_TTL_MS = 10 * 60 * 1000;
const VALID_MATCH_MODES = ['locker', 'ranked'];
const VALID_THEMES = ['normal', 'anime', 'gemischt'];
const VALID_WAVELENGTH_ROUNDS = [4, 6, 8, 10];
const VALID_QUIZ_ROUNDS = [5, 10, 15];
const VALID_SECONDS_45_60_90 = [45, 60, 90];
const VALID_PANTOMIME_SKIPS = [1, 2, 3];
const VALID_HIGHER_LOWER_ROUNDS = [8, 12, 16];
const VALID_ROUNDS_3_5_8 = [3, 5, 8];
const VALID_JUST_ONE_ROUNDS = [6, 8, 10, 13];
const VALID_WORDLE_ROUNDS = [3, 5, 7];
const VALID_WORDLE_LENGTHS = [5, 6, 'gemischt'];
const VALID_WORLDLE_DIFFICULTIES = ['easy', 'mixed'];
const VALID_TEAMS = ['red', 'blue'];
const VALID_ROLES = ['spymaster', 'operative'];
function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
class RoomManager {
    io;
    rankingStore;
    rooms = new Map();
    socketToSession = new Map();
    // Merkt sich eine vor dem Raumbeitritt erfolgte PIN-Verifizierung pro Socket
    socketVerifiedName = new Map();
    constructor(io, rankingStore) {
        this.io = io;
        this.rankingStore = rankingStore;
    }
    generateRoomCode() {
        for (let attempt = 0; attempt < 50; attempt++) {
            let code = '';
            for (let i = 0; i < 4; i++) {
                code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
            }
            if (!this.rooms.has(code))
                return code;
        }
        throw new Error('Konnte keinen freien Raum-Code erzeugen.');
    }
    sanitizeName(raw) {
        return raw.trim().replace(/\s+/g, ' ').slice(0, 18);
    }
    isPlayerVerifiedInRoom(room, player) {
        const verifiedName = room.verifiedPlayers.get(player.id);
        if (!verifiedName)
            return false;
        return verifiedName.toLowerCase() === player.name.toLowerCase();
    }
    autoAssignPlayerToCodenames(room, playerId) {
        const entries = Array.from(room.codenamesAssignments.values());
        const redCount = entries.filter((a) => a.team === 'red').length;
        const blueCount = entries.filter((a) => a.team === 'blue').length;
        const team = redCount <= blueCount ? 'red' : 'blue';
        const hasSpymaster = entries.some((a) => a.team === team && a.role === 'spymaster');
        room.codenamesAssignments.set(playerId, {
            team,
            role: hasSpymaster ? 'operative' : 'spymaster',
        });
    }
    getActivePlayers(room) {
        return Array.from(room.players.values()).filter((p) => !p.isSpectator);
    }
    getActiveConnectedPlayers(room) {
        return Array.from(room.players.values()).filter((p) => p.connected && !p.isSpectator);
    }
    getSampleActivePlayerId(room) {
        const host = room.players.get(room.hostId);
        if (host && !host.isSpectator)
            return host.id;
        const firstActive = this.getActivePlayers(room)[0];
        return firstActive?.id ?? room.hostId ?? Array.from(room.players.keys())[0] ?? '';
    }
    promoteWaitingSpectators(room) {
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
    sanitizeSpectatorGameState(gameId, raw) {
        const s = { ...raw, isSpectator: true };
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
            if (field in s)
                s[field] = false;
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
            if (field in s)
                s[field] = null;
        }
        if ('myGuesses' in s)
            s.myGuesses = [];
        if ('myAnswers' in s)
            s.myAnswers = [];
        // Spielspezifischer Anti-Spoiler (keine geheimen Rollen, Zielwörter oder privaten Hinweise)
        switch (gameId) {
            case 'bluff-pool': {
                if (Array.isArray(s.voteOptions)) {
                    s.voteOptions = s.voteOptions.map((opt) => opt && typeof opt === 'object'
                        ? { ...opt, isOwn: false }
                        : opt);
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
                        if (!card || typeof card !== 'object')
                            return card;
                        const c = card;
                        return c.revealed ? c : { ...c, color: null };
                    });
                }
                break;
            }
            case 'quiz-duell': {
                if (phase !== 'REVEAL' && phase !== 'RESULT') {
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
                            ...s.rightCard,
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
    // ==========================================================================
    // PAUSIERBARE TIMER-VERWALTUNG PRO RAUM
    // ==========================================================================
    scheduleRoomTimer(room, callback, delayMs) {
        const safeDelay = Math.max(50, Math.round(delayMs));
        const entry = {
            initialHandle: null,
            currentHandle: null,
            callback,
            firesAt: Date.now() + safeDelay,
            remainingMs: room.isPaused ? safeDelay : null,
            cancelled: false,
        };
        if (room.isPaused) {
            // Platzhalter-Handle anlegen und sofort stoppen; startet automatisch bei Resume
            const placeholder = setTimeout(() => { }, 0);
            clearTimeout(placeholder);
            entry.initialHandle = placeholder;
            entry.currentHandle = null;
            room.managedTimers.set(placeholder, entry);
            return placeholder;
        }
        const handle = setTimeout(() => {
            if (entry.cancelled)
                return;
            room.managedTimers.delete(entry.initialHandle);
            entry.currentHandle = null;
            entry.callback();
        }, safeDelay);
        entry.initialHandle = handle;
        entry.currentHandle = handle;
        room.managedTimers.set(handle, entry);
        return handle;
    }
    cancelRoomTimer(room, timer) {
        if (!timer)
            return;
        const entry = room.managedTimers.get(timer);
        if (entry) {
            entry.cancelled = true;
            if (entry.currentHandle) {
                clearTimeout(entry.currentHandle);
            }
            entry.currentHandle = null;
            room.managedTimers.delete(timer);
            return;
        }
        clearTimeout(timer);
    }
    clearAllRoomTimers(room) {
        for (const entry of room.managedTimers.values()) {
            entry.cancelled = true;
            if (entry.currentHandle) {
                clearTimeout(entry.currentHandle);
            }
            entry.currentHandle = null;
        }
        room.managedTimers.clear();
        room.isPaused = false;
        room.pausedAt = null;
        room.pausedRemainingMs = null;
    }
    shiftGameTimestamps(game, deltaMs) {
        if (deltaMs <= 0)
            return;
        const target = game;
        const timestampFields = [
            'endsAt',
            'questionStartedAt',
            'questionEndsAt',
            'actingEndsAt',
            'roundStartedAt',
            'roundEndsAt',
        ];
        for (const field of timestampFields) {
            if (typeof target[field] === 'number') {
                target[field] = target[field] + deltaMs;
            }
        }
    }
    togglePause(socketId) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
        const { room } = ctx.data;
        if (!room.activeGame || !room.activeGameId) {
            return { ok: false, error: 'Es läuft aktuell kein Spiel zum Pausieren.' };
        }
        const sampleState = room.activeGame.getClientState(this.getSampleActivePlayerId(room));
        if (sampleState?.phase === 'RESULT' || sampleState?.phase === 'FINISHED') {
            return {
                ok: false,
                error: 'In der Ergebnisansicht kann das Spiel nicht pausiert werden.',
            };
        }
        const now = Date.now();
        if (!room.isPaused) {
            // PAUSIEREN: alle aktiven Server-Timer einfrieren & Restzeit sichern
            let maxRemaining = 0;
            for (const entry of room.managedTimers.values()) {
                if (!entry.cancelled && entry.currentHandle) {
                    clearTimeout(entry.currentHandle);
                    entry.currentHandle = null;
                    const remaining = Math.max(250, entry.firesAt - now);
                    entry.remainingMs = remaining;
                    if (remaining > maxRemaining) {
                        maxRemaining = remaining;
                    }
                }
            }
            if (maxRemaining === 0 && typeof sampleState?.endsAt === 'number') {
                maxRemaining = Math.max(0, sampleState.endsAt - now);
            }
            room.isPaused = true;
            room.pausedAt = now;
            room.pausedRemainingMs = maxRemaining > 0 ? maxRemaining : null;
            this.broadcastRoomState(room);
            return { ok: true, data: { isPaused: true } };
        }
        // FORTSETZEN: Timestamps um Pausendauer verschieben & Timer mit Restzeit neu starten
        const pauseDuration = room.pausedAt ? Math.max(0, now - room.pausedAt) : 0;
        this.shiftGameTimestamps(room.activeGame, pauseDuration);
        room.isPaused = false;
        room.pausedAt = null;
        room.pausedRemainingMs = null;
        for (const entry of Array.from(room.managedTimers.values())) {
            if (!entry.cancelled && entry.remainingMs !== null) {
                const delay = Math.max(200, entry.remainingMs);
                entry.remainingMs = null;
                entry.firesAt = now + delay;
                entry.currentHandle = setTimeout(() => {
                    if (entry.cancelled)
                        return;
                    room.managedTimers.delete(entry.initialHandle);
                    entry.currentHandle = null;
                    entry.callback();
                }, delay);
            }
        }
        this.broadcastRoomState(room);
        return { ok: true, data: { isPaused: false } };
    }
    // ==========================================================================
    // RAUM-VERWALTUNG
    // ==========================================================================
    createRoom(socket, playerId, rawName) {
        const name = this.sanitizeName(rawName);
        if (name.length < 2) {
            return { ok: false, error: 'Bitte gib einen Namen mit mindestens 2 Zeichen ein.' };
        }
        this.detachSocketFromCurrentRoom(socket.id);
        const code = this.generateRoomCode();
        const preVerified = this.socketVerifiedName.get(socket.id);
        const displayName = preVerified && preVerified.toLowerCase() === name.toLowerCase()
            ? preVerified
            : name;
        const player = {
            id: playerId,
            name: displayName,
            socketId: socket.id,
            score: 0,
            connected: true,
            isSpectator: false,
            joinNextRound: false,
        };
        const verifiedPlayers = new Map();
        if (preVerified && preVerified.toLowerCase() === displayName.toLowerCase()) {
            verifiedPlayers.set(playerId, preVerified);
        }
        const room = {
            code,
            status: 'LOBBY',
            hostId: playerId,
            matchMode: 'locker',
            isPaused: false,
            pausedAt: null,
            pausedRemainingMs: null,
            managedTimers: new Map(),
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
    joinRoom(socket, rawCode, playerId, rawName) {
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
        const joiningMidGame = room.status === 'IN_GAME' || Boolean(room.activeGame);
        const preVerified = this.socketVerifiedName.get(socket.id);
        const displayName = preVerified && preVerified.toLowerCase() === name.toLowerCase()
            ? preVerified
            : name;
        const nameTaken = Array.from(room.players.values()).some((p) => p.name.toLowerCase() === displayName.toLowerCase());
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
    }
    reconnectPlayer(socket, rawCode, playerId, rawName) {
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
        if (rawName && !this.isPlayerVerifiedInRoom(room, player)) {
            const cleaned = this.sanitizeName(rawName);
            if (cleaned.length >= 2)
                player.name = cleaned;
        }
        const verifiedName = room.verifiedPlayers.get(playerId);
        if (verifiedName) {
            this.socketVerifiedName.set(socket.id, verifiedName);
        }
        this.cancelCleanupTimer(room);
        this.socketToSession.set(socket.id, { roomCode: code, playerId });
        if (!player.isSpectator) {
            room.activeGame?.onPlayerReconnect?.(playerId);
        }
        this.broadcastRoomState(room);
        return { ok: true, data: { roomCode: code } };
    }
    leaveRoom(socketId) {
        const session = this.socketToSession.get(socketId);
        if (!session)
            return;
        this.socketToSession.delete(socketId);
        const room = this.rooms.get(session.roomCode);
        if (!room)
            return;
        room.players.delete(session.playerId);
        room.verifiedPlayers.delete(session.playerId);
        room.codenamesAssignments.delete(session.playerId);
        if (room.players.size === 0) {
            this.destroyRoom(room);
            return;
        }
        if (room.hostId === session.playerId) {
            const nextHost = Array.from(room.players.values()).find((p) => p.connected && !p.isSpectator) ??
                Array.from(room.players.values()).find((p) => p.connected) ??
                Array.from(room.players.values())[0];
            room.hostId = nextHost.id;
        }
        this.broadcastRoomState(room);
    }
    handleDisconnect(socketId) {
        this.socketVerifiedName.delete(socketId);
        const session = this.socketToSession.get(socketId);
        if (!session)
            return;
        this.socketToSession.delete(socketId);
        const room = this.rooms.get(session.roomCode);
        if (!room)
            return;
        const player = room.players.get(session.playerId);
        if (!player || player.socketId !== socketId)
            return;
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
    toggleSpectator(socketId) {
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
        }
        else if (!room.codenamesAssignments.has(player.id)) {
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
    // ==========================================================================
    // WETTKAMPF-MODUS & PIN-AUTHENTIFIZIERUNG
    // ==========================================================================
    setMatchMode(socketId, mode) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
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
    authenticateRankingPlayer(socketId, rawName, rawPin) {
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
                const takenByOther = Array.from(room.players.values()).some((other) => other.id !== player.id &&
                    other.name.toLowerCase() === profile.name.toLowerCase());
                if (takenByOther) {
                    return {
                        ok: false,
                        error: `Der Profilname "${profile.name}" ist in diesem Raum bereits von jemand anderem belegt.`,
                    };
                }
                if (room.activeGame &&
                    player.name.toLowerCase() !== profile.name.toLowerCase()) {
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
        }
        else {
            this.socketVerifiedName.set(socketId, profile.name);
        }
        return authResult;
    }
    setPlayerOverlay(socketId, rawName, rawPin, overlay) {
        const result = this.rankingStore.setOverlay(rawName, rawPin, overlay);
        if (!result.ok || !result.data) {
            return result;
        }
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
    updateChameleonSettings(socketId, partial) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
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
    updateQuestionImposterSettings(socketId, partial) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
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
    updateWavelengthSettings(socketId, partial) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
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
    updateCodenamesSettings(socketId, partial) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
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
    updateQuizDuellSettings(socketId, partial) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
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
    updatePantomimeSettings(socketId, partial) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
        const { room } = ctx.data;
        if (partial.theme !== undefined) {
            if (!VALID_THEMES.includes(partial.theme)) {
                return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
            }
            room.pantomimeSettings.theme = partial.theme;
        }
        if (partial.roundSeconds !== undefined) {
            const secs = Number(partial.roundSeconds);
            if (!VALID_SECONDS_45_60_90.includes(secs)) {
                return { ok: false, error: 'Ungültige Rundendauer ausgewählt.' };
            }
            room.pantomimeSettings.roundSeconds = secs;
        }
        if (partial.skipsAllowed !== undefined) {
            const skips = Number(partial.skipsAllowed);
            if (!VALID_PANTOMIME_SKIPS.includes(skips)) {
                return { ok: false, error: 'Ungültige Skip-Anzahl ausgewählt.' };
            }
            room.pantomimeSettings.skipsAllowed = skips;
        }
        this.broadcastRoomState(room);
        return { ok: true };
    }
    updateHigherLowerSettings(socketId, partial) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
        const { room } = ctx.data;
        if (partial.theme !== undefined) {
            if (!VALID_THEMES.includes(partial.theme)) {
                return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
            }
            room.higherLowerSettings.theme = partial.theme;
        }
        if (partial.rounds !== undefined) {
            const rounds = Number(partial.rounds);
            if (!VALID_HIGHER_LOWER_ROUNDS.includes(rounds)) {
                return { ok: false, error: 'Ungültige Vergleichsanzahl ausgewählt.' };
            }
            room.higherLowerSettings.rounds = rounds;
        }
        this.broadcastRoomState(room);
        return { ok: true };
    }
    updateWorldleSettings(socketId, partial) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
        const { room } = ctx.data;
        if (partial.rounds !== undefined) {
            const rounds = Number(partial.rounds);
            if (!VALID_ROUNDS_3_5_8.includes(rounds)) {
                return { ok: false, error: 'Ungültige Rundenanzahl ausgewählt.' };
            }
            room.worldleSettings.rounds = rounds;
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
    updateStadtLandFlussSettings(socketId, partial) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
        const { room } = ctx.data;
        if (partial.theme !== undefined) {
            if (!VALID_THEMES.includes(partial.theme)) {
                return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
            }
            room.stadtLandFlussSettings.theme = partial.theme;
        }
        if (partial.rounds !== undefined) {
            const rounds = Number(partial.rounds);
            if (!VALID_ROUNDS_3_5_8.includes(rounds)) {
                return { ok: false, error: 'Ungültige Rundenanzahl ausgewählt.' };
            }
            room.stadtLandFlussSettings.rounds = rounds;
        }
        if (partial.roundSeconds !== undefined) {
            const secs = Number(partial.roundSeconds);
            if (!VALID_SECONDS_45_60_90.includes(secs)) {
                return { ok: false, error: 'Ungültige Rundendauer ausgewählt.' };
            }
            room.stadtLandFlussSettings.roundSeconds = secs;
        }
        this.broadcastRoomState(room);
        return { ok: true };
    }
    updateTabuSettings(socketId, partial) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
        const { room } = ctx.data;
        if (partial.theme !== undefined) {
            if (!VALID_THEMES.includes(partial.theme)) {
                return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
            }
            room.tabuSettings.theme = partial.theme;
        }
        if (partial.roundSeconds !== undefined) {
            const secs = Number(partial.roundSeconds);
            if (!VALID_SECONDS_45_60_90.includes(secs)) {
                return { ok: false, error: 'Ungültige Rundendauer ausgewählt.' };
            }
            room.tabuSettings.roundSeconds = secs;
        }
        this.broadcastRoomState(room);
        return { ok: true };
    }
    updateJustOneSettings(socketId, partial) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
        const { room } = ctx.data;
        if (partial.theme !== undefined) {
            if (!VALID_THEMES.includes(partial.theme)) {
                return { ok: false, error: 'Ungültiges Theme ausgewählt.' };
            }
            room.justOneSettings.theme = partial.theme;
        }
        if (partial.rounds !== undefined) {
            const rounds = Number(partial.rounds);
            if (!VALID_JUST_ONE_ROUNDS.includes(rounds)) {
                return { ok: false, error: 'Ungültige Kartenanzahl ausgewählt.' };
            }
            room.justOneSettings.rounds = rounds;
        }
        this.broadcastRoomState(room);
        return { ok: true };
    }
    updateWordleSettings(socketId, partial) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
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
            if (!VALID_WORDLE_ROUNDS.includes(rounds)) {
                return { ok: false, error: 'Ungültige Rundenanzahl ausgewählt.' };
            }
            room.wordleSettings.rounds = rounds;
        }
        this.broadcastRoomState(room);
        return { ok: true };
    }
    setCodenamesAssignment(socketId, payload) {
        const session = this.socketToSession.get(socketId);
        if (!session)
            return { ok: false, error: 'Nicht mit einem Raum verbunden.' };
        const room = this.rooms.get(session.roomCode);
        if (!room)
            return { ok: false, error: 'Raum existiert nicht mehr.' };
        if (room.activeGame) {
            return { ok: false, error: 'Teams können nur in der Lobby geändert werden.' };
        }
        const targetId = payload.targetPlayerId ?? session.playerId;
        if (targetId !== session.playerId && room.hostId !== session.playerId) {
            return { ok: false, error: 'Nur der Host darf andere Spieler verschieben.' };
        }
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
    randomizeCodenamesTeams(socketId) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
        const { room } = ctx.data;
        const shuffled = shuffle(this.getActivePlayers(room));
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
    resetScores(socketId) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
        const { room } = ctx.data;
        for (const player of room.players.values()) {
            player.score = 0;
        }
        this.broadcastRoomState(room);
        return { ok: true };
    }
    // ==========================================================================
    // SPIELSTART, REMATCH (MIT ROLLEN-/TEAM-TAUSCH) & RANKED-CHECK
    // ==========================================================================
    swapCodenamesTeamsAndRoles(room) {
        // 1. Teams tauschen (Rot <-> Blau)
        for (const [pid, assign] of room.codenamesAssignments.entries()) {
            room.codenamesAssignments.set(pid, {
                team: assign.team === 'red' ? 'blue' : 'red',
                role: assign.role,
            });
        }
        // 2. Geheimdienstchef in jedem Team an den nächsten Spieler weitergeben
        const players = this.getActivePlayers(room);
        for (const team of ['red', 'blue']) {
            const members = players.filter((p) => room.codenamesAssignments.get(p.id)?.team === team);
            if (members.length < 2)
                continue;
            const currentChefIdx = members.findIndex((p) => room.codenamesAssignments.get(p.id)?.role === 'spymaster');
            const nextChefIdx = currentChefIdx >= 0 ? (currentChefIdx + 1) % members.length : 0;
            members.forEach((member, idx) => {
                room.codenamesAssignments.set(member.id, {
                    team,
                    role: idx === nextChefIdx ? 'spymaster' : 'operative',
                });
            });
        }
    }
    rotatePlayerOrder(room) {
        const entries = Array.from(room.players.entries());
        if (entries.length < 2)
            return;
        const [first, ...rest] = entries;
        room.players = new Map([...rest, first]);
    }
    startGame(socketId, gameId) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
        return this.launchGame(ctx.data.room, gameId);
    }
    rematch(socketId, swapTeams = false) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
        const { room } = ctx.data;
        if (!room.activeGame || !room.activeGameId) {
            return { ok: false, error: 'Es läuft aktuell kein Spiel für ein Rematch.' };
        }
        const sampleState = room.activeGame.getClientState(this.getSampleActivePlayerId(room));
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
            }
            else {
                this.rotatePlayerOrder(room);
            }
        }
        return this.launchGame(room, gameId);
    }
    launchGame(room, gameId) {
        const meta = gameRegistry_1.AVAILABLE_GAMES.find((g) => g.id === gameId);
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
            const checkTeam = (team) => {
                const members = connectedPlayers.filter((p) => room.codenamesAssignments.get(p.id)?.team === team);
                const chefs = members.filter((p) => room.codenamesAssignments.get(p.id)?.role === 'spymaster');
                const ops = members.filter((p) => room.codenamesAssignments.get(p.id)?.role === 'operative');
                return chefs.length === 1 && ops.length >= 1;
            };
            if (!checkTeam('red') || !checkTeam('blue')) {
                return {
                    ok: false,
                    error: 'Für Codenames braucht jedes Team genau 1 Geheimdienstchef und mind. 1 Ermittler. Nutze ggf. „Zufällig mischen“.',
                };
            }
        }
        room.activeGame?.destroy();
        this.clearAllRoomTimers(room);
        room.activeMatchRecorded = false;
        room.lastRankedMatch = null;
        const gameContext = {
            roomCode: room.code,
            getPlayers: () => this.getActivePlayers(room),
            getHostId: () => room.hostId,
            addScore: (playerId, delta) => {
                const p = room.players.get(playerId);
                if (p && !p.isSpectator)
                    p.score += delta;
            },
            broadcastState: () => this.broadcastRoomState(room),
            endGame: () => this.stopActiveGame(room),
            scheduleTimer: (callback, delayMs) => this.scheduleRoomTimer(room, callback, delayMs),
            cancelTimer: (timer) => this.cancelRoomTimer(room, timer),
        };
        const assignmentsRecord = {};
        for (const [pid, assign] of room.codenamesAssignments.entries()) {
            const p = room.players.get(pid);
            if (p && !p.isSpectator) {
                assignmentsRecord[pid] = { ...assign };
            }
        }
        const instance = (0, gameRegistry_1.createGameInstance)(gameId, gameContext, {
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
    endGame(socketId) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
        this.stopActiveGame(ctx.data.room);
        return { ok: true };
    }
    handleGameAction(socketId, actionType, payload) {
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
        const currentState = room.activeGame.getClientState(this.getSampleActivePlayerId(room));
        if (currentState?.phase === 'RESULT' || currentState?.phase === 'FINISHED') {
            this.promoteWaitingSpectators(room);
        }
        return room.activeGame.handleAction(session.playerId, actionType, payload);
    }
    // ==========================================================================
    // AUTOMATISCHE RANKED-WERTUNG BEI REGULÄREM MATCH-ENDE (RESULT / FINISHED)
    // ==========================================================================
    maybeRecordFinishedRankedMatch(room) {
        if (!room.activeGame || !room.activeGameId)
            return;
        const samplePlayerId = this.getSampleActivePlayerId(room);
        const sampleState = room.activeGame.getClientState(samplePlayerId);
        const phase = sampleState?.phase;
        const isTerminalPhase = phase === 'RESULT' || phase === 'FINISHED';
        if (!isTerminalPhase) {
            room.activeMatchRecorded = false;
            room.lastRankedMatch = null;
            return;
        }
        if (room.matchMode !== 'ranked' || room.activeMatchRecorded) {
            return;
        }
        room.activeMatchRecorded = true;
        const matchInput = this.buildRecordMatchInput(room, room.activeGameId, sampleState);
        if (!matchInput)
            return;
        const recorded = this.rankingStore.recordMatch(matchInput);
        if (recorded.ok && recorded.data) {
            room.lastRankedMatch = recorded.data;
        }
        else if (recorded.error) {
            console.warn(`[RoomManager] Ranked-Match (${room.activeGameId}) nicht gewertet: ${recorded.error}`);
        }
    }
    buildRecordMatchInput(room, gameId, state) {
        const spectatorIds = new Set();
        const spectatorNames = new Set();
        for (const p of room.players.values()) {
            if (p.isSpectator) {
                spectatorIds.add(p.id);
                spectatorNames.add(p.name.toLowerCase());
            }
        }
        const isSpectatorEntry = (playerId, name) => {
            if (playerId && spectatorIds.has(playerId))
                return true;
            if (name && spectatorNames.has(name.toLowerCase()))
                return true;
            return false;
        };
        if (gameId === 'codenames') {
            const cn = state;
            if (!cn.winnerTeam)
                return null;
            const activeCnPlayers = cn.players.filter((p) => !isSpectatorEntry(p.playerId, p.name));
            const redNames = activeCnPlayers
                .filter((p) => p.team === 'red')
                .map((p) => p.name);
            const blueNames = activeCnPlayers
                .filter((p) => p.team === 'blue')
                .map((p) => p.name);
            const winningTeam = cn.winnerTeam === 'red' ? redNames : blueNames;
            const losingTeam = cn.winnerTeam === 'red' ? blueNames : redNames;
            if (winningTeam.length === 0 || losingTeam.length === 0)
                return null;
            if (winningTeam.length === losingTeam.length &&
                (winningTeam.length === 2 ||
                    winningTeam.length === 3 ||
                    winningTeam.length === 4)) {
                const mode = `${winningTeam.length}v${winningTeam.length}`;
                return {
                    gameId,
                    mode,
                    winningTeam,
                    losingTeam,
                    summary: `Codenames (${mode}): ${winningTeam.join(' & ')} gewinnt gegen ${losingTeam.join(' & ')}`,
                };
            }
            const participants = [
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
        const rawState = state;
        const rawList = (Array.isArray(rawState.leaderboard)
            ? rawState.leaderboard
            : Array.isArray(rawState.roundSummary)
                ? rawState.roundSummary
                : []).filter((row) => !isSpectatorEntry(row.playerId, row.name));
        if (rawList.length < 2)
            return null;
        const useRoundDelta = gameId === 'chameleon' || gameId === 'question-imposter';
        const extraStatsByName = this.extractGameExtraStats(gameId, state);
        const scored = rawList.map((row) => ({
            name: row.name,
            score: useRoundDelta ? (row.roundDelta ?? 0) : (row.matchScore ?? 0),
            row,
        }));
        scored.sort((a, b) => b.score - a.score);
        const participants = [];
        let currentRank = 1;
        scored.forEach((entry, idx) => {
            if (idx > 0 && entry.score < scored[idx - 1].score) {
                currentRank = idx + 1;
            }
            const statDelta = {
                ...(extraStatsByName.get(entry.name.toLowerCase()) ?? {}),
            };
            if (typeof entry.row.accuracyPercent === 'number') {
                statDelta.accuracyPercent = entry.row.accuracyPercent;
            }
            else if (typeof entry.row.correctCount === 'number' &&
                typeof rawState.totalRounds === 'number' &&
                rawState.totalRounds > 0) {
                statDelta.accuracyPercent = Math.round((entry.row.correctCount / rawState.totalRounds) * 100);
            }
            else if (typeof entry.row.solvedCount === 'number' &&
                typeof entry.row.totalRounds === 'number' &&
                entry.row.totalRounds > 0) {
                statDelta.accuracyPercent = Math.round((entry.row.solvedCount / entry.row.totalRounds) * 100);
            }
            participants.push({
                name: entry.name,
                rank: currentRank,
                score: entry.score,
                statDelta,
            });
        });
        const gameMeta = gameRegistry_1.AVAILABLE_GAMES.find((g) => g.id === gameId);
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
    extractGameExtraStats(gameId, state) {
        const map = new Map();
        const addStat = (name, patch) => {
            const key = name.toLowerCase();
            const prev = map.get(key) ?? {};
            map.set(key, {
                fastestSolveCount: (prev.fastestSolveCount ?? 0) + (patch.fastestSolveCount ?? 0),
                bluffTricks: (prev.bluffTricks ?? 0) + (patch.bluffTricks ?? 0),
                closeLosses: (prev.closeLosses ?? 0) + (patch.closeLosses ?? 0),
                accuracyPercent: patch.accuracyPercent ?? prev.accuracyPercent,
            });
        };
        if (gameId === 'bluff-pool') {
            const bp = state;
            for (const opt of bp.revealOptions) {
                if (!opt.isCorrect && opt.voterNames.length > 0) {
                    for (const author of opt.authorNames) {
                        addStat(author, { bluffTricks: opt.voterNames.length });
                    }
                }
            }
        }
        else if (gameId === 'chameleon') {
            const ch = state;
            if (ch.chameleonName &&
                (ch.outcome === 'CHAMELEON_ESCAPED' ||
                    ch.outcome === 'CHAMELEON_GUESSED_WORD')) {
                addStat(ch.chameleonName, { bluffTricks: 1 });
            }
        }
        else if (gameId === 'question-imposter') {
            const qi = state;
            if (qi.imposterName && qi.outcome === 'IMPOSTER_ESCAPED') {
                addStat(qi.imposterName, { bluffTricks: 1 });
            }
        }
        else if (gameId === 'wordle') {
            const wd = state;
            for (const rev of wd.playerReveals) {
                if (rev.gotSpeedBonus) {
                    addStat(rev.name, { fastestSolveCount: 1 });
                }
            }
        }
        else if (gameId === 'quiz-duell') {
            const qd = state;
            const fastestCorrect = qd.playerReveals
                .filter((r) => r.isCorrect && r.responseTimeMs !== null)
                .sort((a, b) => (a.responseTimeMs ?? Infinity) - (b.responseTimeMs ?? Infinity))[0];
            if (fastestCorrect) {
                addStat(fastestCorrect.name, { fastestSolveCount: 1 });
            }
        }
        else if (gameId === 'worldle') {
            const geo = state;
            const fastestSolved = geo.playerReveals
                .filter((r) => r.solved && r.solveTimeMs !== null)
                .sort((a, b) => (a.solveTimeMs ?? Infinity) - (b.solveTimeMs ?? Infinity))[0];
            if (fastestSolved) {
                addStat(fastestSolved.name, { fastestSolveCount: 1 });
            }
        }
        else if (gameId === 'higher-lower') {
            const hl = state;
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
    broadcastRoomState(room) {
        this.maybeRecordFinishedRankedMatch(room);
        const publicPlayers = Array.from(room.players.values()).map((p) => {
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
        const assignmentsRecord = {};
        for (const [pid, assign] of room.codenamesAssignments.entries()) {
            assignmentsRecord[pid] = { ...assign };
        }
        const sampleActiveId = this.getSampleActivePlayerId(room);
        for (const player of room.players.values()) {
            if (!player.connected || !player.socketId)
                continue;
            let personalizedGameState = null;
            if (room.activeGame && room.activeGameId) {
                let rawState;
                if (player.isSpectator) {
                    try {
                        const candidate = room.activeGame.getClientState(player.id);
                        rawState = (candidate ??
                            room.activeGame.getClientState(sampleActiveId));
                    }
                    catch {
                        rawState = room.activeGame.getClientState(sampleActiveId);
                    }
                }
                else {
                    rawState = room.activeGame.getClientState(player.id);
                }
                let patched = {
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
                personalizedGameState = patched;
            }
            const stateForSocket = {
                roomCode: room.code,
                status: room.status,
                hostId: room.hostId,
                myPlayerId: player.id,
                matchMode: room.matchMode,
                isPaused: room.isPaused,
                pausedRemainingMs: room.pausedRemainingMs,
                lastRankedMatch: room.lastRankedMatch,
                players: publicPlayers,
                availableGames: gameRegistry_1.AVAILABLE_GAMES,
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
    stopActiveGame(room) {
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
    getHostSession(socketId) {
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
    detachSocketFromCurrentRoom(socketId) {
        if (this.socketToSession.has(socketId)) {
            this.leaveRoom(socketId);
        }
    }
    scheduleCleanupTimer(room) {
        this.cancelCleanupTimer(room);
        room.cleanupTimer = setTimeout(() => {
            const stillEmpty = Array.from(room.players.values()).every((p) => !p.connected);
            if (stillEmpty) {
                this.destroyRoom(room);
            }
        }, EMPTY_ROOM_TTL_MS);
    }
    cancelCleanupTimer(room) {
        if (room.cleanupTimer) {
            clearTimeout(room.cleanupTimer);
            room.cleanupTimer = null;
        }
    }
    destroyRoom(room) {
        this.cancelCleanupTimer(room);
        room.activeGame?.destroy();
        this.clearAllRoomTimers(room);
        this.rooms.delete(room.code);
    }
}
exports.RoomManager = RoomManager;
