"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = __importDefault(require("http"));
const cors_1 = __importDefault(require("cors"));
const socket_io_1 = require("socket.io");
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
const roomManager = new RoomManager_1.RoomManager(io);
io.on('connection', (socket) => {
    console.log(`[Socket] Verbunden: ${socket.id}`);
    socket.on('room:create', (payload, callback) => {
        const result = roomManager.createRoom(socket, payload.playerId, payload.playerName);
        callback?.(result);
    });
    socket.on('room:join', (payload, callback) => {
        const result = roomManager.joinRoom(socket, payload.roomCode, payload.playerId, payload.playerName);
        callback?.(result);
    });
    socket.on('room:reconnect', (payload, callback) => {
        const result = roomManager.reconnectPlayer(socket, payload.roomCode, payload.playerId, payload.playerName);
        callback?.(result);
    });
    socket.on('room:leave', () => {
        roomManager.leaveRoom(socket.id);
    });
    socket.on('room:resetScores', (callback) => {
        const result = roomManager.resetScores(socket.id);
        callback?.(result);
    });
    socket.on('room:updateChameleonSettings', (payload, callback) => {
        const result = roomManager.updateChameleonSettings(socket.id, payload);
        callback?.(result);
    });
    socket.on('room:updateQuestionImposterSettings', (payload, callback) => {
        const result = roomManager.updateQuestionImposterSettings(socket.id, payload);
        callback?.(result);
    });
    socket.on('room:updateWavelengthSettings', (payload, callback) => {
        const result = roomManager.updateWavelengthSettings(socket.id, payload);
        callback?.(result);
    });
    socket.on('room:startGame', (payload, callback) => {
        const result = roomManager.startGame(socket.id, payload.gameId);
        callback?.(result);
    });
    socket.on('room:endGame', (callback) => {
        const result = roomManager.endGame(socket.id);
        callback?.(result);
    });
    socket.on('game:action', (payload, callback) => {
        const result = roomManager.handleGameAction(socket.id, payload.type, payload.data);
        callback?.(result);
    });
    socket.on('disconnect', () => {
        console.log(`[Socket] Getrennt: ${socket.id}`);
        roomManager.handleDisconnect(socket.id);
    });
});
httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Party-Plattform Server aktiv auf http://localhost:${PORT}`);
});
