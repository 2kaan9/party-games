import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import cors, { CorsOptions } from 'cors';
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

const allowedOrigins = (process.env.CORS_ORIGIN ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsOrigin: CorsOptions['origin'] = (origin, callback) => {
  // Same-Origin-Anfragen, Health-Checks ohne Origin oder Default-Betrieb (Render + Lokal)
  if (!origin || allowedOrigins.length === 0) {
    callback(null, true);
    return;
  }

  if (
    allowedOrigins.includes('*') ||
    allowedOrigins.includes(origin) ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
  ) {
    callback(null, true);
    return;
  }

  callback(null, false);
};

const app = express();
app.set('trust proxy', 1);
app.use(
  cors({
    origin: corsOrigin,
    methods: ['GET', 'POST'],
    credentials: true,
  })
);
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', message: 'Party-Plattform Server l\u00e4uft.' });
});

// Gebauten Client (client/dist) fuer Single-URL-Deployment statisch ausliefern
const clientDistCandidates = [
  path.resolve(process.cwd(), 'client', 'dist'),
  path.resolve(process.cwd(), '..', 'client', 'dist'),
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(__dirname, '../../../client/dist'),
  path.resolve(__dirname, '../../../../client/dist'),
];

const clientDistPath = clientDistCandidates.find((dir) =>
  fs.existsSync(path.join(dir, 'index.html'))
);

if (clientDistPath) {
  const indexHtmlPath = path.join(clientDistPath, 'index.html');
  console.log(`[Static] Liefere Client-Build aus: ${clientDistPath}`);
  app.use(express.static(clientDistPath));

  // SPA-Fallback fuer alle Nicht-API/Socket-Routen (Express 4 & 5 kompatibel)
  app.use((req, res, next) => {
    if (
      req.method !== 'GET' ||
      req.path.startsWith('/socket.io') ||
      req.path.startsWith('/api') ||
      req.path === '/health'
    ) {
      return next();
    }
    res.sendFile(indexHtmlPath);
  });
} else {
  console.log(
    '[Static] Kein client/dist gefunden (normal im lokalen Dev-Modus mit Vite).'
  );
}

const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST'],
    credentials: true,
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
  console.log(`Party-Plattform Server aktiv auf Port ${PORT}`);
});
