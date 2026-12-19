import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server } from 'socket.io';
import {
  ActionResult,
  ChameleonSettings,
  CodenamesRole,
  CodenamesSettings,
  CodenamesTeam,
  GameId,
  HigherLowerSettings,
  JustOneSettings,
  PantomimeSettings,
  QuestionImposterSettings,
  QuizDuellSettings,
  StadtLandFlussSettings,
  TabuSettings,
  WavelengthSettings,
  WordleSettings,
  WorldleSettings,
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
