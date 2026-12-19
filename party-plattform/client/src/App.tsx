import { useEffect, useState } from 'react';
import {
  ActionResult,
  AvatarOverlay,
  ChameleonSettings,
  ClientRoomState,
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
import { RankingsModal } from './components/RankingsModal';
import { GameRouter } from './games/GameRouter';

export default function App() {
  const [connected, setConnected] = useState(socket.connected);
  const [roomState, setRoomState] = useState<ClientRoomState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rankingsOpen, setRankingsOpen] = useState(false);
  // Nur im RAM der aktuellen Browser-Sitzung gehalten (für bequemen Overlay-Wechsel)
  const [verifiedPin, setVerifiedPin] = useState<string | null>(null);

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
    setVerifiedPin(null);
    setRankingsOpen(false);
    setError(null);
  };

  const handleSetMatchMode = (mode: MatchMode) => {
    setError(null);
    socket.emit('room:setMatchMode', { mode }, (res: ActionResult) => {
      if (!res.ok) {
        setError(res.error ?? 'Spielmodus konnte nicht geändert werden.');
      }
    });
  };

  const handleRankingAuth = (
    name: string,
    pin: string,
    callback: (
      res: ActionResult<{ profile: PlayerRankingProfile; created: boolean }>
    ) => void
  ) => {
    socket.emit(
      'ranking:auth',
      { name, pin },
      (res: ActionResult<{ profile: PlayerRankingProfile; created: boolean }>) => {
        if (res.ok) {
          setVerifiedPin(pin);
        }
        callback(res);
      }
    );
  };

  const handleSetOverlay = (
    name: string,
    pin: string,
    overlay: AvatarOverlay,
    callback: (res: ActionResult<PlayerRankingProfile>) => void
  ) => {
    socket.emit(
      'ranking:setOverlay',
      { name, pin, overlay },
      (res: ActionResult<PlayerRankingProfile>) => {
        if (res.ok) {
          setVerifiedPin(pin);
        }
        callback(res);
      }
    );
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

  const myPlayer = roomState.players.find((p) => p.id === roomState.myPlayerId);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <TopBar
        roomState={roomState}
        connected={connected}
        onLeave={handleLeaveRoom}
        onEndGame={handleEndGame}
        onOpenRankings={() => setRankingsOpen(true)}
      />

      {/* Kompakte Elo-Wertung nach Abschluss eines Ranked-Matches */}
      {roomState.activeGameId && roomState.lastRankedMatch && (
        <div className="mx-auto max-w-4xl px-4 pt-4">
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                🏆 Wettkampf-Wertung gespeichert
              </span>
              <button
                type="button"
                onClick={() => setRankingsOpen(true)}
                className="text-xs font-bold text-amber-200 underline underline-offset-2 hover:text-white"
              >
                Rangliste ansehen
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Object.entries(roomState.lastRankedMatch.eloDelta).map(
                ([label, delta]) => (
                  <span
                    key={label}
                    className={`rounded-lg border px-2 py-0.5 font-mono text-xs font-bold ${
                      delta > 0
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : delta < 0
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    {label}: {delta > 0 ? `+${delta}` : delta} Elo
                  </span>
                )
              )}
            </div>
          </div>
        </div>
      )}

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
          onSetMatchMode={handleSetMatchMode}
          onRankingAuth={handleRankingAuth}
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

      <RankingsModal
        open={rankingsOpen}
        onClose={() => setRankingsOpen(false)}
        availableGames={roomState.availableGames}
        myPlayerName={myPlayer?.name ?? savedSession.playerName}
        myRankedVerified={myPlayer?.rankedVerified ?? false}
        myCurrentOverlay={myPlayer?.overlay ?? 'none'}
        verifiedPin={verifiedPin}
        onSetOverlay={handleSetOverlay}
      />
    </div>
  );
}
