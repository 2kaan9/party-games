"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RoomManager = void 0;
const gameRegistry_1 = require("./gameRegistry");
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS_PER_ROOM = 10;
const EMPTY_ROOM_TTL_MS = 10 * 60 * 1000;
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
    rooms = new Map();
    socketToSession = new Map();
    constructor(io) {
        this.io = io;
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
    createRoom(socket, playerId, rawName) {
        const name = this.sanitizeName(rawName);
        if (name.length < 2) {
            return { ok: false, error: 'Bitte gib einen Namen mit mindestens 2 Zeichen ein.' };
        }
        this.detachSocketFromCurrentRoom(socket.id);
        const code = this.generateRoomCode();
        const player = {
            id: playerId,
            name,
            socketId: socket.id,
            score: 0,
            connected: true,
        };
        const room = {
            code,
            hostId: playerId,
            players: new Map([[playerId, player]]),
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
        if (room.activeGame) {
            return {
                ok: false,
                error: 'Es läuft gerade ein Spiel. Bitte warte bis zur nächsten Lobby-Pause.',
            };
        }
        const nameTaken = Array.from(room.players.values()).some((p) => p.name.toLowerCase() === name.toLowerCase());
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
        this.autoAssignPlayerToCodenames(room, playerId);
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
        if (rawName) {
            const cleaned = this.sanitizeName(rawName);
            if (cleaned.length >= 2)
                player.name = cleaned;
        }
        this.cancelCleanupTimer(room);
        this.socketToSession.set(socket.id, { roomCode: code, playerId });
        room.activeGame?.onPlayerReconnect?.(playerId);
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
        room.codenamesAssignments.delete(session.playerId);
        if (room.players.size === 0) {
            this.destroyRoom(room);
            return;
        }
        if (room.hostId === session.playerId) {
            const nextHost = Array.from(room.players.values()).find((p) => p.connected) ??
                Array.from(room.players.values())[0];
            room.hostId = nextHost.id;
        }
        this.broadcastRoomState(room);
    }
    handleDisconnect(socketId) {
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
        room.activeGame?.onPlayerDisconnect?.(player.id);
        this.broadcastRoomState(room);
        const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
        if (!anyConnected) {
            this.scheduleCleanupTimer(room);
        }
    }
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
    randomizeCodenamesTeams(socketId) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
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
    startGame(socketId, gameId) {
        const ctx = this.getHostSession(socketId);
        if (!ctx.ok || !ctx.data)
            return { ok: false, error: ctx.error };
        const { room } = ctx.data;
        const meta = gameRegistry_1.AVAILABLE_GAMES.find((g) => g.id === gameId);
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
        const gameContext = {
            roomCode: room.code,
            getPlayers: () => Array.from(room.players.values()),
            getHostId: () => room.hostId,
            addScore: (playerId, delta) => {
                const p = room.players.get(playerId);
                if (p)
                    p.score += delta;
            },
            broadcastState: () => this.broadcastRoomState(room),
            endGame: () => this.stopActiveGame(room),
        };
        const assignmentsRecord = {};
        for (const [pid, assign] of room.codenamesAssignments.entries()) {
            assignmentsRecord[pid] = { ...assign };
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
        return room.activeGame.handleAction(session.playerId, actionType, payload);
    }
    broadcastRoomState(room) {
        const publicPlayers = Array.from(room.players.values()).map((p) => ({
            id: p.id,
            name: p.name,
            score: p.score,
            connected: p.connected,
            isHost: p.id === room.hostId,
        }));
        const assignmentsRecord = {};
        for (const [pid, assign] of room.codenamesAssignments.entries()) {
            assignmentsRecord[pid] = { ...assign };
        }
        for (const player of room.players.values()) {
            if (!player.connected || !player.socketId)
                continue;
            const personalizedGameState = room.activeGame
                ? room.activeGame.getClientState(player.id)
                : null;
            const stateForSocket = {
                roomCode: room.code,
                hostId: room.hostId,
                myPlayerId: player.id,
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
        room.activeGame = null;
        room.activeGameId = null;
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
        this.rooms.delete(room.code);
    }
}
exports.RoomManager = RoomManager;
