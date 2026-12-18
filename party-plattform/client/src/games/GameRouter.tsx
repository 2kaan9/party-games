import { ActionResult, BluffPoolClientState, ClientRoomState } from '../../../shared/types';
import { BluffPoolView } from './bluffPool/BluffPoolView';

interface GameRouterProps {
  roomState: ClientRoomState;
  onGameAction: (
    type: string,
    data?: unknown,
    callback?: (res: ActionResult) => void
  ) => void;
  onEndGame: () => void;
}

// Zentrale Weiche: Hier hängen wir in den nächsten Schritten die Views für Spiel 2–6 ein.
export function GameRouter({ roomState, onGameAction, onEndGame }: GameRouterProps) {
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
    default:
      return (
        <div className="mx-auto max-w-xl px-4 py-16 text-center text-slate-400">
          Unbekanntes Spielmodul.
        </div>
      );
  }
}