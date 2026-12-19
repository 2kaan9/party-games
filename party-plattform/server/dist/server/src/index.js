"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = __importDefault(require("http"));
const cors_1 = __importDefault(require("cors"));
const socket_io_1 = require("socket.io");
const gameRegistry_1 = require("./core/gameRegistry");
const RankingStore_1 = require("./core/RankingStore");
const RoomManager_1 = require("./core/RoomManager");
const PORT = Number(process.env.PORT) || 3001;
const app = (0, express_1.default)();
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.get('/health', (_req, res) => {
    res.json({ status: 'ok', message: 'Party-Plattform Server läuft.' });
});
const httpServer = http_1.default.createServer(app);
const io = new socket_io_1.Server(httpServer, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST'],
    },
});
const rankingStore = new RankingStore_1.RankingStore();
const roomManager = new RoomManager_1.RoomManager(io, rankingStore);
io.on('connection', (socket) => {
    console.log(`[Socket] Verbunden: ${socket.id}`);
    socket.on('room:create', (payload, callback) => {
        callback?.(roomManager.createRoom(socket, payload.playerId, payload.playerName));
    });
    socket.on('room:join', (payload, callback) => {
        callback?.(roomManager.joinRoom(socket, payload.roomCode, payload.playerId, payload.playerName));
    });
    socket.on('room:reconnect', (payload, callback) => {
        callback?.(roomManager.reconnectPlayer(socket, payload.roomCode, payload.playerId, payload.playerName));
    });
    socket.on('room:leave', () => {
        roomManager.leaveRoom(socket.id);
    });
    socket.on('room:resetScores', (callback) => {
        callback?.(roomManager.resetScores(socket.id));
    });
    // ==========================================================
    // ZUSCHAUER- / NACHJOIN-MODUS & KOMFORT-UPGRADE B1
    // ==========================================================
    socket.on('room:toggleSpectator', (payloadOrCallback, maybeCallback) => {
        const callback = typeof payloadOrCallback === 'function' ? payloadOrCallback : maybeCallback;
        callback?.(roomManager.toggleSpectator(socket.id));
    });
    socket.on('room:togglePause', (callback) => {
        callback?.(roomManager.togglePause(socket.id));
    });
    socket.on('room:rematch', (payloadOrCallback, maybeCallback) => {
        const callback = typeof payloadOrCallback === 'function' ? payloadOrCallback : maybeCallback;
        const swapTeams = typeof payloadOrCallback === 'object' && payloadOrCallback !== null
            ? Boolean(payloadOrCallback.swapTeams)
            : false;
        callback?.(roomManager.rematch(socket.id, swapTeams));
    });
    // ==========================================================
    // WETTKAMPF- & RANKING-EVENTS
    // ==========================================================
    socket.on('room:setMatchMode', (payload, callback) => {
        const nextMode = payload?.mode ?? payload?.matchMode;
        if (!nextMode) {
            callback?.({ ok: false, error: 'Kein Spielmodus angegeben.' });
            return;
        }
        callback?.(roomManager.setMatchMode(socket.id, nextMode));
    });
    socket.on('ranking:auth', (payload, callback) => {
        const name = typeof payload?.name === 'string' ? payload.name : '';
        const pin = typeof payload?.pin === 'string' ? payload.pin : '';
        callback?.(roomManager.authenticateRankingPlayer(socket.id, name, pin));
    });
    socket.on('ranking:setOverlay', (payload, callback) => {
        const name = typeof payload?.name === 'string' ? payload.name : '';
        const pin = typeof payload?.pin === 'string' ? payload.pin : '';
        callback?.(roomManager.setPlayerOverlay(socket.id, name, pin, payload?.overlay));
    });
    socket.on('ranking:get', (payloadOrCallback, maybeCallback) => {
        const callback = typeof payloadOrCallback === 'function' ? payloadOrCallback : maybeCallback;
        const rawGameId = typeof payloadOrCallback === 'object' && payloadOrCallback !== null
            ? payloadOrCallback.gameId
            : undefined;
        const validGameId = rawGameId && gameRegistry_1.AVAILABLE_GAMES.some((g) => g.id === rawGameId)
            ? rawGameId
            : undefined;
        const data = rankingStore.getPublicRankings(validGameId);
        callback?.({ ok: true, data });
    });
    // ==========================================================
    // SPIEL-EINSTELLUNGEN & STEUERUNG
    // ==========================================================
    socket.on('room:updateChameleonSettings', (payload, callback) => {
        callback?.(roomManager.updateChameleonSettings(socket.id, payload));
    });
    socket.on('room:updateQuestionImposterSettings', (payload, callback) => {
        callback?.(roomManager.updateQuestionImposterSettings(socket.id, payload));
    });
    socket.on('room:updateWavelengthSettings', (payload, callback) => {
        callback?.(roomManager.updateWavelengthSettings(socket.id, payload));
    });
    socket.on('room:updateCodenamesSettings', (payload, callback) => {
        callback?.(roomManager.updateCodenamesSettings(socket.id, payload));
    });
    socket.on('room:updateQuizDuellSettings', (payload, callback) => {
        callback?.(roomManager.updateQuizDuellSettings(socket.id, payload));
    });
    socket.on('room:updatePantomimeSettings', (payload, callback) => {
        callback?.(roomManager.updatePantomimeSettings(socket.id, payload));
    });
    socket.on('room:updateHigherLowerSettings', (payload, callback) => {
        callback?.(roomManager.updateHigherLowerSettings(socket.id, payload));
    });
    socket.on('room:updateWorldleSettings', (payload, callback) => {
        callback?.(roomManager.updateWorldleSettings(socket.id, payload));
    });
    socket.on('room:updateStadtLandFlussSettings', (payload, callback) => {
        callback?.(roomManager.updateStadtLandFlussSettings(socket.id, payload));
    });
    socket.on('room:updateTabuSettings', (payload, callback) => {
        callback?.(roomManager.updateTabuSettings(socket.id, payload));
    });
    socket.on('room:updateJustOneSettings', (payload, callback) => {
        callback?.(roomManager.updateJustOneSettings(socket.id, payload));
    });
    socket.on('room:updateWordleSettings', (payload, callback) => {
        callback?.(roomManager.updateWordleSettings(socket.id, payload));
    });
    socket.on('room:setCodenamesAssignment', (payload, callback) => {
        callback?.(roomManager.setCodenamesAssignment(socket.id, payload));
    });
    socket.on('room:randomizeCodenamesTeams', (callback) => {
        callback?.(roomManager.randomizeCodenamesTeams(socket.id));
    });
    socket.on('room:startGame', (payload, callback) => {
        callback?.(roomManager.startGame(socket.id, payload.gameId));
    });
    socket.on('room:endGame', (callback) => {
        callback?.(roomManager.endGame(socket.id));
    });
    socket.on('game:action', (payload, callback) => {
        callback?.(roomManager.handleGameAction(socket.id, payload.type, payload.data));
    });
    socket.on('disconnect', () => {
        console.log(`[Socket] Getrennt: ${socket.id}`);
        roomManager.handleDisconnect(socket.id);
    });
});
httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Party-Plattform Server aktiv auf http://localhost:${PORT}`);
});
