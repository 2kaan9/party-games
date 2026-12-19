"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AVAILABLE_GAMES = void 0;
exports.createGameInstance = createGameInstance;
const BluffPoolGame_1 = require("../games/bluffPool/BluffPoolGame");
const ChameleonGame_1 = require("../games/chameleon/ChameleonGame");
const QuestionImposterGame_1 = require("../games/questionImposter/QuestionImposterGame");
const WavelengthGame_1 = require("../games/wavelength/WavelengthGame");
const CodenamesGame_1 = require("../games/codenames/CodenamesGame");
const QuizDuellGame_1 = require("../games/quizDuell/QuizDuellGame");
const PantomimeGame_1 = require("../games/pantomime/PantomimeGame");
const HigherLowerGame_1 = require("../games/higherLower/HigherLowerGame");
const WorldleGame_1 = require("../games/worldle/WorldleGame");
const StadtLandFlussGame_1 = require("../games/stadtLandFluss/StadtLandFlussGame");
const TabuGame_1 = require("../games/tabu/TabuGame");
const JustOneGame_1 = require("../games/justOne/JustOneGame");
const WordleGame_1 = require("../games/wordle/WordleGame");
exports.AVAILABLE_GAMES = [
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
function createGameInstance(gameId, ctx, options) {
    switch (gameId) {
        case 'bluff-pool':
            return new BluffPoolGame_1.BluffPoolGame(ctx);
        case 'chameleon':
            return new ChameleonGame_1.ChameleonGame(ctx, options?.chameleonSettings);
        case 'question-imposter':
            return new QuestionImposterGame_1.QuestionImposterGame(ctx, options?.questionImposterSettings);
        case 'wavelength':
            return new WavelengthGame_1.WavelengthGame(ctx, options?.wavelengthSettings);
        case 'codenames':
            return new CodenamesGame_1.CodenamesGame(ctx, options?.codenamesSettings, options?.codenamesAssignments);
        case 'quiz-duell':
            return new QuizDuellGame_1.QuizDuellGame(ctx, options?.quizDuellSettings);
        case 'pantomime':
            return new PantomimeGame_1.PantomimeGame(ctx, options?.pantomimeSettings);
        case 'higher-lower':
            return new HigherLowerGame_1.HigherLowerGame(ctx, options?.higherLowerSettings);
        case 'worldle':
            return new WorldleGame_1.WorldleGame(ctx, options?.worldleSettings);
        case 'stadt-land-fluss':
            return new StadtLandFlussGame_1.StadtLandFlussGame(ctx, options?.stadtLandFlussSettings);
        case 'tabu':
            return new TabuGame_1.TabuGame(ctx, options?.tabuSettings);
        case 'just-one':
            return new JustOneGame_1.JustOneGame(ctx, options?.justOneSettings);
        case 'wordle':
            return new WordleGame_1.WordleGame(ctx, options?.wordleSettings);
        default:
            return null;
    }
}
