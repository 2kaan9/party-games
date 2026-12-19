"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PantomimeGame = void 0;
const pantomime_normal_json_1 = __importDefault(require("../../data/pantomime_normal.json"));
const pantomime_anime_json_1 = __importDefault(require("../../data/pantomime_anime.json"));
const GUESSER_BASE_POINTS = 600;
const GUESSER_MAX_TIME_BONUS = 400;
const ACTOR_SUCCESS_POINTS = 500;
const MAX_LIVE_GUESSES = 25;
function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
class PantomimeGame {
    ctx;
    id = 'pantomime';
    settings;
    wordDeck = [];
    deckCursor = 0;
    actorOrder = [];
    turnIndex = 0; // 0-basiert
    phase = 'READY';
    actingEndsAt = 0;
    endsAt = null;
    phaseTimer = null;
    // Strikt serverseitige Runden-Daten
    currentWord = null;
    skipsLeft = 2;
    liveGuesses = [];
    winnerId = null;
    winnerPoints = 0;
    actorPoints = 0;
    timeExpired = false;
    roundDeltas = new Map();
    matchScores = new Map();
    guessedCounts = new Map();
    constructor(ctx, settings) {
        this.ctx = ctx;
        const rawSeconds = Number(settings?.roundSeconds ?? 60);
        const roundSeconds = [45, 60, 90].includes(rawSeconds)
            ? rawSeconds
            : 60;
        const rawSkips = Number(settings?.skipsAllowed ?? 2);
        const skipsAllowed = [1, 2, 3].includes(rawSkips)
            ? rawSkips
            : 2;
        this.settings = {
            theme: settings?.theme ?? 'normal',
            roundSeconds,
            skipsAllowed,
        };
    }
    start() {
        this.wordDeck = this.buildDeck();
        this.deckCursor = 0;
        this.startMatch();
    }
    destroy() {
        this.clearTimer();
    }
    handleAction(playerId, actionType, payload) {
        switch (actionType) {
            case 'start_turn':
                return this.handleStartTurn(playerId);
            case 'skip_word':
                return this.handleSkipWord(playerId);
            case 'submit_guess':
                return this.handleSubmitGuess(playerId, payload);
            case 'mark_guessed':
                return this.handleMarkGuessed(playerId, payload);
            case 'mark_failed':
                return this.handleMarkFailed(playerId);
            case 'next_turn':
                return this.handleNextTurn(playerId);
            case 'play_again':
                return this.handlePlayAgain(playerId);
            default:
                return { ok: false, error: 'Unbekannte Spielaktion.' };
        }
    }
    // =========================================================================
    // ANTI-CHEAT:
    // - In READY kennt niemand das Zielwort (erst nach Klick auf „Runde starten“).
    // - In ACTING erhält AUSSCHLIESSLICH der Socket des Darstellers secretWord!
    //   Ratende Spieler bekommen strikt secretWord: null (nur category als Hinweis).
    // - Erst in REVEAL wird secretWord für alle aufgedeckt.
    // =========================================================================
    getClientState(playerId) {
        const players = this.ctx.getPlayers();
        const playerNameById = new Map(players.map((p) => [p.id, p.name]));
        const actorId = this.actorOrder[this.turnIndex] ?? '';
        const isActor = playerId === actorId;
        const canSeeSecretWord = (this.phase === 'ACTING' && isActor) || this.phase === 'REVEAL';
        const canSeeCategory = this.phase === 'ACTING' || this.phase === 'REVEAL';
        const roundSummary = players
            .map((p) => ({
            playerId: p.id,
            name: p.name,
            roundDelta: this.roundDeltas.get(p.id) ?? 0,
            matchScore: this.matchScores.get(p.id) ?? 0,
            guessedCount: this.guessedCounts.get(p.id) ?? 0,
        }))
            .sort((a, b) => {
            if (b.matchScore !== a.matchScore)
                return b.matchScore - a.matchScore;
            return b.guessedCount - a.guessedCount;
        });
        return {
            phase: this.phase,
            round: Math.min(this.turnIndex + 1, Math.max(1, this.actorOrder.length)),
            totalRounds: Math.max(1, this.actorOrder.length),
            settings: this.settings,
            actorId,
            actorName: playerNameById.get(actorId) ?? 'Unbekannt',
            isActor,
            category: canSeeCategory && this.currentWord ? this.currentWord.category : null,
            difficulty: canSeeSecretWord && this.currentWord ? this.currentWord.difficulty : null,
            secretWord: canSeeSecretWord && this.currentWord ? this.currentWord.word : null,
            skipsLeft: this.skipsLeft,
            roundDurationMs: this.settings.roundSeconds * 1000,
            endsAt: this.endsAt,
            liveGuesses: this.liveGuesses,
            winnerId: this.phase === 'REVEAL' ? this.winnerId : null,
            winnerName: this.phase === 'REVEAL' && this.winnerId
                ? playerNameById.get(this.winnerId) ?? 'Unbekannt'
                : null,
            winnerPoints: this.phase === 'REVEAL' ? this.winnerPoints : 0,
            actorPoints: this.phase === 'REVEAL' ? this.actorPoints : 0,
            timeExpired: this.phase === 'REVEAL' ? this.timeExpired : false,
            roundSummary: this.phase === 'REVEAL' || this.phase === 'RESULT' ? roundSummary : [],
        };
    }
    buildDeck() {
        const normalPool = pantomime_normal_json_1.default;
        const animePool = pantomime_anime_json_1.default;
        if (this.settings.theme === 'normal')
            return shuffle(normalPool);
        if (this.settings.theme === 'anime')
            return shuffle(animePool);
        return shuffle([...normalPool, ...animePool]);
    }
    drawNextWord() {
        if (this.deckCursor >= this.wordDeck.length) {
            this.wordDeck = this.buildDeck();
            this.deckCursor = 0;
        }
        const entry = this.wordDeck[this.deckCursor];
        this.deckCursor += 1;
        return entry;
    }
    startMatch() {
        this.clearTimer();
        const players = this.ctx.getPlayers();
        const connected = players.filter((p) => p.connected);
        const activePool = connected.length >= 2 ? connected : players;
        this.actorOrder = shuffle(activePool.map((p) => p.id));
        this.turnIndex = 0;
        this.matchScores.clear();
        this.guessedCounts.clear();
        this.roundDeltas.clear();
        for (const p of players) {
            this.matchScores.set(p.id, 0);
            this.guessedCounts.set(p.id, 0);
            this.roundDeltas.set(p.id, 0);
        }
        this.prepareTurn();
    }
    prepareTurn() {
        this.clearTimer();
        this.phase = 'READY';
        this.endsAt = null;
        this.currentWord = null;
        this.skipsLeft = this.settings.skipsAllowed;
        this.liveGuesses = [];
        this.winnerId = null;
        this.winnerPoints = 0;
        this.actorPoints = 0;
        this.timeExpired = false;
        this.roundDeltas.clear();
        for (const p of this.ctx.getPlayers()) {
            if (!this.matchScores.has(p.id))
                this.matchScores.set(p.id, 0);
            if (!this.guessedCounts.has(p.id))
                this.guessedCounts.set(p.id, 0);
            this.roundDeltas.set(p.id, 0);
        }
        this.ctx.broadcastState();
    }
    handleStartTurn(playerId) {
        if (this.phase !== 'READY') {
            return { ok: false, error: 'Die Runde läuft bereits.' };
        }
        const actorId = this.actorOrder[this.turnIndex];
        if (playerId !== actorId) {
            return {
                ok: false,
                error: 'Nur der aktive Darsteller kann seine Runde starten.',
            };
        }
        this.currentWord = this.drawNextWord();
        this.phase = 'ACTING';
        this.skipsLeft = this.settings.skipsAllowed;
        this.liveGuesses = [];
        const totalMs = this.settings.roundSeconds * 1000;
        this.actingEndsAt = Date.now() + totalMs;
        this.endsAt = this.actingEndsAt;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            if (this.phase === 'ACTING') {
                this.finishTurn(null, true);
            }
        }, totalMs);
        this.ctx.broadcastState();
        return { ok: true };
    }
    handleSkipWord(playerId) {
        if (this.phase !== 'ACTING') {
            return { ok: false, error: 'Aktuell kann kein Begriff übersprungen werden.' };
        }
        const actorId = this.actorOrder[this.turnIndex];
        if (playerId !== actorId) {
            return { ok: false, error: 'Nur der Darsteller darf überspringen.' };
        }
        if (this.skipsLeft <= 0) {
            return { ok: false, error: 'Keine Überspringen-Karten mehr übrig.' };
        }
        this.skipsLeft -= 1;
        this.currentWord = this.drawNextWord();
        this.liveGuesses = [];
        this.ctx.broadcastState();
        return { ok: true };
    }
    handleSubmitGuess(playerId, payload) {
        if (this.phase !== 'ACTING') {
            return { ok: false, error: 'Aktuell können keine Tipps gesendet werden.' };
        }
        const actorId = this.actorOrder[this.turnIndex];
        if (playerId === actorId) {
            return { ok: false, error: 'Als Darsteller kannst du keine Tipps abgeben.' };
        }
        const rawText = typeof payload === 'object' &&
            payload !== null &&
            'text' in payload &&
            typeof payload.text === 'string'
            ? payload.text
            : '';
        const cleanText = rawText.trim().replace(/\s+/g, ' ').slice(0, 70);
        if (cleanText.length < 1) {
            return { ok: false, error: 'Bitte gib einen Tipp ein.' };
        }
        const player = this.ctx.getPlayers().find((p) => p.id === playerId);
        this.liveGuesses.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            playerId,
            playerName: player?.name ?? 'Unbekannt',
            text: cleanText,
            timestamp: Date.now(),
        });
        if (this.liveGuesses.length > MAX_LIVE_GUESSES) {
            this.liveGuesses = this.liveGuesses.slice(-MAX_LIVE_GUESSES);
        }
        this.ctx.broadcastState();
        return { ok: true };
    }
    handleMarkGuessed(playerId, payload) {
        if (this.phase !== 'ACTING') {
            return { ok: false, error: 'Die Runde ist bereits beendet.' };
        }
        const actorId = this.actorOrder[this.turnIndex];
        if (playerId !== actorId) {
            return {
                ok: false,
                error: 'Nur der Darsteller kann den richtigen Errater auswählen.',
            };
        }
        const guesserId = typeof payload === 'object' &&
            payload !== null &&
            'guesserId' in payload &&
            typeof payload.guesserId === 'string'
            ? payload.guesserId
            : '';
        if (!guesserId || guesserId === actorId) {
            return { ok: false, error: 'Ungültiger Spieler ausgewählt.' };
        }
        const exists = this.ctx.getPlayers().some((p) => p.id === guesserId);
        if (!exists) {
            return { ok: false, error: 'Spieler wurde nicht gefunden.' };
        }
        this.finishTurn(guesserId, false);
        return { ok: true };
    }
    handleMarkFailed(playerId) {
        if (this.phase !== 'ACTING') {
            return { ok: false, error: 'Die Runde ist bereits beendet.' };
        }
        const actorId = this.actorOrder[this.turnIndex];
        const isHost = playerId === this.ctx.getHostId();
        if (playerId !== actorId && !isHost) {
            return {
                ok: false,
                error: 'Nur der Darsteller oder der Host kann die Runde abbrechen.',
            };
        }
        this.finishTurn(null, false);
        return { ok: true };
    }
    finishTurn(guesserId, expired) {
        this.clearTimer();
        this.phase = 'REVEAL';
        this.endsAt = null;
        this.winnerId = guesserId;
        this.timeExpired = expired;
        const actorId = this.actorOrder[this.turnIndex];
        for (const p of this.ctx.getPlayers()) {
            this.roundDeltas.set(p.id, 0);
        }
        const award = (targetId, pts) => {
            if (pts <= 0)
                return;
            this.roundDeltas.set(targetId, (this.roundDeltas.get(targetId) ?? 0) + pts);
            this.matchScores.set(targetId, (this.matchScores.get(targetId) ?? 0) + pts);
            this.ctx.addScore(targetId, pts);
        };
        if (guesserId) {
            const totalMs = this.settings.roundSeconds * 1000;
            const remainingMs = Math.max(0, this.actingEndsAt - Date.now());
            const timeBonus = Math.min(GUESSER_MAX_TIME_BONUS, Math.max(0, Math.round(GUESSER_MAX_TIME_BONUS * (remainingMs / totalMs))));
            this.winnerPoints = GUESSER_BASE_POINTS + timeBonus;
            this.actorPoints = ACTOR_SUCCESS_POINTS;
            award(guesserId, this.winnerPoints);
            award(actorId, this.actorPoints);
            this.guessedCounts.set(guesserId, (this.guessedCounts.get(guesserId) ?? 0) + 1);
        }
        else {
            this.winnerPoints = 0;
            this.actorPoints = 0;
        }
        this.ctx.broadcastState();
    }
    handleNextTurn(playerId) {
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host kann zum nächsten Spieler wechseln.' };
        }
        if (this.phase !== 'REVEAL') {
            return { ok: false, error: 'Aktuell ist kein Zugwechsel möglich.' };
        }
        if (this.turnIndex + 1 < this.actorOrder.length) {
            this.turnIndex += 1;
            this.prepareTurn();
        }
        else {
            this.phase = 'RESULT';
            this.endsAt = null;
            this.ctx.broadcastState();
        }
        return { ok: true };
    }
    handlePlayAgain(playerId) {
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host kann eine neue Runde starten.' };
        }
        if (this.phase !== 'RESULT') {
            return { ok: false, error: 'Die aktuelle Partie läuft noch.' };
        }
        this.startMatch();
        return { ok: true };
    }
    clearTimer() {
        if (this.phaseTimer) {
            this.ctx.cancelTimer(this.phaseTimer);
            this.phaseTimer = null;
        }
    }
}
exports.PantomimeGame = PantomimeGame;
