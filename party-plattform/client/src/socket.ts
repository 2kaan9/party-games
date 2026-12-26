import { io, Socket } from 'socket.io-client';

const SERVER_URL: string =
  import.meta.env.VITE_SERVER_URL ||
  (import.meta.env.DEV
    ? `http://${window.location.hostname}:3001`
    : window.location.origin);

// Zentrale Socket-Instanz (automatischer Reconnect aktiviert)
export const socket: Socket = io(SERVER_URL, {
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
});

const KEY_PLAYER_ID = 'partybox_player_id';
const KEY_PLAYER_NAME = 'partybox_player_name';
const KEY_ROOM_CODE = 'partybox_room_code';

// Funktioniert auch ueber unverschluesseltes lokales WLAN (wo crypto.randomUUID fehlt)
function generateClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// sessionStorage statt localStorage:
// - F5 / Reload behaelt die Spieler-ID -> Reconnect-Schutz funktioniert.
// - Neuer Browser-Tab bekommt eigene ID -> Du kannst 4 Spieler lokal in einem Browser testen.
export function getOrCreatePlayerId(): string {
  let id = sessionStorage.getItem(KEY_PLAYER_ID);
  if (!id) {
    id = generateClientId();
    sessionStorage.setItem(KEY_PLAYER_ID, id);
  }
  return id;
}

export function saveSession(roomCode: string, playerName: string): void {
  sessionStorage.setItem(KEY_ROOM_CODE, roomCode.toUpperCase());
  sessionStorage.setItem(KEY_PLAYER_NAME, playerName);
}

export function loadSavedSession(): {
  playerId: string;
  roomCode: string | null;
  playerName: string;
} {
  return {
    playerId: getOrCreatePlayerId(),
    roomCode: sessionStorage.getItem(KEY_ROOM_CODE),
    playerName: sessionStorage.getItem(KEY_PLAYER_NAME) ?? '',
  };
}

export function clearSavedRoom(): void {
  sessionStorage.removeItem(KEY_ROOM_CODE);
}
