import {
  ActionResult,
  BluffPoolClientState,
  ChameleonClientState,
  ClientRoomState,
} from '../../../shared/types';
import { BluffPoolView } from './bluffPool/BluffPoolView';
import { ChameleonView } from './chameleon/ChameleonView';

interface GameRouterProps {
  roomState: ClientRoomState;
  onGameAction: (
    type: string,
    data?: unknown,
    callback?: (res: ActionResult) => void
  ) => void;
  onEndGame: () => void;
}

export function GameRouter({
  roomState,
  onGameAction,
  onEndGame,
}: GameRouterProps) {
  switch (roomState.activeGameId) {
    case 'bluff-pool':
      return (
        <BluffPoolView
          roomState={roomState}
          gameState={roomState.gameState as BluffPoolClientState}
          onGameAction={onGameAction}
          onEndGame={onEndGame}
        />
      );
    case 'chameleon':
      return (
        <ChameleonView
          roomState={roomState}
          gameState={roomState.gameState as ChameleonClientState}
          onGameAction={onGameAction}
          onEndGame={onEndGame}
        />
      );
    default:
      return (
        <div className="mx-auto max-w-xl px-4 py-16 text-center text-slate-400">
          Unbekanntes Spielmodul.
        </div>
      );
  }
}