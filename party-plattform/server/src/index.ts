import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server } from 'socket.io';
import {
  ActionResult,
  ChameleonSettings,
  GameId,
  QuestionImposterSettings,
  WavelengthSettings,
} from '../../shared/types';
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

const roomManager = new RoomManager(io);

io.on('connection', (socket) => {
  console.log(`[Socket] Verbunden: ${socket.id}`);

  socket.on(
    'room:create',
    (
      payload: { playerId: string; playerName: string },
      callback?: (res: ActionResult<{ roomCode: string }>) => void
    ) => {
      const result = roomManager.createRoom(socket, payload.playerId, payload.playerName);
      callback?.(result);
    }
  );

  socket.on(
    'room:join',
    (
      payload: { roomCode: string; playerId: string; playerName: string },
      callback?: (res: ActionResult<{ roomCode: string }>) => void
    ) => {
      const result = roomManager.joinRoom(
        socket,
        payload.roomCode,
        payload.playerId,
        payload.playerName
      );
      callback?.(result);
    }
  );

  socket.on(
    'room:reconnect',
    (
      payload: { roomCode: string; playerId: string; playerName?: string },
      callback?: (res: ActionResult<{ roomCode: string }>) => void
    ) => {
      const result = roomManager.reconnectPlayer(
        socket,
        payload.roomCode,
        payload.playerId,
        payload.playerName
      );
      callback?.(result);
    }
  );

  socket.on('room:leave', () => {
    roomManager.leaveRoom(socket.id);
  });

  socket.on('room:resetScores', (callback?: (res: ActionResult) => void) => {
    const result = roomManager.resetScores(socket.id);
    callback?.(result);
  });

  socket.on(
    'room:updateChameleonSettings',
    (
      payload: Partial<ChameleonSettings>,
      callback?: (res: ActionResult) => void
    ) => {
      const result = roomManager.updateChameleonSettings(socket.id, payload);
      callback?.(result);
    }
  );

  socket.on(
    'room:updateQuestionImposterSettings',
    (
      payload: Partial<QuestionImposterSettings>,
      callback?: (res: ActionResult) => void
    ) => {
      const result = roomManager.updateQuestionImposterSettings(socket.id, payload);
      callback?.(result);
    }
  );

  socket.on(
    'room:updateWavelengthSettings',
    (
      payload: Partial<WavelengthSettings>,
      callback?: (res: ActionResult) => void
    ) => {
      const result = roomManager.updateWavelengthSettings(socket.id, payload);
      callback?.(result);
    }
  );

  socket.on(
    'room:startGame',
    (payload: { gameId: GameId }, callback?: (res: ActionResult) => void) => {
      const result = roomManager.startGame(socket.id, payload.gameId);
      callback?.(result);
    }
  );

  socket.on('room:endGame', (callback?: (res: ActionResult) => void) => {
    const result = roomManager.endGame(socket.id);
    callback?.(result);
  });

  socket.on(
    'game:action',
    (
      payload: { type: string; data?: unknown },
      callback?: (res: ActionResult) => void
    ) => {
      const result = roomManager.handleGameAction(socket.id, payload.type, payload.data);
      callback?.(result);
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
