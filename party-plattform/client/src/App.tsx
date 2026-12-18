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
  PantomimeSettings,
  QuestionImposterSettings,
  QuizDuellSettings,
  WavelengthSettings,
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

  const handleUpdateChameleonSettings = (partial: Partial<ChameleonSettings>) => {
    setError(null);
    socket.emit('room:updateChameleonSettings', partial, (res: ActionResult) => {
      if (!res.ok) setError(res.error ?? 'Einstellungen fehlgeschlagen.');
    });
  };

  const handleUpdateQuestionImposterSettings = (
    partial: Partial<QuestionImposterSettings>
  ) => {
    setError(null);
    socket.emit(
      'room:updateQuestionImposterSettings',
      partial,
      (res: ActionResult) => {
        if (!res.ok) setError(res.error ?? 'Einstellungen fehlgeschlagen.');
      }
    );
  };

  const handleUpdateWavelengthSettings = (partial: Partial<WavelengthSettings>) => {
    setError(null);
    socket.emit('room:updateWavelengthSettings', partial, (res: ActionResult) => {
      if (!res.ok) setError(res.error ?? 'Einstellungen fehlgeschlagen.');
    });
  };

  const handleUpdateCodenamesSettings = (partial: Partial<CodenamesSettings>) => {
    setError(null);
    socket.emit('room:updateCodenamesSettings', partial, (res: ActionResult) => {
      if (!res.ok) setError(res.error ?? 'Einstellungen fehlgeschlagen.');
    });
  };

  const handleUpdateQuizDuellSettings = (partial: Partial<QuizDuellSettings>) => {
    setError(null);
    socket.emit('room:updateQuizDuellSettings', partial, (res: ActionResult) => {
      if (!res.ok) setError(res.error ?? 'Einstellungen fehlgeschlagen.');
    });
  };

  const handleUpdatePantomimeSettings = (partial: Partial<PantomimeSettings>) => {
    setError(null);
    socket.emit('room:updatePantomimeSettings', partial, (res: ActionResult) => {
      if (!res.ok) setError(res.error ?? 'Einstellungen fehlgeschlagen.');
    });
  };

  const handleUpdateHigherLowerSettings = (
    partial: Partial<HigherLowerSettings>
  ) => {
    setError(null);
    socket.emit('room:updateHigherLowerSettings', partial, (res: ActionResult) => {
      if (!res.ok) setError(res.error ?? 'Einstellungen fehlgeschlagen.');
    });
  };

  const handleUpdateWorldleSettings = (partial: Partial<WorldleSettings>) => {
    setError(null);
    socket.emit('room:updateWorldleSettings', partial, (res: ActionResult) => {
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
          onUpdateChameleonSettings={handleUpdateChameleonSettings}
          onUpdateQuestionImposterSettings={handleUpdateQuestionImposterSettings}
          onUpdateWavelengthSettings={handleUpdateWavelengthSettings}
          onUpdateCodenamesSettings={handleUpdateCodenamesSettings}
          onUpdateQuizDuellSettings={handleUpdateQuizDuellSettings}
          onUpdatePantomimeSettings={handleUpdatePantomimeSettings}
          onUpdateHigherLowerSettings={handleUpdateHigherLowerSettings}
          onUpdateWorldleSettings={handleUpdateWorldleSettings}
          onSetCodenamesAssignment={handleSetCodenamesAssignment}
          onRandomizeCodenamesTeams={handleRandomizeCodenamesTeams}
        />
      )}
    </div>
  );
}
