"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BluffPoolGame = void 0;
const bluffPoolQuestions_json_1 = __importDefault(require("../../data/bluffPoolQuestions.json"));
const TOTAL_ROUNDS = 5;
const SUBMIT_DURATION_MS = 60 * 1000;
const VOTE_DURATION_MS = 35 * 1000;
const POINTS_CORRECT_GUESS = 1000;
const POINTS_PER_FOOLED_PLAYER = 500;
function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
function normalizeText(text) {
    return text
        .trim()
        .toLowerCase()
        .replace(/[.,!?;:"'„“()]/g, '')
        .replace(/\s+/g, ' ');
}
class BluffPoolGame {
    ctx;
    id = 'bluff-pool';
    phase = 'SUBMIT';
    questions = [];
    roundIndex = 0; // 0-basiert
    endsAt = null;
    phaseTimer = null;
    // Geheime Runden-Daten (bleiben strikt auf dem Server)
    submissions = new Map(); // playerId -> text
    options = [];
    votes = new Map(); // playerId -> optionId
    roundDeltas = new Map();
    matchScores = new Map();
    constructor(ctx) {
        this.ctx = ctx;
    }
    start() {
        const pool = bluffPoolQuestions_json_1.default;
        this.questions = shuffle(pool).slice(0, Math.min(TOTAL_ROUNDS, pool.length));
        this.roundIndex = 0;
        for (const p of this.ctx.getPlayers()) {
            this.matchScores.set(p.id, 0);
        }
        this.startRound();
    }
    destroy() {
        this.clearTimer();
    }
    handleAction(playerId, actionType, payload) {
        switch (actionType) {
            case 'submit_lie':
                return this.handleSubmitLie(playerId, payload);
            case 'submit_vote':
                return this.handleSubmitVote(playerId, payload);
            case 'next_round':
                return this.handleNextRound(playerId);
            default:
                return { ok: false, error: 'Unbekannte Spielaktion.' };
        }
    }
    // =========================================================================
    // ANTI-CHEAT: Filtert den Zustand exakt für den anfragenden Spieler
    // =========================================================================
    getClientState(playerId) {
        const currentQuestion = this.questions[this.roundIndex];
        const players = this.ctx.getPlayers();
        const playerNameById = new Map(players.map((p) => [p.id, p.name]));
        let voteOptions = [];
        let revealOptions = [];
        let roundSummary = [];
        if (this.phase === 'VOTE') {
            // WICHTIG: Kein isCorrect und keine fremden authorIds mitschicken!
            voteOptions = this.options.map((opt) => ({
                id: opt.id,
                text: opt.text,
                isOwn: opt.authorIds.includes(playerId),
            }));
        }
        if (this.phase === 'REVEAL' || this.phase === 'FINISHED') {
            revealOptions = this.options.map((opt) => {
                const voterNames = [];
                for (const [voterId, votedOptId] of this.votes.entries()) {
                    if (votedOptId === opt.id) {
                        voterNames.push(playerNameById.get(voterId) ?? 'Unbekannt');
                    }
                }
                return {
                    id: opt.id,
                    text: opt.text,
                    isCorrect: opt.isCorrect,
                    authorNames: opt.authorIds.map((id) => playerNameById.get(id) ?? 'Unbekannt'),
                    voterNames,
                };
            });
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
            round: this.roundIndex + 1,
            totalRounds: this.questions.length,
            prompt: currentQuestion ? currentQuestion.prompt : '',
            endsAt: this.endsAt,
            hasSubmitted: this.submissions.has(playerId),
            submittedPlayerIds: Array.from(this.submissions.keys()),
            hasVoted: this.votes.has(playerId),
            votedPlayerIds: Array.from(this.votes.keys()),
            myVoteOptionId: this.votes.get(playerId) ?? null,
            voteOptions,
            revealOptions,
            roundSummary,
        };
    }
    startRound() {
        this.clearTimer();
        this.phase = 'SUBMIT';
        this.submissions.clear();
        this.options = [];
        this.votes.clear();
        this.roundDeltas.clear();
        this.endsAt = Date.now() + SUBMIT_DURATION_MS;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            this.transitionToVote();
        }, SUBMIT_DURATION_MS);
        this.ctx.broadcastState();
    }
    handleSubmitLie(playerId, payload) {
        if (this.phase !== 'SUBMIT') {
            return { ok: false, error: 'Die Eingabephase ist bereits vorbei.' };
        }
        if (this.submissions.has(playerId)) {
            return { ok: false, error: 'Du hast bereits eine Antwort abgegeben.' };
        }
        const rawText = typeof payload === 'object' &&
            payload !== null &&
            'text' in payload &&
            typeof payload.text === 'string'
            ? payload.text
            : '';
        const cleanText = rawText.trim().replace(/\s+/g, ' ').slice(0, 80);
        if (cleanText.length < 1) {
            return { ok: false, error: 'Bitte gib eine Antwort ein.' };
        }
        // Prüfen, ob der Spieler aus Versehen die echte Antwort erraten hat
        const question = this.questions[this.roundIndex];
        const normalizedInput = normalizeText(cleanText);
        const forbidden = [
            normalizeText(question.answer),
            ...(question.aliases ?? []).map(normalizeText),
        ];
        if (forbidden.includes(normalizedInput)) {
            return {
                ok: false,
                error: 'Treffer! Das ist die echte Antwort – denk dir bitte eine Lüge aus.',
            };
        }
        this.submissions.set(playerId, cleanText);
        // Sobald alle verbundenen Spieler abgegeben haben, direkt weiter zur Abstimmung
        const connectedIds = this.ctx
            .getPlayers()
            .filter((p) => p.connected)
            .map((p) => p.id);
        const allSubmitted = connectedIds.length > 0 && connectedIds.every((id) => this.submissions.has(id));
        if (allSubmitted) {
            this.transitionToVote();
        }
        else {
            this.ctx.broadcastState();
        }
        return { ok: true };
    }
    transitionToVote() {
        this.clearTimer();
        const question = this.questions[this.roundIndex];
        const mergedByNormalized = new Map();
        // 1. Echte Antwort hinzufügen
        const realOption = {
            id: `opt-${Math.random().toString(36).slice(2, 9)}`,
            text: question.answer,
            isCorrect: true,
            authorIds: [],
        };
        mergedByNormalized.set(normalizeText(question.answer), realOption);
        // 2. Spieler-Lügen hinzufügen (identische Lügen sauber zusammenführen)
        for (const [playerId, text] of this.submissions.entries()) {
            const key = normalizeText(text);
            const existing = mergedByNormalized.get(key);
            if (existing) {
                if (!existing.isCorrect && !existing.authorIds.includes(playerId)) {
                    existing.authorIds.push(playerId);
                }
            }
            else {
                mergedByNormalized.set(key, {
                    id: `opt-${Math.random().toString(36).slice(2, 9)}`,
                    text,
                    isCorrect: false,
                    authorIds: [playerId],
                });
            }
        }
        this.options = shuffle(Array.from(mergedByNormalized.values()));
        // Sonderfall: Niemand hat eine Lüge eingetippt -> direkt auflösen
        if (this.options.length <= 1) {
            this.transitionToReveal();
            return;
        }
        this.phase = 'VOTE';
        this.endsAt = Date.now() + VOTE_DURATION_MS;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            this.transitionToReveal();
        }, VOTE_DURATION_MS);
        this.ctx.broadcastState();
    }
    handleSubmitVote(playerId, payload) {
        if (this.phase !== 'VOTE') {
            return { ok: false, error: 'Aktuell kann nicht abgestimmt werden.' };
        }
        if (this.votes.has(playerId)) {
            return { ok: false, error: 'Du hast bereits abgestimmt.' };
        }
        const optionId = typeof payload === 'object' &&
            payload !== null &&
            'optionId' in payload &&
            typeof payload.optionId === 'string'
            ? payload.optionId
            : '';
        const chosen = this.options.find((opt) => opt.id === optionId);
        if (!chosen) {
            return { ok: false, error: 'Ungültige Auswahl.' };
        }
        // Server-seitiger Schutz: Eigene Antwort darf niemals gewählt werden
        if (chosen.authorIds.includes(playerId)) {
            return { ok: false, error: 'Du kannst nicht für deine eigene Lüge stimmen.' };
        }
        this.votes.set(playerId, chosen.id);
        const connectedIds = this.ctx
            .getPlayers()
            .filter((p) => p.connected)
            .map((p) => p.id);
        const allVoted = connectedIds.length > 0 && connectedIds.every((id) => this.votes.has(id));
        if (allVoted) {
            this.transitionToReveal();
        }
        else {
            this.ctx.broadcastState();
        }
        return { ok: true };
    }
    transitionToReveal() {
        this.clearTimer();
        this.phase = 'REVEAL';
        this.endsAt = null;
        // Rundenpunkte berechnen
        for (const p of this.ctx.getPlayers()) {
            this.roundDeltas.set(p.id, 0);
        }
        const addRoundPoints = (playerId, pts) => {
            this.roundDeltas.set(playerId, (this.roundDeltas.get(playerId) ?? 0) + pts);
            this.matchScores.set(playerId, (this.matchScores.get(playerId) ?? 0) + pts);
            this.ctx.addScore(playerId, pts);
        };
        for (const [voterId, optionId] of this.votes.entries()) {
            const option = this.options.find((o) => o.id === optionId);
            if (!option)
                continue;
            if (option.isCorrect) {
                addRoundPoints(voterId, POINTS_CORRECT_GUESS);
            }
            else {
                for (const authorId of option.authorIds) {
                    addRoundPoints(authorId, POINTS_PER_FOOLED_PLAYER);
                }
            }
        }
        this.ctx.broadcastState();
    }
    handleNextRound(playerId) {
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host kann die nächste Runde starten.' };
        }
        if (this.phase !== 'REVEAL') {
            return { ok: false, error: 'Aktuell ist kein Rundenwechsel möglich.' };
        }
        if (this.roundIndex + 1 < this.questions.length) {
            this.roundIndex += 1;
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
exports.BluffPoolGame = BluffPoolGame;
