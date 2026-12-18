import { GameId, GameMetadata } from '../../../shared/types';
import { GameContext, GameModule } from './GameModule';
import { BluffPoolGame } from '../games/bluffPool/BluffPoolGame';

// Übersicht aller Spiele für die Lobby-Karten.
// Spiele 2–6 werden in den nächsten Schritten einzeln auf implemented: true gesetzt.
export const AVAILABLE_GAMES: GameMetadata[] = [
  {
    id: 'bluff-pool',
    name: 'Bluff-Pool',
    tagline: 'Erfinde glaubwürdige Lügen zu kuriosen Fakten und täusche deine Freunde.',
    minPlayers: 2, // Empfohlen 4–8, ab 2 freigeschaltet für einfaches Testen
    maxPlayers: 8,
    implemented: true,
  },
  {
    id: 'chameleon',
    name: 'Das Chamäleon',
    tagline: 'Alle kennen das geheime Wort – bis auf einen. Enttarnt den Hochstapler.',
    minPlayers: 3,
    maxPlayers: 8,
    implemented: false,
  },
  {
    id: 'wavelength',
    name: 'Wavelength',
    tagline: 'Lies Gedanken auf einer Skala von 0 bis 100 mit nur einem einzigen Hinweis.',
    minPlayers: 2,
    maxPlayers: 8,
    implemented: false,
  },
  {
    id: 'codenames',
    name: 'Codenames',
    tagline: 'Zwei Teams, zwei Geheimdienstchefs, 25 Wörter – und ein tödlicher Attentäter.',
    minPlayers: 4,
    maxPlayers: 8,
    implemented: false,
  },
  {
    id: 'quiz-duell',
    name: 'Quiz-Duell',
    tagline: '8 schnelle Multiple-Choice-Runden – wer am schnellsten richtig liegt, räumt ab.',
    minPlayers: 2,
    maxPlayers: 8,
    implemented: false,
  },
  {
    id: 'pantomime',
    name: 'Pantomime / Erklär-Bär',
    tagline: '60 Sekunden auf der Uhr: Erklären oder vormachen im Discord-Call.',
    minPlayers: 2,
    maxPlayers: 8,
    implemented: false,
  },
];

// Zentrale Factory-Funktion: Hier hängen wir später Spiel 2 bis 6 sauber ein.
export function createGameInstance(
  gameId: GameId,
  ctx: GameContext
): GameModule | null {
  switch (gameId) {
    case 'bluff-pool':
      return new BluffPoolGame(ctx);
    default:
      return null;
  }
}