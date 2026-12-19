import { useEffect, useState } from 'react';
import {
  ActionResult,
  ChameleonSettings,
  ClientRoomState,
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
import {
  clearSavedRoom,
  getOrCreatePlayerId,
  loadSavedSession,
  saveSession,
  socket,
} from './socket';
import { HomeScreen } from './components/HomeScreen';
import { TopBar } from './components/TopBar';
import { LobbyScreen } from './components/LobbyScreen';
import { GameRouter } from './games/GameRouter';

export default function App() {
  const [connected, setConnected] = useState(socket.connected);
  const [roomState, setRoomState] = useState<ClientRoomState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const savedSession = loadSavedSession();

  useEffect(() => {
    const attemptAutoReconnect = () => {
      const session = loadSavedSession();
      if (!session.roomCode) return;

      socket.emit(
        'room:reconnect',
        {
          roomCode: session.roomCode,
          playerId: session.playerId,
          playerName: session.playerName,
        },
        (res: ActionResult<{ roomCode: string }>) => {
          if (!res.ok) {
            clearSavedRoom();
            setRoomState(null);
          }
        }
      );
    };

    const handleConnect = () => {
      setConnected(true);
      attemptAutoReconnect();
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handleRoomState = (nextState: ClientRoomState) => {
      setError(null);
      setRoomState(nextState);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('room:state', handleRoomState);

    if (socket.connected) {
      attemptAutoReconnect();
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('room:state', handleRoomState);
    };
  }, []);

  const handleCreateRoom = (playerName: string) => {
    setError(null);
    const playerId = getOrCreatePlayerId();

    socket.emit(
      'room:create',
      { playerId, playerName },
      (res: ActionResult<{ roomCode: string }>) => {
        if (res.ok && res.data) {
          saveSession(res.data.roomCode, playerName);
        } else {
          setError(res.error ?? 'Raum konnte nicht erstellt werden.');
        }
      }
    );
  };

  const handleJoinRoom = (roomCode: string, playerName: string) => {
    setError(null);
    const playerId = getOrCreatePlayerId();

    socket.emit(
      'room:join',
      { roomCode, playerId, playerName },
      (res: ActionResult<{ roomCode: string }>) => {
        if (res.ok && res.data) {
          saveSession(res.data.roomCode, playerName);
        } else {
          setError(res.error ?? 'Beitritt fehlgeschlagen.');
        }
      }
    );
  };

  const handleLeaveRoom = () => {
    socket.emit('room:leave');
    clearSavedRoom();
    setRoomState(null);
    setError(null);
  };

  const emitSettingUpdate = (event: string, partial: unknown) => {
    setError(null);
    socket.emit(event, partial, (res: ActionResult) => {
      if (!res.ok) setError(res.error ?? 'Einstellungen fehlgeschlagen.');
    });
  };

  const handleSetCodenamesAssignment = (
    team: CodenamesTeam,
    role: CodenamesRole,
    targetPlayerId?: string
  ) => {
    setError(null);
    socket.emit(
      'room:setCodenamesAssignment',
      { team, role, targetPlayerId },
      (res: ActionResult) => {
        if (!res.ok) setError(res.error ?? 'Teamwechsel fehlgeschlagen.');
      }
    );
  };

  const handleRandomizeCodenamesTeams = () => {
    setError(null);
    socket.emit('room:randomizeCodenamesTeams', (res: ActionResult) => {
      if (!res.ok) setError(res.error ?? 'Mischen fehlgeschlagen.');
    });
  };

  const handleStartGame = (gameId: GameId) => {
    setError(null);
    socket.emit('room:startGame', { gameId }, (res: ActionResult) => {
      if (!res.ok) setError(res.error ?? 'Spiel konnte nicht gestartet werden.');
    });
  };

  const handleEndGame = () => {
    socket.emit('room:endGame', (res: ActionResult) => {
      if (!res.ok) setError(res.error ?? 'Aktion fehlgeschlagen.');
    });
  };

  const handleResetScores = () => {
    socket.emit('room:resetScores', (res: ActionResult) => {
      if (!res.ok) setError(res.error ?? 'Punkte konnten nicht zurückgesetzt werden.');
    });
  };

  const handleGameAction = (
    type: string,
    data?: unknown,
    callback?: (res: ActionResult) => void
  ) => {
    socket.emit('game:action', { type, data }, (res: ActionResult) => {
      callback?.(res);
    });
  };

  if (!roomState) {
    return (
      <HomeScreen
        initialName={savedSession.playerName}
        connected={connected}
        error={error}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <TopBar
        roomState={roomState}
        connected={connected}
        onLeave={handleLeaveRoom}
        onEndGame={handleEndGame}
      />

      {roomState.activeGameId && roomState.gameState ? (
        <GameRouter
          roomState={roomState}
          onGameAction={handleGameAction}
          onEndGame={handleEndGame}
        />
      ) : (
        <LobbyScreen
          roomState={roomState}
          error={error}
          onStartGame={handleStartGame}
          onResetScores={handleResetScores}
          onUpdateChameleonSettings={(p: Partial<ChameleonSettings>) =>
            emitSettingUpdate('room:updateChameleonSettings', p)
          }
          onUpdateQuestionImposterSettings={(
            p: Partial<QuestionImposterSettings>
          ) => emitSettingUpdate('room:updateQuestionImposterSettings', p)}
          onUpdateWavelengthSettings={(p: Partial<WavelengthSettings>) =>
            emitSettingUpdate('room:updateWavelengthSettings', p)
          }
          onUpdateCodenamesSettings={(p: Partial<CodenamesSettings>) =>
            emitSettingUpdate('room:updateCodenamesSettings', p)
          }
          onUpdateQuizDuellSettings={(p: Partial<QuizDuellSettings>) =>
            emitSettingUpdate('room:updateQuizDuellSettings', p)
          }
          onUpdatePantomimeSettings={(p: Partial<PantomimeSettings>) =>
            emitSettingUpdate('room:updatePantomimeSettings', p)
          }
          onUpdateHigherLowerSettings={(p: Partial<HigherLowerSettings>) =>
            emitSettingUpdate('room:updateHigherLowerSettings', p)
          }
          onUpdateWorldleSettings={(p: Partial<WorldleSettings>) =>
            emitSettingUpdate('room:updateWorldleSettings', p)
          }
          onUpdateStadtLandFlussSettings={(
            p: Partial<StadtLandFlussSettings>
          ) => emitSettingUpdate('room:updateStadtLandFlussSettings', p)}
          onUpdateTabuSettings={(p: Partial<TabuSettings>) =>
            emitSettingUpdate('room:updateTabuSettings', p)
          }
          onUpdateJustOneSettings={(p: Partial<JustOneSettings>) =>
            emitSettingUpdate('room:updateJustOneSettings', p)
          }
          onUpdateWordleSettings={(p: Partial<WordleSettings>) =>
            emitSettingUpdate('room:updateWordleSettings', p)
          }
          onSetCodenamesAssignment={handleSetCodenamesAssignment}
          onRandomizeCodenamesTeams={handleRandomizeCodenamesTeams}
        />
      )}
    </div>
  );
}
