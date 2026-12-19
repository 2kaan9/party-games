import {
  ChameleonSettings,
  CodenamesPlayerAssignment,
  CodenamesSettings,
  GameId,
  GameMetadata,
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
} from '../../../shared/types';
import { GameContext, GameModule } from './GameModule';
import { BluffPoolGame } from '../games/bluffPool/BluffPoolGame';
import { ChameleonGame } from '../games/chameleon/ChameleonGame';
import { QuestionImposterGame } from '../games/questionImposter/QuestionImposterGame';
import { WavelengthGame } from '../games/wavelength/WavelengthGame';
import { CodenamesGame } from '../games/codenames/CodenamesGame';
import { QuizDuellGame } from '../games/quizDuell/QuizDuellGame';
import { PantomimeGame } from '../games/pantomime/PantomimeGame';
import { HigherLowerGame } from '../games/higherLower/HigherLowerGame';
import { WorldleGame } from '../games/worldle/WorldleGame';
import { StadtLandFlussGame } from '../games/stadtLandFluss/StadtLandFlussGame';
import { TabuGame } from '../games/tabu/TabuGame';
import { JustOneGame } from '../games/justOne/JustOneGame';
import { WordleGame } from '../games/wordle/WordleGame';

export interface GameStartOptions {
  chameleonSettings?: ChameleonSettings;
  questionImposterSettings?: QuestionImposterSettings;
  wavelengthSettings?: WavelengthSettings;
  codenamesSettings?: CodenamesSettings;
  codenamesAssignments?: Record<string, CodenamesPlayerAssignment>;
  quizDuellSettings?: QuizDuellSettings;
  pantomimeSettings?: PantomimeSettings;
  higherLowerSettings?: HigherLowerSettings;
  worldleSettings?: WorldleSettings;
  stadtLandFlussSettings?: StadtLandFlussSettings;
  tabuSettings?: TabuSettings;
  justOneSettings?: JustOneSettings;
  wordleSettings?: WordleSettings;
}

export const AVAILABLE_GAMES: GameMetadata[] = [
  {
    id: 'bluff-pool',
    name: 'Bluff-Pool',
    tagline: 'Erfinde glaubwürdige Lügen zu kuriosen Fakten und täusche deine Freunde.',
    minPlayers: 2,
    maxPlayers: 10,
    implemented: true,
  },
  {
    id: 'chameleon',
    name: 'Imposter',
    tagline: 'Alle kennen das geheime Wort – bis auf einen. Enttarnt den Imposter.',
    minPlayers: 3,
    maxPlayers: 10,
    implemented: true,
  },
  {
    id: 'question-imposter',
    name: 'Fragen-Imposter',
    tagline: 'Alle beantworten dieselbe Frage – außer einer Person. Findet die verdächtige Antwort.',
    minPlayers: 3,
    maxPlayers: 10,
    implemented: true,
  },
  {
    id: 'wavelength',
    name: 'Wavelength',
    tagline: 'Lies Gedanken auf einer Skala von 0 bis 100 mit nur einem einzigen Hinweis.',
    minPlayers: 2,
    maxPlayers: 10,
    implemented: true,
  },
  {
    id: 'codenames',
    name: 'Codenames',
    tagline: 'Zwei Teams, zwei Geheimdienstchefs, 25 Wörter – und ein tödlicher Attentäter.',
    minPlayers: 4,
    maxPlayers: 10,
    implemented: true,
  },
  {
    id: 'quiz-duell',
    name: 'Quiz-Duell',
    tagline: 'Schnelle Multiple-Choice-Runden mit 15s-Timer – Geschwindigkeit bringt Bonuspunkte.',
    minPlayers: 2,
    maxPlayers: 10,
    implemented: true,
  },
  {
    id: 'pantomime',
    name: 'Pantomime',
    tagline: 'Stelle Begriffe im Discord-Video-Call dar – wer zuerst errät, kassiert Zeitbonus.',
    minPlayers: 2,
    maxPlayers: 10,
    implemented: true,
  },
  {
    id: 'higher-lower',
    name: 'Higher/Lower',
    tagline: 'Schätze blitzschnell, ob der rechte Wert höher oder tiefer liegt – baue Streaks für Bonuspunkte.',
    minPlayers: 2,
    maxPlayers: 10,
    implemented: true,
  },
  {
    id: 'worldle',
    name: 'Geo-Raten',
    tagline: 'Errate das Land anhand von Entfernung, Richtungspfeil und schrittweisen Hinweisen.',
    minPlayers: 2,
    maxPlayers: 10,
    implemented: true,
  },
  {
    id: 'stadt-land-fluss',
    name: 'Stadt, Land, Fluss',
    tagline: '5 Kategorien, ein Buchstabe, STOPP-Countdown und gemeinsames Veto-Voting im Call.',
    minPlayers: 2,
    maxPlayers: 10,
    implemented: true,
  },
  {
    id: 'tabu',
    name: 'Tabu',
    tagline: 'Erkläre Begriffe ohne die 5 verbotenen Wörter – ein Wächter achtet auf jeden Ausrutscher.',
    minPlayers: 3,
    maxPlayers: 10,
    implemented: true,
  },
  {
    id: 'just-one',
    name: 'Just One',
    tagline: 'Alle geben geheim einen Ein-Wort-Hinweis – doppelte Hinweise fliegen raus!',
    minPlayers: 3,
    maxPlayers: 10,
    implemented: true,
  },
  {
    id: 'wordle',
    name: 'Wordle',
    tagline: 'Multiplayer-Wortrennen in 6 Versuchen – wer knackt das geheime Wort am schnellsten?',
    minPlayers: 1,
    maxPlayers: 10,
    implemented: true,
  },
];

export function createGameInstance(
  gameId: GameId,
  ctx: GameContext,
  options?: GameStartOptions
): GameModule | null {
  switch (gameId) {
    case 'bluff-pool':
      return new BluffPoolGame(ctx);
    case 'chameleon':
      return new ChameleonGame(ctx, options?.chameleonSettings);
    case 'question-imposter':
      return new QuestionImposterGame(ctx, options?.questionImposterSettings);
    case 'wavelength':
      return new WavelengthGame(ctx, options?.wavelengthSettings);
    case 'codenames':
      return new CodenamesGame(
        ctx,
        options?.codenamesSettings,
        options?.codenamesAssignments
      );
    case 'quiz-duell':
      return new QuizDuellGame(ctx, options?.quizDuellSettings);
    case 'pantomime':
      return new PantomimeGame(ctx, options?.pantomimeSettings);
    case 'higher-lower':
      return new HigherLowerGame(ctx, options?.higherLowerSettings);
    case 'worldle':
      return new WorldleGame(ctx, options?.worldleSettings);
    case 'stadt-land-fluss':
      return new StadtLandFlussGame(ctx, options?.stadtLandFlussSettings);
    case 'tabu':
      return new TabuGame(ctx, options?.tabuSettings);
    case 'just-one':
      return new JustOneGame(ctx, options?.justOneSettings);
    case 'wordle':
      return new WordleGame(ctx, options?.wordleSettings);
    default:
      return null;
  }
}
