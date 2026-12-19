"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WavelengthGame = void 0;
const wavelength_normal_json_1 = __importDefault(require("../../data/wavelength_normal.json"));
const wavelength_anime_json_1 = __importDefault(require("../../data/wavelength_anime.json"));
const GUESS_DURATION_MS = 60 * 1000;
const POINTS_BULLSEYE = 1000; // diff <= 4
const POINTS_CLOSE = 700; // diff <= 10
const POINTS_NEAR = 400; // diff <= 18
const CLUE_GIVER_BONUS_PER_HIT = 250;
const CLUE_GIVER_BONUS_CAP = 1000;
function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
function scoreForDiff(diff) {
    if (diff <= 4)
        return POINTS_BULLSEYE;
    if (diff <= 10)
        return POINTS_CLOSE;
    if (diff <= 18)
        return POINTS_NEAR;
    return 0;
}
class WavelengthGame {
    ctx;
    id = 'wavelength';
    settings;
    pairDeck = [];
    deckCursor = 0;
    phase = 'CLUE';
    round = 0; // 1-basiert nach startRound()
    endsAt = null;
    phaseTimer = null;
    // Rotation der Hinweisgeber (reihum)
    clueGiverOrder = [];
    clueGiverCursor = 0;
    // Strikt serverseitige Geheimnisse
    currentPair = {
        id: '',
        theme: 'normal',
        left: '',
        right: '',
        points: 400,
    };
    target = 50;
    clueGiverId = '';
    clueText = null;
    // Tipps der Rate-Spieler
    guesses = new Map(); // playerId -> 0..100
    revealResults = [];
    clueGiverBonus = 0;
    roundDeltas = new Map();
    matchScores = new Map();
    constructor(ctx, settings) {
        this.ctx = ctx;
        const rawRounds = Number(settings?.rounds ?? 6);
        const clampedRounds = Math.min(16, Math.max(2, Math.round(rawRounds) || 6));
        this.settings = {
            theme: settings?.theme ?? 'normal',
            rounds: clampedRounds,
        };
    }
    start() {
        this.pairDeck = this.buildDeck();
        this.deckCursor = 0;
        this.round = 0;
        const players = this.ctx.getPlayers();
        const connected = players.filter((p) => p.connected);
        const activePool = connected.length >= 2 ? connected : players;
        this.clueGiverOrder = shuffle(activePool.map((p) => p.id));
        this.clueGiverCursor = 0;
        for (const p of players) {
            this.matchScores.set(p.id, 0);
        }
        this.startRound();
    }
    destroy() {
        this.clearTimer();
    }
    handleAction(playerId, actionType, payload) {
        switch (actionType) {
            case 'start_guessing':
                return this.handleStartGuessing(playerId, payload);
            case 'submit_guess':
                return this.handleSubmitGuess(playerId, payload);
            case 'force_reveal':
                return this.handleForceReveal(playerId);
            case 'next_round':
                return this.handleNextRound(playerId);
            default:
                return { ok: false, error: 'Unbekannte Spielaktion.' };
        }
    }
    // =========================================================================
    // ANTI-CHEAT: Individuell gefilterter Client-State pro Socket
    // - target wird in CLUE & GUESS ausschließlich an den Hinweisgeber gesendet!
    // - Alle anderen Spieler bekommen target: null bis REVEAL / FINISHED.
    // - Fremde Tipps werden ebenfalls erst in REVEAL aufgedeckt.
    // =========================================================================
    getClientState(playerId) {
        const players = this.ctx.getPlayers();
        const playerNameById = new Map(players.map((p) => [p.id, p.name]));
        const isClueGiver = playerId === this.clueGiverId;
        const isRevealOrFinished = this.phase === 'REVEAL' || this.phase === 'FINISHED';
        const visibleTarget = isClueGiver || isRevealOrFinished ? this.target : null;
        const expectedGuesserIds = players
            .filter((p) => p.id !== this.clueGiverId)
            .map((p) => p.id);
        let roundSummary = [];
        if (isRevealOrFinished) {
            roundSummary = players
                .map((p) => ({
                playerId: p.id,
                name: p.name,
                roundDelta: this.roundDeltas.get(p.id) ?? 0,
                matchScore: this.matchScores.get(p.id) ?? 0,
            }))
                .sort((a, b) => b.matchScore - a.matchScore);
        }
        return {
            phase: this.phase,
            round: this.round,
            totalRounds: this.settings.rounds,
            settings: this.settings,
            leftLabel: this.currentPair.left,
            rightLabel: this.currentPair.right,
            clueGiverId: this.clueGiverId,
            clueGiverName: playerNameById.get(this.clueGiverId) ?? 'Unbekannt',
            isClueGiver,
            clueText: this.clueText,
            target: visibleTarget,
            endsAt: this.endsAt,
            hasGuessed: this.guesses.has(playerId),
            myGuess: this.guesses.get(playerId) ?? null,
            guessedPlayerIds: Array.from(this.guesses.keys()),
            expectedGuesserIds,
            guesses: isRevealOrFinished ? this.revealResults : [],
            clueGiverBonus: isRevealOrFinished ? this.clueGiverBonus : 0,
            roundSummary,
        };
    }
    buildDeck() {
        const normalPool = wavelength_normal_json_1.default;
        const animePool = wavelength_anime_json_1.default;
        if (this.settings.theme === 'normal')
            return shuffle(normalPool);
        if (this.settings.theme === 'anime')
            return shuffle(animePool);
        return shuffle([...normalPool, ...animePool]);
    }
    drawNextPair() {
        if (this.deckCursor >= this.pairDeck.length) {
            this.pairDeck = this.buildDeck();
            this.deckCursor = 0;
        }
        const entry = this.pairDeck[this.deckCursor];
        this.deckCursor += 1;
        return entry;
    }
    pickNextClueGiver() {
        const players = this.ctx.getPlayers();
        const validIds = new Set(players.map((p) => p.id));
        // Liste bereinigen, falls jemand den Raum verlassen hat
        this.clueGiverOrder = this.clueGiverOrder.filter((id) => validIds.has(id));
        for (const p of players) {
            if (!this.clueGiverOrder.includes(p.id)) {
                this.clueGiverOrder.push(p.id);
            }
        }
        if (this.clueGiverOrder.length === 0) {
            return players[0]?.id ?? '';
        }
        // Bevorzugt verbundenen Spieler in der Reihenfolge wählen
        for (let offset = 0; offset < this.clueGiverOrder.length; offset++) {
            const idx = (this.clueGiverCursor + offset) % this.clueGiverOrder.length;
            const candidateId = this.clueGiverOrder[idx];
            const player = players.find((p) => p.id === candidateId);
            if (player?.connected) {
                this.clueGiverCursor = (idx + 1) % this.clueGiverOrder.length;
                return candidateId;
            }
        }
        const fallback = this.clueGiverOrder[this.clueGiverCursor % this.clueGiverOrder.length];
        this.clueGiverCursor =
            (this.clueGiverCursor + 1) % this.clueGiverOrder.length;
        return fallback;
    }
    startRound() {
        this.clearTimer();
        this.round += 1;
        this.phase = 'CLUE';
        this.endsAt = null;
        this.clueText = null;
        this.guesses.clear();
        this.revealResults = [];
        this.clueGiverBonus = 0;
        this.roundDeltas.clear();
        for (const p of this.ctx.getPlayers()) {
            if (!this.matchScores.has(p.id)) {
                this.matchScores.set(p.id, 0);
            }
        }
        this.currentPair = this.drawNextPair();
        this.clueGiverId = this.pickNextClueGiver();
        // Zufällige Zielzahl zwischen 0 und 100 (inklusive)
        this.target = Math.floor(Math.random() * 101);
        this.ctx.broadcastState();
    }
    handleStartGuessing(playerId, payload) {
        if (this.phase !== 'CLUE') {
            return { ok: false, error: 'Die Hinweisphase ist bereits beendet.' };
        }
        const isClueGiver = playerId === this.clueGiverId;
        const isHost = playerId === this.ctx.getHostId();
        if (!isClueGiver && !isHost) {
            return {
                ok: false,
                error: 'Nur der Hinweisgeber oder der Host kann das Raten starten.',
            };
        }
        const rawClue = typeof payload === 'object' &&
            payload !== null &&
            'clueText' in payload &&
            typeof payload.clueText === 'string'
            ? payload.clueText
            : '';
        const cleaned = rawClue.trim().replace(/\s+/g, ' ').slice(0, 60);
        this.clueText = cleaned.length > 0 ? cleaned : null;
        this.phase = 'GUESS';
        this.guesses.clear();
        this.endsAt = Date.now() + GUESS_DURATION_MS;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            if (this.phase === 'GUESS') {
                this.transitionToReveal();
            }
        }, GUESS_DURATION_MS);
        this.ctx.broadcastState();
        return { ok: true };
    }
    handleSubmitGuess(playerId, payload) {
        if (this.phase !== 'GUESS') {
            return { ok: false, error: 'Aktuell kann kein Tipp abgegeben werden.' };
        }
        if (playerId === this.clueGiverId) {
            return {
                ok: false,
                error: 'Als Hinweisgeber darfst du in dieser Runde nicht mitraten.',
            };
        }
        if (this.guesses.has(playerId)) {
            return { ok: false, error: 'Du hast deinen Tipp bereits eingeloggt.' };
        }
        const rawValue = typeof payload === 'object' &&
            payload !== null &&
            'value' in payload &&
            typeof payload.value === 'number'
            ? payload.value
            : NaN;
        if (!Number.isFinite(rawValue) || rawValue < 0 || rawValue > 100) {
            return { ok: false, error: 'Bitte wähle einen Wert zwischen 0 und 100.' };
        }
        const clamped = Math.round(rawValue);
        this.guesses.set(playerId, clamped);
        const connectedGuesserIds = this.ctx
            .getPlayers()
            .filter((p) => p.connected && p.id !== this.clueGiverId)
            .map((p) => p.id);
        const allGuessed = connectedGuesserIds.length > 0 &&
            connectedGuesserIds.every((id) => this.guesses.has(id));
        if (allGuessed) {
            this.transitionToReveal();
        }
        else {
            this.ctx.broadcastState();
        }
        return { ok: true };
    }
    handleForceReveal(playerId) {
        if (this.phase !== 'GUESS') {
            return { ok: false, error: 'Aktuell ist kein vorzeitiges Auflösen möglich.' };
        }
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host kann vorzeitig auflösen.' };
        }
        this.transitionToReveal();
        return { ok: true };
    }
    transitionToReveal() {
        this.clearTimer();
        this.phase = 'REVEAL';
        this.endsAt = null;
        const players = this.ctx.getPlayers();
        const playerNameById = new Map(players.map((p) => [p.id, p.name]));
        for (const p of players) {
            this.roundDeltas.set(p.id, 0);
        }
        const award = (targetId, pts) => {
            if (pts <= 0)
                return;
            this.roundDeltas.set(targetId, (this.roundDeltas.get(targetId) ?? 0) + pts);
            this.matchScores.set(targetId, (this.matchScores.get(targetId) ?? 0) + pts);
            this.ctx.addScore(targetId, pts);
        };
        const results = [];
        let qualifyingHits = 0;
        for (const [guesserId, guessValue] of this.guesses.entries()) {
            const diff = Math.abs(guessValue - this.target);
            const pts = scoreForDiff(diff);
            if (pts >= POINTS_NEAR) {
                qualifyingHits += 1;
            }
            award(guesserId, pts);
            results.push({
                playerId: guesserId,
                playerName: playerNameById.get(guesserId) ?? 'Unbekannt',
                guess: guessValue,
                diff,
                points: pts,
            });
        }
        results.sort((a, b) => a.diff - b.diff);
        this.revealResults = results;
        // Hinweisgeber-Bonus: +250 Pkt pro Spieler mit mind. 400 Pkt, gedeckelt auf +1000 Pkt
        this.clueGiverBonus = Math.min(CLUE_GIVER_BONUS_CAP, qualifyingHits * CLUE_GIVER_BONUS_PER_HIT);
        award(this.clueGiverId, this.clueGiverBonus);
        this.ctx.broadcastState();
    }
    handleNextRound(playerId) {
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host kann weiterklicken.' };
        }
        if (this.phase !== 'REVEAL') {
            return { ok: false, error: 'Aktuell ist kein Rundenwechsel möglich.' };
        }
        if (this.round < this.settings.rounds) {
            this.startRound();
        }
        else {
            this.phase = 'FINISHED';
            this.endsAt = null;
            this.ctx.broadcastState();
        }
        return { ok: true };
    }
    clearTimer() {
        if (this.phaseTimer) {
            this.ctx.cancelTimer(this.phaseTimer);
            this.phaseTimer = null;
        }
    }
}
exports.WavelengthGame = WavelengthGame;
