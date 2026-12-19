"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TabuGame = void 0;
const tabu_normal_json_1 = __importDefault(require("../../data/tabu_normal.json"));
const tabu_anime_json_1 = __importDefault(require("../../data/tabu_anime.json"));
const POINTS_GUESSED_DESCRIBER = 300;
const POINTS_GUESSED_GUESSER = 300;
const POINTS_SKIP_PENALTY = -50;
const POINTS_TABU_PENALTY = -100;
const MAX_LIVE_GUESSES = 25;
function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
class TabuGame {
    ctx;
    id = 'tabu';
    settings;
    cardDeck = [];
    deckCursor = 0;
    turnOrder = [];
    turnIndex = 0; // 0-basiert
    phase = 'READY';
    endsAt = null;
    phaseTimer = null;
    // Strikt serverseitiger Zug-Zustand
    currentCard = null;
    turnScore = 0; // Live-Punktzahl des Erklärers in diesem Zug
    turnGuessedCount = 0;
    turnTabuCount = 0;
    turnSkippedCount = 0;
    turnCards = [];
    lastEventText = null;
    liveGuesses = [];
    // Match-Statistiken
    turnDeltas = new Map();
    matchScores = new Map();
    explainedCounts = new Map();
    guessedCounts = new Map();
    constructor(ctx, settings) {
        this.ctx = ctx;
        const rawSeconds = Number(settings?.roundSeconds ?? 60);
        const roundSeconds = [45, 60, 90].includes(rawSeconds)
            ? rawSeconds
            : 60;
        this.settings = {
            theme: settings?.theme ?? 'normal',
            roundSeconds,
        };
    }
    start() {
        this.cardDeck = this.buildDeck();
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
            case 'mark_guessed':
                return this.handleMarkGuessed(playerId, payload);
            case 'skip_card':
                return this.handleSkipCard(playerId);
            case 'report_tabu':
                return this.handleReportTabu(playerId);
            case 'submit_guess':
                return this.handleSubmitGuess(playerId, payload);
            case 'next_turn':
                return this.handleNextTurn(playerId);
            case 'play_again':
                return this.handlePlayAgain(playerId);
            default:
                return { ok: false, error: 'Unbekannte Spielaktion.' };
        }
    }
    getDescriberId() {
        return this.turnOrder[this.turnIndex] ?? '';
    }
    getWatchdogId() {
        if (this.turnOrder.length < 2)
            return '';
        return this.turnOrder[(this.turnIndex + 1) % this.turnOrder.length];
    }
    getRoleFor(playerId) {
        if (playerId === this.getDescriberId())
            return 'describer';
        if (playerId === this.getWatchdogId())
            return 'watchdog';
        return 'guesser';
    }
    // =========================================================================
    // ANTI-CHEAT:
    // - In READY bekommt niemand eine Karte (currentCard: null).
    // - In PLAYING erhalten AUSSCHLIESSLICH Erklärer & Wächter currentCard!
    //   Rater bekommen strikt currentCard: null.
    // - In TURN_END wird die Zusammenfassung der gespielten Karten gezeigt.
    // =========================================================================
    getClientState(playerId) {
        const players = this.ctx.getPlayers();
        const playerNameById = new Map(players.map((p) => [p.id, p.name]));
        const describerId = this.getDescriberId();
        const watchdogId = this.getWatchdogId();
        const myRole = this.getRoleFor(playerId);
        const canSeeActiveCard = this.phase === 'PLAYING' &&
            (myRole === 'describer' || myRole === 'watchdog');
        const visibleCard = canSeeActiveCard && this.currentCard
            ? {
                id: this.currentCard.id,
                word: this.currentCard.word,
                forbidden: [...this.currentCard.forbidden],
            }
            : null;
        const leaderboard = players
            .map((p) => ({
            playerId: p.id,
            name: p.name,
            turnDelta: this.turnDeltas.get(p.id) ?? 0,
            matchScore: this.matchScores.get(p.id) ?? 0,
            explainedCount: this.explainedCounts.get(p.id) ?? 0,
            guessedCount: this.guessedCounts.get(p.id) ?? 0,
        }))
            .sort((a, b) => {
            if (b.matchScore !== a.matchScore)
                return b.matchScore - a.matchScore;
            return (b.explainedCount + b.guessedCount - (a.explainedCount + a.guessedCount));
        });
        return {
            phase: this.phase,
            round: Math.min(this.turnIndex + 1, Math.max(1, this.turnOrder.length)),
            totalRounds: Math.max(1, this.turnOrder.length),
            settings: this.settings,
            describerId,
            describerName: playerNameById.get(describerId) ?? 'Unbekannt',
            watchdogId,
            watchdogName: playerNameById.get(watchdogId) ?? 'Unbekannt',
            myRole,
            currentCard: visibleCard,
            roundDurationMs: this.settings.roundSeconds * 1000,
            endsAt: this.endsAt,
            turnScore: this.turnScore,
            turnGuessedCount: this.turnGuessedCount,
            turnTabuCount: this.turnTabuCount,
            turnSkippedCount: this.turnSkippedCount,
            turnCards: this.phase === 'TURN_END' ? this.turnCards : [],
            lastEventText: this.lastEventText,
            liveGuesses: this.liveGuesses,
            leaderboard: this.phase === 'TURN_END' || this.phase === 'RESULT' ? leaderboard : [],
        };
    }
    buildDeck() {
        const normalPool = tabu_normal_json_1.default;
        const animePool = tabu_anime_json_1.default;
        if (this.settings.theme === 'normal')
            return shuffle(normalPool);
        if (this.settings.theme === 'anime')
            return shuffle(animePool);
        return shuffle([...normalPool, ...animePool]);
    }
    drawNextCard() {
        if (this.deckCursor >= this.cardDeck.length) {
            this.cardDeck = this.buildDeck();
            this.deckCursor = 0;
        }
        const card = this.cardDeck[this.deckCursor];
        this.deckCursor += 1;
        return card;
    }
    startMatch() {
        this.clearTimer();
        const players = this.ctx.getPlayers();
        const connected = players.filter((p) => p.connected);
        const activePool = connected.length >= 3 ? connected : players;
        this.turnOrder = shuffle(activePool.map((p) => p.id));
        this.turnIndex = 0;
        this.matchScores.clear();
        this.explainedCounts.clear();
        this.guessedCounts.clear();
        this.turnDeltas.clear();
        for (const p of players) {
            this.matchScores.set(p.id, 0);
            this.explainedCounts.set(p.id, 0);
            this.guessedCounts.set(p.id, 0);
            this.turnDeltas.set(p.id, 0);
        }
        this.prepareTurn();
    }
    prepareTurn() {
        this.clearTimer();
        this.phase = 'READY';
        this.endsAt = null;
        this.currentCard = null;
        this.turnScore = 0;
        this.turnGuessedCount = 0;
        this.turnTabuCount = 0;
        this.turnSkippedCount = 0;
        this.turnCards = [];
        this.lastEventText = null;
        this.liveGuesses = [];
        this.turnDeltas.clear();
        for (const p of this.ctx.getPlayers()) {
            if (!this.matchScores.has(p.id))
                this.matchScores.set(p.id, 0);
            if (!this.explainedCounts.has(p.id))
                this.explainedCounts.set(p.id, 0);
            if (!this.guessedCounts.has(p.id))
                this.guessedCounts.set(p.id, 0);
            this.turnDeltas.set(p.id, 0);
        }
        this.ctx.broadcastState();
    }
    applyPoints(playerId, delta) {
        this.turnDeltas.set(playerId, (this.turnDeltas.get(playerId) ?? 0) + delta);
        this.matchScores.set(playerId, (this.matchScores.get(playerId) ?? 0) + delta);
        this.ctx.addScore(playerId, delta);
    }
    handleStartTurn(playerId) {
        if (this.phase !== 'READY') {
            return { ok: false, error: 'Der Zug läuft bereits.' };
        }
        if (playerId !== this.getDescriberId()) {
            return { ok: false, error: 'Nur der aktive Erklärer kann den Zug starten.' };
        }
        this.phase = 'PLAYING';
        this.currentCard = this.drawNextCard();
        this.liveGuesses = [];
        this.lastEventText = null;
        const totalMs = this.settings.roundSeconds * 1000;
        this.endsAt = Date.now() + totalMs;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            if (this.phase === 'PLAYING') {
                this.finishTurn();
            }
        }, totalMs);
        this.ctx.broadcastState();
        return { ok: true };
    }
    handleMarkGuessed(playerId, payload) {
        if (this.phase !== 'PLAYING' || !this.currentCard) {
            return { ok: false, error: 'Der Zug ist nicht aktiv.' };
        }
        const describerId = this.getDescriberId();
        const watchdogId = this.getWatchdogId();
        if (playerId !== describerId) {
            return {
                ok: false,
                error: 'Nur der Erklärer kann eine Karte als erraten markieren.',
            };
        }
        const guesserId = typeof payload === 'object' &&
            payload !== null &&
            'guesserId' in payload &&
            typeof payload.guesserId === 'string'
            ? payload.guesserId
            : '';
        if (!guesserId || guesserId === describerId || guesserId === watchdogId) {
            return { ok: false, error: 'Bitte wähle einen gültigen Rater aus.' };
        }
        const guesser = this.ctx.getPlayers().find((p) => p.id === guesserId);
        if (!guesser) {
            return { ok: false, error: 'Spieler wurde nicht gefunden.' };
        }
        this.applyPoints(describerId, POINTS_GUESSED_DESCRIBER);
        this.applyPoints(guesserId, POINTS_GUESSED_GUESSER);
        this.turnScore += POINTS_GUESSED_DESCRIBER;
        this.turnGuessedCount += 1;
        this.explainedCounts.set(describerId, (this.explainedCounts.get(describerId) ?? 0) + 1);
        this.guessedCounts.set(guesserId, (this.guessedCounts.get(guesserId) ?? 0) + 1);
        this.turnCards.push({
            word: this.currentCard.word,
            outcome: 'GUESSED',
            guesserName: guesser.name,
            describerDelta: POINTS_GUESSED_DESCRIBER,
        });
        this.lastEventText = `✅ „${this.currentCard.word}“ erraten von ${guesser.name} (+${POINTS_GUESSED_DESCRIBER} Pkt. für beide)`;
        this.currentCard = this.drawNextCard();
        this.liveGuesses = [];
        this.ctx.broadcastState();
        return { ok: true };
    }
    handleSkipCard(playerId) {
        if (this.phase !== 'PLAYING' || !this.currentCard) {
            return { ok: false, error: 'Der Zug ist nicht aktiv.' };
        }
        const describerId = this.getDescriberId();
        if (playerId !== describerId) {
            return { ok: false, error: 'Nur der Erklärer darf Karten überspringen.' };
        }
        this.applyPoints(describerId, POINTS_SKIP_PENALTY);
        this.turnScore += POINTS_SKIP_PENALTY;
        this.turnSkippedCount += 1;
        this.turnCards.push({
            word: this.currentCard.word,
            outcome: 'SKIPPED',
            guesserName: null,
            describerDelta: POINTS_SKIP_PENALTY,
        });
        this.lastEventText = `⏭️ Karte übersprungen (${POINTS_SKIP_PENALTY} Pkt.)`;
        this.currentCard = this.drawNextCard();
        this.liveGuesses = [];
        this.ctx.broadcastState();
        return { ok: true };
    }
    handleReportTabu(playerId) {
        if (this.phase !== 'PLAYING' || !this.currentCard) {
            return { ok: false, error: 'Der Zug ist nicht aktiv.' };
        }
        if (playerId !== this.getWatchdogId()) {
            return { ok: false, error: 'Nur der Wächter darf einen Tabu-Verstoß melden.' };
        }
        const describerId = this.getDescriberId();
        this.applyPoints(describerId, POINTS_TABU_PENALTY);
        this.turnScore += POINTS_TABU_PENALTY;
        this.turnTabuCount += 1;
        this.turnCards.push({
            word: this.currentCard.word,
            outcome: 'TABU',
            guesserName: null,
            describerDelta: POINTS_TABU_PENALTY,
        });
        this.lastEventText = `🚨 TABU-Verstoß bei „${this.currentCard.word}“ (${POINTS_TABU_PENALTY} Pkt.)!`;
        this.currentCard = this.drawNextCard();
        this.liveGuesses = [];
        this.ctx.broadcastState();
        return { ok: true };
    }
    handleSubmitGuess(playerId, payload) {
        if (this.phase !== 'PLAYING') {
            return { ok: false, error: 'Aktuell können keine Tipps gesendet werden.' };
        }
        if (this.getRoleFor(playerId) !== 'guesser') {
            return { ok: false, error: 'Nur Rater dürfen Tipps in den Live-Feed schreiben.' };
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
    finishTurn() {
        this.clearTimer();
        if (this.currentCard) {
            this.turnCards.push({
                word: this.currentCard.word,
                outcome: 'EXPIRED',
                guesserName: null,
                describerDelta: 0,
            });
        }
        this.phase = 'TURN_END';
        this.endsAt = null;
        this.currentCard = null;
        this.ctx.broadcastState();
    }
    handleNextTurn(playerId) {
        if (this.phase !== 'TURN_END') {
            return { ok: false, error: 'Aktuell ist kein Zugwechsel möglich.' };
        }
        const isHost = playerId === this.ctx.getHostId();
        const isDescriber = playerId === this.getDescriberId();
        if (!isHost && !isDescriber) {
            return {
                ok: false,
                error: 'Nur der Host oder der Erklärer kann zum nächsten Spieler wechseln.',
            };
        }
        if (this.turnIndex + 1 < this.turnOrder.length) {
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
exports.TabuGame = TabuGame;
