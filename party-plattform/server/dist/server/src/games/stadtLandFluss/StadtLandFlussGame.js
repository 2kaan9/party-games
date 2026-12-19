"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StadtLandFlussGame = void 0;
const stadtLandFluss_normal_json_1 = __importDefault(require("../../data/stadtLandFluss_normal.json"));
const stadtLandFluss_anime_json_1 = __importDefault(require("../../data/stadtLandFluss_anime.json"));
// Faire Buchstabenauswahl (ohne Q, X, Y, ß)
const ALLOWED_LETTERS = [
    'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L',
    'M', 'N', 'O', 'P', 'R', 'S', 'T', 'U', 'V', 'W', 'Z',
];
const CATEGORIES_PER_ROUND = 5;
const STOP_GRACE_MS = 10 * 1000;
const POINTS_SOLE = 200;
const POINTS_UNIQUE = 100;
const POINTS_DUPLICATE = 50;
function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
function sanitizeAnswer(raw) {
    if (typeof raw !== 'string')
        return '';
    return raw.trim().replace(/\s+/g, ' ').slice(0, 60);
}
function normalizeForDuplicate(text) {
    return text.trim().toLowerCase().replace(/\s+/g, ' ');
}
function hasValidStartingLetter(text, expectedLetter) {
    const cleaned = text.trim();
    if (!cleaned)
        return false;
    return cleaned.charAt(0).toUpperCase() === expectedLetter.toUpperCase();
}
class StadtLandFlussGame {
    ctx;
    id = 'stadt-land-fluss';
    settings;
    letterDeck = [];
    categoryDeck = [];
    categoryCursor = 0;
    roundIndex = 0; // 0-basiert
    phase = 'FILL';
    currentLetter = 'A';
    currentCategories = [];
    endsAt = null;
    phaseTimer = null;
    stoppedByPlayerId = null;
    // Strikt serverseitige Antworten & Vetos
    answers = new Map(); // playerId -> 5 Antworten
    submittedIds = new Set();
    // Key: `${categoryIndex}:${targetPlayerId}` -> Set<voterPlayerId>
    vetoes = new Map();
    // Gesammelte Match-Statistiken (erst beim Bestätigen von REVIEW gutgeschrieben)
    roundDeltas = new Map();
    matchScores = new Map();
    validCounts = new Map();
    uniqueCounts = new Map();
    constructor(ctx, settings) {
        this.ctx = ctx;
        const rawRounds = Number(settings?.rounds ?? 5);
        const rounds = [3, 5, 8].includes(rawRounds)
            ? rawRounds
            : 5;
        const rawSeconds = Number(settings?.roundSeconds ?? 60);
        const roundSeconds = [45, 60, 90].includes(rawSeconds)
            ? rawSeconds
            : 60;
        this.settings = {
            theme: settings?.theme ?? 'normal',
            rounds,
            roundSeconds,
        };
    }
    start() {
        this.startMatch();
    }
    destroy() {
        this.clearTimer();
    }
    handleAction(playerId, actionType, payload) {
        switch (actionType) {
            case 'sync_draft':
                return this.handleSyncDraft(playerId, payload);
            case 'submit_answers':
                return this.handleSubmitAnswers(playerId, payload);
            case 'toggle_veto':
                return this.handleToggleVeto(playerId, payload);
            case 'confirm_review':
                return this.handleConfirmReview(playerId);
            case 'play_again':
                return this.handlePlayAgain(playerId);
            default:
                return { ok: false, error: 'Unbekannte Spielaktion.' };
        }
    }
    // =========================================================================
    // ANTI-CHEAT:
    // - In FILL sieht jeder Spieler strikt NUR myAnswers (eigene Eingaben).
    // - reviewCategories bleibt während FILL leer ([]).
    // - Alle Punkte & Veto-Schwellen werden ausschließlich serverseitig berechnet.
    // =========================================================================
    getClientState(playerId) {
        const players = this.ctx.getPlayers();
        const playerNameById = new Map(players.map((p) => [p.id, p.name]));
        const myAnswers = this.answers.get(playerId) ?? Array(CATEGORIES_PER_ROUND).fill('');
        const reviewCategories = this.phase === 'REVIEW' ? this.computeReviewCategories() : [];
        // Live-Vorschau der Rundenpunkte während REVIEW (noch nicht festgeschrieben)
        const previewDeltas = new Map();
        if (this.phase === 'REVIEW') {
            for (const cat of reviewCategories) {
                for (const cell of cat.cells) {
                    previewDeltas.set(cell.playerId, (previewDeltas.get(cell.playerId) ?? 0) + cell.points);
                }
            }
        }
        const leaderboard = players
            .map((p) => {
            const delta = this.phase === 'REVIEW'
                ? previewDeltas.get(p.id) ?? 0
                : this.roundDeltas.get(p.id) ?? 0;
            const baseScore = this.matchScores.get(p.id) ?? 0;
            return {
                playerId: p.id,
                name: p.name,
                roundDelta: delta,
                matchScore: this.phase === 'REVIEW' ? baseScore + delta : baseScore,
                validCount: this.validCounts.get(p.id) ?? 0,
                uniqueCount: this.uniqueCounts.get(p.id) ?? 0,
            };
        })
            .sort((a, b) => {
            if (b.matchScore !== a.matchScore)
                return b.matchScore - a.matchScore;
            return b.uniqueCount - a.uniqueCount;
        });
        return {
            phase: this.phase,
            round: Math.min(this.roundIndex + 1, this.settings.rounds),
            totalRounds: this.settings.rounds,
            settings: this.settings,
            letter: this.currentLetter,
            categories: this.currentCategories,
            roundDurationMs: this.settings.roundSeconds * 1000,
            endsAt: this.endsAt,
            stoppedByName: this.stoppedByPlayerId
                ? playerNameById.get(this.stoppedByPlayerId) ?? 'Ein Spieler'
                : null,
            hasSubmitted: this.submittedIds.has(playerId),
            submittedPlayerIds: Array.from(this.submittedIds),
            myAnswers: [...myAnswers],
            reviewCategories,
            leaderboard: this.phase === 'REVIEW' || this.phase === 'RESULT' ? leaderboard : [],
        };
    }
    buildCategoryDeck() {
        const normalPool = stadtLandFluss_normal_json_1.default;
        const animePool = stadtLandFluss_anime_json_1.default;
        if (this.settings.theme === 'normal')
            return shuffle(normalPool);
        if (this.settings.theme === 'anime')
            return shuffle(animePool);
        return shuffle([...normalPool, ...animePool]);
    }
    drawRoundCategories() {
        const picked = [];
        for (let i = 0; i < CATEGORIES_PER_ROUND; i++) {
            if (this.categoryCursor >= this.categoryDeck.length) {
                this.categoryDeck = this.buildCategoryDeck();
                this.categoryCursor = 0;
            }
            picked.push(this.categoryDeck[this.categoryCursor].name);
            this.categoryCursor += 1;
        }
        return picked;
    }
    startMatch() {
        this.clearTimer();
        this.letterDeck = shuffle(ALLOWED_LETTERS).slice(0, this.settings.rounds);
        this.categoryDeck = this.buildCategoryDeck();
        this.categoryCursor = 0;
        this.roundIndex = 0;
        this.matchScores.clear();
        this.validCounts.clear();
        this.uniqueCounts.clear();
        this.roundDeltas.clear();
        for (const p of this.ctx.getPlayers()) {
            this.matchScores.set(p.id, 0);
            this.validCounts.set(p.id, 0);
            this.uniqueCounts.set(p.id, 0);
            this.roundDeltas.set(p.id, 0);
        }
        this.startRound();
    }
    startRound() {
        this.clearTimer();
        this.phase = 'FILL';
        this.currentLetter = this.letterDeck[this.roundIndex] ?? 'A';
        this.currentCategories = this.drawRoundCategories();
        this.stoppedByPlayerId = null;
        this.answers.clear();
        this.submittedIds.clear();
        this.vetoes.clear();
        this.roundDeltas.clear();
        for (const p of this.ctx.getPlayers()) {
            if (!this.matchScores.has(p.id))
                this.matchScores.set(p.id, 0);
            if (!this.validCounts.has(p.id))
                this.validCounts.set(p.id, 0);
            if (!this.uniqueCounts.has(p.id))
                this.uniqueCounts.set(p.id, 0);
            this.roundDeltas.set(p.id, 0);
            this.answers.set(p.id, Array(CATEGORIES_PER_ROUND).fill(''));
        }
        const durationMs = this.settings.roundSeconds * 1000;
        this.endsAt = Date.now() + durationMs;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            if (this.phase === 'FILL') {
                this.transitionToReview();
            }
        }, durationMs);
        this.ctx.broadcastState();
    }
    extractAnswersArray(payload) {
        if (typeof payload !== 'object' ||
            payload === null ||
            !('answers' in payload) ||
            !Array.isArray(payload.answers)) {
            return null;
        }
        const rawArr = payload.answers;
        return Array.from({ length: CATEGORIES_PER_ROUND }, (_, i) => sanitizeAnswer(rawArr[i]));
    }
    // Speichert laufende Eingaben geheim auf dem Server (damit bei Timer-Ende nichts verloren geht)
    handleSyncDraft(playerId, payload) {
        if (this.phase !== 'FILL' || this.submittedIds.has(playerId)) {
            return { ok: true };
        }
        const cleaned = this.extractAnswersArray(payload);
        if (!cleaned) {
            return { ok: false, error: 'Ungültiges Antwortformat.' };
        }
        this.answers.set(playerId, cleaned);
        return { ok: true };
    }
    handleSubmitAnswers(playerId, payload) {
        if (this.phase !== 'FILL') {
            return { ok: false, error: 'Die Ausfüllphase ist bereits vorbei.' };
        }
        if (this.submittedIds.has(playerId)) {
            return { ok: false, error: 'Du hast deine Antworten bereits abgegeben.' };
        }
        const cleaned = this.extractAnswersArray(payload);
        if (!cleaned) {
            return { ok: false, error: 'Ungültiges Antwortformat.' };
        }
        const wantsStop = typeof payload === 'object' &&
            payload !== null &&
            'triggerStop' in payload &&
            Boolean(payload.triggerStop);
        // Vor einem STOPP darf nur abgeben, wer alle 5 Felder ausgefüllt hat
        const allFilled = cleaned.every((entry) => entry.length > 0);
        if (!this.stoppedByPlayerId && !allFilled) {
            return {
                ok: false,
                error: 'Bitte fülle erst alle 5 Kategorien aus, um „STOPP! Abgeben“ auszulösen.',
            };
        }
        this.answers.set(playerId, cleaned);
        this.submittedIds.add(playerId);
        const connectedIds = this.ctx
            .getPlayers()
            .filter((p) => p.connected)
            .map((p) => p.id);
        const allSubmitted = connectedIds.length > 0 &&
            connectedIds.every((id) => this.submittedIds.has(id));
        if (allSubmitted) {
            this.transitionToReview();
            return { ok: true };
        }
        // Erster Spieler drückt STOPP! -> Timer springt auf max. 10 Sekunden
        if (!this.stoppedByPlayerId && (wantsStop || allFilled)) {
            this.stoppedByPlayerId = playerId;
            const now = Date.now();
            const remainingMs = this.endsAt ? Math.max(0, this.endsAt - now) : 0;
            if (remainingMs > STOP_GRACE_MS) {
                this.clearTimer();
                this.endsAt = now + STOP_GRACE_MS;
                this.phaseTimer = this.ctx.scheduleTimer(() => {
                    if (this.phase === 'FILL') {
                        this.transitionToReview();
                    }
                }, STOP_GRACE_MS);
            }
        }
        this.ctx.broadcastState();
        return { ok: true };
    }
    transitionToReview() {
        this.clearTimer();
        this.phase = 'REVIEW';
        this.endsAt = null;
        this.vetoes.clear();
        this.ctx.broadcastState();
    }
    handleToggleVeto(playerId, payload) {
        if (this.phase !== 'REVIEW') {
            return { ok: false, error: 'Vetos sind nur in der Auswertungsphase möglich.' };
        }
        const categoryIndex = typeof payload === 'object' &&
            payload !== null &&
            'categoryIndex' in payload &&
            typeof payload.categoryIndex === 'number'
            ? payload.categoryIndex
            : -1;
        const targetPlayerId = typeof payload === 'object' &&
            payload !== null &&
            'targetPlayerId' in payload &&
            typeof payload.targetPlayerId === 'string'
            ? payload.targetPlayerId
            : '';
        if (!Number.isInteger(categoryIndex) ||
            categoryIndex < 0 ||
            categoryIndex >= CATEGORIES_PER_ROUND) {
            return { ok: false, error: 'Ungültige Kategorie.' };
        }
        if (!targetPlayerId || targetPlayerId === playerId) {
            return { ok: false, error: 'Du kannst kein Veto gegen deine eigene Antwort einlegen.' };
        }
        const targetAnswers = this.answers.get(targetPlayerId);
        const rawText = targetAnswers?.[categoryIndex] ?? '';
        if (!rawText || !hasValidStartingLetter(rawText, this.currentLetter)) {
            return { ok: false, error: 'Diese Antwort ist bereits automatisch ungültig.' };
        }
        const key = `${categoryIndex}:${targetPlayerId}`;
        let voters = this.vetoes.get(key);
        if (!voters) {
            voters = new Set();
            this.vetoes.set(key, voters);
        }
        if (voters.has(playerId)) {
            voters.delete(playerId);
        }
        else {
            voters.add(playerId);
        }
        this.ctx.broadcastState();
        return { ok: true };
    }
    // Serverseitige Berechnung aller Kategorien, Vetos & Punkte (200 / 100 / 50 / 0)
    computeReviewCategories() {
        const players = this.ctx.getPlayers();
        const totalPlayers = players.length;
        const otherPlayersCount = Math.max(1, totalPlayers - 1);
        const vetoThreshold = Math.floor(otherPlayersCount / 2) + 1;
        return this.currentCategories.map((categoryName, categoryIndex) => {
            // Schritt 1: Rohdaten, Format-Check & Veto-Status ermitteln
            const preliminary = players.map((p) => {
                const rawText = (this.answers.get(p.id)?.[categoryIndex] ?? '').trim();
                let invalidReason = null;
                if (rawText.length === 0) {
                    invalidReason = 'EMPTY';
                }
                else if (!hasValidStartingLetter(rawText, this.currentLetter)) {
                    invalidReason = 'WRONG_LETTER';
                }
                const autoInvalid = invalidReason !== null;
                const key = `${categoryIndex}:${p.id}`;
                const vetoVoterIds = autoInvalid
                    ? []
                    : Array.from(this.vetoes.get(key) ?? []);
                // > 50 % der anderen Spieler -> Veto greift
                const isVetoed = !autoInvalid && vetoVoterIds.length * 2 > otherPlayersCount;
                return {
                    playerId: p.id,
                    playerName: p.name,
                    rawText,
                    normalized: normalizeForDuplicate(rawText),
                    autoInvalid,
                    invalidReason,
                    vetoVoterIds,
                    isVetoed,
                };
            });
            // Schritt 2: Nur gültige Antworten für 200 / 100 / 50 auszählen
            const validEntries = preliminary.filter((item) => !item.autoInvalid && !item.isVetoed);
            const validTotal = validEntries.length;
            const freq = new Map();
            for (const item of validEntries) {
                freq.set(item.normalized, (freq.get(item.normalized) ?? 0) + 1);
            }
            const cells = preliminary.map((item) => {
                let points = 0;
                let scoreReason = 'EMPTY';
                if (item.invalidReason === 'EMPTY') {
                    points = 0;
                    scoreReason = 'EMPTY';
                }
                else if (item.invalidReason === 'WRONG_LETTER') {
                    points = 0;
                    scoreReason = 'WRONG_LETTER';
                }
                else if (item.isVetoed) {
                    points = 0;
                    scoreReason = 'VETOED';
                }
                else if (validTotal === 1) {
                    points = POINTS_SOLE;
                    scoreReason = 'SOLE';
                }
                else if ((freq.get(item.normalized) ?? 0) === 1) {
                    points = POINTS_UNIQUE;
                    scoreReason = 'UNIQUE';
                }
                else {
                    points = POINTS_DUPLICATE;
                    scoreReason = 'DUPLICATE';
                }
                return {
                    playerId: item.playerId,
                    playerName: item.playerName,
                    rawText: item.rawText,
                    autoInvalid: item.autoInvalid,
                    invalidReason: item.invalidReason,
                    vetoVoterIds: item.vetoVoterIds,
                    vetoThreshold,
                    isVetoed: item.isVetoed,
                    points,
                    scoreReason,
                };
            });
            return {
                categoryIndex,
                categoryName,
                cells,
            };
        });
    }
    handleConfirmReview(playerId) {
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host kann die Runde abschließen.' };
        }
        if (this.phase !== 'REVIEW') {
            return { ok: false, error: 'Aktuell ist keine Auswertung aktiv.' };
        }
        // Endgültige Punkte & Statistiken für diese Runde verbuchen
        const evaluated = this.computeReviewCategories();
        const players = this.ctx.getPlayers();
        for (const p of players) {
            this.roundDeltas.set(p.id, 0);
        }
        for (const cat of evaluated) {
            for (const cell of cat.cells) {
                if (cell.points > 0) {
                    this.roundDeltas.set(cell.playerId, (this.roundDeltas.get(cell.playerId) ?? 0) + cell.points);
                    this.matchScores.set(cell.playerId, (this.matchScores.get(cell.playerId) ?? 0) + cell.points);
                    this.validCounts.set(cell.playerId, (this.validCounts.get(cell.playerId) ?? 0) + 1);
                    if (cell.scoreReason === 'SOLE' || cell.scoreReason === 'UNIQUE') {
                        this.uniqueCounts.set(cell.playerId, (this.uniqueCounts.get(cell.playerId) ?? 0) + 1);
                    }
                    this.ctx.addScore(cell.playerId, cell.points);
                }
            }
        }
        if (this.roundIndex + 1 < this.settings.rounds) {
            this.roundIndex += 1;
            this.startRound();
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
exports.StadtLandFlussGame = StadtLandFlussGame;
