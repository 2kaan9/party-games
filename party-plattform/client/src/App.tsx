import { useEffect, useState } from 'react';
import { RotateCw, Shuffle } from 'lucide-react';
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

function readInviteRoomCode(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('room') ?? '';
    return raw
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4);
  } catch {
    return '';
  }
}

function clearInviteQueryParam(): void {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      const nextUrl =
        url.pathname + (url.searchParams.toString() ? `?${url.searchParams.toString()}` : '') + url.hash;
      window.history.replaceState({}, '', nextUrl);
    }
  } catch {
    // Ignorieren
  }
}

export default function App() {
  const [connected, setConnected] = useState(socket.connected);
  const [roomState, setRoomState] = useState<ClientRoomState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rankingsOpen, setRankingsOpen] = useState(false);
  const [verifiedPin, setVerifiedPin] = useState<string | null>(null);
  const [invitedRoomCode, setInvitedRoomCode] = useState<string>(() =>
    readInviteRoomCode()
  );

  const savedSession = loadSavedSession();

  useEffect(() => {
    const attemptAutoReconnect = () => {
      const session = loadSavedSession();
      if (!session.roomCode) return;

      // Falls der Nutzer gezielt einen fremden Einladungslink öffnet, nicht in alten Raum reconnecten
      const inviteCode = readInviteRoomCode();
      if (inviteCode.length === 4 && inviteCode !== session.roomCode) {
        clearSavedRoom();
        return;
      }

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
          setInvitedRoomCode('');
          clearInviteQueryParam();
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
          setInvitedRoomCode('');
          clearInviteQueryParam();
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

  const handleTogglePause = () => {
    setError(null);
    socket.emit(
      'room:togglePause',
      (res: ActionResult<{ isPaused: boolean }>) => {
        if (!res.ok) {
          setError(res.error ?? 'Pause konnte nicht umgeschaltet werden.');
        }
      }
    );
  };

  const handleRematch = (swapTeams: boolean) => {
    setError(null);
    socket.emit('room:rematch', { swapTeams }, (res: ActionResult) => {
      if (!res.ok) {
        setError(res.error ?? 'Rematch konnte nicht gestartet werden.');
      }
    });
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
        initialRoomCode={invitedRoomCode}
        connected={connected}
        error={error}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
      />
    );
  }

  const myPlayer = roomState.players.find((p) => p.id === roomState.myPlayerId);
  const isHost = roomState.hostId === roomState.myPlayerId;
  const isPaused = Boolean(roomState.isPaused);
  const activePhase = (roomState.gameState as { phase?: string } | null)?.phase;
  const isTerminalPhase =
    Boolean(roomState.activeGameId) &&
    (activePhase === 'RESULT' || activePhase === 'FINISHED');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <TopBar
        roomState={roomState}
        connected={connected}
        onLeave={handleLeaveRoom}
        onEndGame={handleEndGame}
        onOpenRankings={() => setRankingsOpen(true)}
        onTogglePause={handleTogglePause}
      />

      {error && roomState.activeGameId && (
        <div className="mx-auto max-w-4xl px-4 pt-4">
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
            {error}
          </div>
        </div>
      )}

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

      {/* Gemeinsame Rematch-Leiste für den Host in der RESULT/FINISHED-Ansicht */}
      {isHost && isTerminalPhase && (
        <div className="mx-auto max-w-4xl px-4 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-500/35 bg-slate-900/95 px-4 py-3 shadow-lg">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">
                Sofort-Rematch (gleiche Einstellungen)
              </p>
              <p className="text-xs text-slate-400">
                Starte direkt neu oder tausche Teams, Rollen &amp; Startreihenfolge
                fair durch.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleRematch(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:bg-slate-700"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>Rematch</span>
              </button>
              <button
                type="button"
                onClick={() => handleRematch(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-indigo-500"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Rematch (Tausch)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {roomState.activeGameId && roomState.gameState ? (
        <div className="relative">
          <div
            className={
              isPaused
                ? 'pointer-events-none select-none opacity-45 blur-[1px] transition'
                : 'transition'
            }
          >
            <GameRouter
              roomState={roomState}
              onGameAction={handleGameAction}
              onEndGame={handleEndGame}
            />
          </div>

          {isPaused && (
            <div className="pointer-events-none fixed inset-x-0 top-1/2 z-30 flex -translate-y-1/2 justify-center px-4">
              <div className="pointer-events-auto rounded-2xl border border-amber-400/60 bg-slate-950/95 px-6 py-4 text-center shadow-2xl backdrop-blur">
                <p className="text-lg font-black text-amber-300">
                  ⏸ Pause durch Host
                </p>
                <p className="mt-1 text-xs text-slate-300">
                  Alle Timer und Eingaben sind vorübergehend eingefroren.
                </p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <LobbyScreen
          roomState={roomState}
          error={error}
          onStartGame={handleStartGame}
          onToggleSpectator={() => { socket.emit('room:toggleSpectator', (res?: { ok: boolean; error?: string }) => { if (res && !res.ok && res.error) setError(res.error); }); }}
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

