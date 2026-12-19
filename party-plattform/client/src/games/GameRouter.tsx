import { ReactNode } from 'react';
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
  const myPlayer = roomState.players.find((p) => p.id === roomState.myPlayerId);
  const isSpectator = Boolean(myPlayer?.isSpectator);
  const joinNextRound = Boolean(myPlayer?.joinNextRound);

  const effectiveOnGameAction: GameRouterProps['onGameAction'] = isSpectator
    ? (_type, _data, callback) => {
        callback?.({
          ok: false,
          error: 'Im Zuschauer-Modus sind Spielaktionen deaktiviert.',
        });
      }
    : onGameAction;

  let gameView: ReactNode;
  switch (roomState.activeGameId) {
    case 'bluff-pool':
      gameView = (
        <BluffPoolView
          roomState={roomState}
          gameState={roomState.gameState as BluffPoolClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'chameleon':
      gameView = (
        <ChameleonView
          roomState={roomState}
          gameState={roomState.gameState as ChameleonClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'question-imposter':
      gameView = (
        <QuestionImposterView
          roomState={roomState}
          gameState={roomState.gameState as QuestionImposterClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'wavelength':
      gameView = (
        <WavelengthView
          roomState={roomState}
          gameState={roomState.gameState as WavelengthClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'codenames':
      gameView = (
        <CodenamesView
          roomState={roomState}
          gameState={roomState.gameState as CodenamesClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'quiz-duell':
      gameView = (
        <QuizDuellView
          roomState={roomState}
          gameState={roomState.gameState as QuizDuellClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'pantomime':
      gameView = (
        <PantomimeView
          roomState={roomState}
          gameState={roomState.gameState as PantomimeClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'higher-lower':
      gameView = (
        <HigherLowerView
          roomState={roomState}
          gameState={roomState.gameState as HigherLowerClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'worldle':
      gameView = (
        <WorldleView
          roomState={roomState}
          gameState={roomState.gameState as WorldleClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'stadt-land-fluss':
      gameView = (
        <StadtLandFlussView
          roomState={roomState}
          gameState={roomState.gameState as StadtLandFlussClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'tabu':
      gameView = (
        <TabuView
          roomState={roomState}
          gameState={roomState.gameState as TabuClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'just-one':
      gameView = (
        <JustOneView
          roomState={roomState}
          gameState={roomState.gameState as JustOneClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    case 'wordle':
      gameView = (
        <WordleView
          roomState={roomState}
          gameState={roomState.gameState as WordleClientState}
          onGameAction={effectiveOnGameAction}
          onEndGame={onEndGame}
        />
      );
      break;
    default:
      gameView = (
        <div className="mx-auto max-w-xl px-4 py-16 text-center text-slate-400">
          Unbekanntes Spielmodul.
        </div>
      );
      break;
  }

  if (!isSpectator) {
    return <>{gameView}</>;
  }

  return (
    <div>
      <div className="mx-auto max-w-5xl px-4 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs font-semibold text-sky-200 sm:text-sm">
          <span>
            {joinNextRound
              ? '👁 Du schaust gerade zu – du steigst automatisch in der nächsten Runde ein.'
              : '👁 Du schaust diese Runde zu – in der Lobby kannst du wieder auf „Mitspielen“ wechseln.'}
          </span>
          <span className="rounded-md bg-slate-950/60 px-2 py-0.5 text-[11px] font-bold text-sky-300">
            Zuschauer-Modus
          </span>
        </div>
      </div>

      <fieldset
        disabled
        onSubmitCapture={(e) => e.preventDefault()}
        onKeyDownCapture={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
          }
        }}
        className="m-0 w-full min-w-0 border-0 p-0 [&_button]:pointer-events-none [&_button]:opacity-50 [&_form]:pointer-events-none [&_input]:pointer-events-none [&_input]:opacity-40 [&_select]:pointer-events-none [&_select]:opacity-40 [&_textarea]:pointer-events-none [&_textarea]:opacity-40"
      >
        {gameView}
      </fieldset>
    </div>
  );
}
