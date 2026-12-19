import {
  ActionResult,
  BluffPoolClientState,
  ChameleonClientState,
  ClientRoomState,
  CodenamesClientState,
  HigherLowerClientState,
  JustOneClientState,
  PantomimeClientState,
  QuestionImposterClientState,
  QuizDuellClientState,
  StadtLandFlussClientState,
  TabuClientState,
  WavelengthClientState,
  WordleClientState,
  WorldleClientState,
} from '../../../shared/types';
import { BluffPoolView } from './bluffPool/BluffPoolView';
import { ChameleonView } from './chameleon/ChameleonView';
import { QuestionImposterView } from './questionImposter/QuestionImposterView';
import { WavelengthView } from './wavelength/WavelengthView';
import { CodenamesView } from './codenames/CodenamesView';
import { QuizDuellView } from './quizDuell/QuizDuellView';
import { PantomimeView } from './pantomime/PantomimeView';
import { HigherLowerView } from './higherLower/HigherLowerView';
import { WorldleView } from './worldle/WorldleView';
import { StadtLandFlussView } from './stadtLandFluss/StadtLandFlussView';
import { TabuView } from './tabu/TabuView';
import { JustOneView } from './justOne/JustOneView';
import { WordleView } from './wordle/WordleView';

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
    case 'question-imposter':
      return (
        <QuestionImposterView
          roomState={roomState}
          gameState={roomState.gameState as QuestionImposterClientState}
          onGameAction={onGameAction}
          onEndGame={onEndGame}
        />
      );
    case 'wavelength':
      return (
        <WavelengthView
          roomState={roomState}
          gameState={roomState.gameState as WavelengthClientState}
          onGameAction={onGameAction}
          onEndGame={onEndGame}
        />
      );
    case 'codenames':
      return (
        <CodenamesView
          roomState={roomState}
          gameState={roomState.gameState as CodenamesClientState}
          onGameAction={onGameAction}
          onEndGame={onEndGame}
        />
      );
    case 'quiz-duell':
      return (
        <QuizDuellView
          roomState={roomState}
          gameState={roomState.gameState as QuizDuellClientState}
          onGameAction={onGameAction}
          onEndGame={onEndGame}
        />
      );
    case 'pantomime':
      return (
        <PantomimeView
          roomState={roomState}
          gameState={roomState.gameState as PantomimeClientState}
          onGameAction={onGameAction}
          onEndGame={onEndGame}
        />
      );
    case 'higher-lower':
      return (
        <HigherLowerView
          roomState={roomState}
          gameState={roomState.gameState as HigherLowerClientState}
          onGameAction={onGameAction}
          onEndGame={onEndGame}
        />
      );
    case 'worldle':
      return (
        <WorldleView
          roomState={roomState}
          gameState={roomState.gameState as WorldleClientState}
          onGameAction={onGameAction}
          onEndGame={onEndGame}
        />
      );
    case 'stadt-land-fluss':
      return (
        <StadtLandFlussView
          roomState={roomState}
          gameState={roomState.gameState as StadtLandFlussClientState}
          onGameAction={onGameAction}
          onEndGame={onEndGame}
        />
      );
    case 'tabu':
      return (
        <TabuView
          roomState={roomState}
          gameState={roomState.gameState as TabuClientState}
          onGameAction={onGameAction}
          onEndGame={onEndGame}
        />
      );
    case 'just-one':
      return (
        <JustOneView
          roomState={roomState}
          gameState={roomState.gameState as JustOneClientState}
          onGameAction={onGameAction}
          onEndGame={onEndGame}
        />
      );
    case 'wordle':
      return (
        <WordleView
          roomState={roomState}
          gameState={roomState.gameState as WordleClientState}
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
