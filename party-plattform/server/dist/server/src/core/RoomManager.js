"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RoomManager = void 0;
const gameRegistry_1 = require("./gameRegistry");
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS_PER_ROOM = 8;
const EMPTY_ROOM_TTL_MS = 10 * 60 * 1000;
const VALID_THEMES = [
    'normal',
    'anime',
    'gemischt',
];
const VALID_WAVELENGTH_ROUNDS = [4, 6, 8, 10];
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
        const connectedCount = Array.from(room.players.values()).filter((p) => p.connected).length;
        if (connectedCount < meta.minPlayers) {
            return {
                ok: false,
                error: `Für "${meta.name}" werden mindestens ${meta.minPlayers} verbundene Spieler benötigt.`,
            };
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
        const instance = (0, gameRegistry_1.createGameInstance)(gameId, gameContext, {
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
