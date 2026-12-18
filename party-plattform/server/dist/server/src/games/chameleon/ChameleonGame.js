"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChameleonGame = void 0;
const chameleon_normal_json_1 = __importDefault(require("../../data/chameleon_normal.json"));
const chameleon_anime_json_1 = __importDefault(require("../../data/chameleon_anime.json"));
const REVEAL_DURATION_MS = 18 * 1000;
const VOTING_DURATION_MS = 90 * 1000;
const LAST_CHANCE_DURATION_MS = 25 * 1000;
const POINTS_WIN = 1000;
function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
// Normalisiert Umlaute, ß, Artikel, Bindestriche & Satzzeichen für faires Fuzzy-Matching
function normalizeForMatch(raw, expandUmlauts) {
    let text = raw.trim().toLowerCase();
    if (expandUmlauts) {
        text = text
            .replace(/ä/g, 'ae')
            .replace(/ö/g, 'oe')
            .replace(/ü/g, 'ue')
            .replace(/ß/g, 'ss');
    }
    else {
        text = text
            .replace(/ä/g, 'a')
            .replace(/ö/g, 'o')
            .replace(/ü/g, 'u')
            .replace(/ß/g, 'ss');
    }
    return text
        .replace(/^(der|die|das|ein|eine|einen|einem)\s+/i, '')
        .replace(/[-_/.,!?;:"'„“()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
// Klassische Levenshtein-Distanz gegen Tippfehler
function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0)
        return n;
    if (n === 0)
        return m;
    const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++)
        dp[i][0] = i;
    for (let j = 0; j <= n; j++)
        dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
        }
    }
    return dp[m][n];
}
function isFuzzyMatch(guess, entry) {
    const candidates = [entry.word, ...(entry.acceptedAnswers ?? [])];
    for (const expandUmlauts of [true, false]) {
        const normalizedGuess = normalizeForMatch(guess, expandUmlauts);
        if (!normalizedGuess)
            return false;
        for (const candidate of candidates) {
            const normalizedTarget = normalizeForMatch(candidate, expandUmlauts);
            if (!normalizedTarget)
                continue;
            if (normalizedGuess === normalizedTarget)
                return true;
            // Fehlertoleranz abhängig von der Wortlänge
            const maxLen = Math.max(normalizedGuess.length, normalizedTarget.length);
            const allowedDistance = maxLen >= 8 ? 2 : maxLen >= 4 ? 1 : 0;
            if (allowedDistance > 0) {
                const dist = levenshtein(normalizedGuess, normalizedTarget);
                if (dist <= allowedDistance)
                    return true;
            }
        }
    }
    return false;
}
class ChameleonGame {
    ctx;
    id = 'chameleon';
    settings;
    wordDeck = [];
    deckCursor = 0;
    phase = 'REVEAL';
    round = 0;
    endsAt = null;
    phaseTimer = null;
    // Strikt serverseitige Geheimnisse
    currentEntry = {
        id: '',
        theme: 'normal',
        category: '',
        word: '',
        acceptedAnswers: [],
    };
    chameleonId = '';
    lastChameleonId = null;
    // Phasen-Zustand
    readyPlayerIds = new Set();
    turnOrder = [];
    currentTurnIndex = 0;
    clues = [];
    votes = new Map(); // voterId -> targetPlayerId
    accusedPlayerId = null;
    wasTie = false;
    chameleonGuess = null;
    outcome = null;
    roundDeltas = new Map();
    matchScores = new Map();
    constructor(ctx, settings) {
        this.ctx = ctx;
        this.settings = {
            theme: settings?.theme ?? 'normal',
            lastChance: settings?.lastChance ?? true,
        };
    }
    start() {
        this.wordDeck = this.buildWordDeck();
        this.deckCursor = 0;
        this.round = 0;
        this.lastChameleonId = null;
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
            case 'acknowledge_reveal':
                return this.handleAcknowledgeReveal(playerId);
            case 'next_turn':
                return this.handleNextTurn(playerId, payload);
            case 'submit_vote':
                return this.handleSubmitVote(playerId, payload);
            case 'submit_guess':
                return this.handleSubmitGuess(playerId, payload);
            case 'next_round':
                return this.handleNextRound(playerId);
            default:
                return { ok: false, error: 'Unbekannte Spielaktion.' };
        }
    }
    // =========================================================================
    // ANTI-CHEAT: Individuell gefilterter Client-State pro Socket
    // =========================================================================
    getClientState(playerId) {
        const players = this.ctx.getPlayers();
        const playerNameById = new Map(players.map((p) => [p.id, p.name]));
        const isChameleon = playerId === this.chameleonId;
        const isResult = this.phase === 'RESULT';
        // KRITISCH: Das geheime Wort verlässt für das Chamäleon NIEMALS vor RESULT den Server!
        const visibleSecretWord = isResult || !isChameleon ? this.currentEntry.word : null;
        // Wer das Chamäleon ist, wird erst bei LAST_CHANCE (da enttarnt) oder RESULT sichtbar
        const visibleChameleonId = this.phase === 'LAST_CHANCE' || isResult ? this.chameleonId : null;
        const activeTurnPlayerId = this.phase === 'CLUES' && this.currentTurnIndex < this.turnOrder.length
            ? this.turnOrder[this.currentTurnIndex]
            : null;
        let voteBreakdown = [];
        if (isResult) {
            voteBreakdown = players
                .map((target) => {
                const voterNames = [];
                for (const [voterId, votedTargetId] of this.votes.entries()) {
                    if (votedTargetId === target.id) {
                        voterNames.push(playerNameById.get(voterId) ?? 'Unbekannt');
                    }
                }
                return {
                    targetPlayerId: target.id,
                    targetName: target.name,
                    voterNames,
                };
            })
                .sort((a, b) => b.voterNames.length - a.voterNames.length);
        }
        let roundSummary = [];
        if (isResult) {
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
            settings: this.settings,
            category: this.currentEntry.category,
            isChameleon,
            secretWord: visibleSecretWord,
            endsAt: this.endsAt,
            readyPlayerIds: Array.from(this.readyPlayerIds),
            hasAcknowledged: this.readyPlayerIds.has(playerId),
            turnOrder: this.turnOrder,
            currentTurnPlayerId: activeTurnPlayerId,
            clues: this.clues,
            hasVoted: this.votes.has(playerId),
            votedPlayerIds: Array.from(this.votes.keys()),
            myVoteTargetId: this.votes.get(playerId) ?? null,
            accusedPlayerId: this.phase === 'LAST_CHANCE' || isResult ? this.accusedPlayerId : null,
            wasTie: isResult ? this.wasTie : false,
            chameleonId: visibleChameleonId,
            chameleonName: visibleChameleonId
                ? playerNameById.get(visibleChameleonId) ?? 'Unbekannt'
                : null,
            chameleonGuess: isResult ? this.chameleonGuess : null,
            outcome: isResult ? this.outcome : null,
            voteBreakdown,
            roundSummary,
        };
    }
    buildWordDeck() {
        const normalPool = chameleon_normal_json_1.default;
        const animePool = chameleon_anime_json_1.default;
        if (this.settings.theme === 'normal')
            return shuffle(normalPool);
        if (this.settings.theme === 'anime')
            return shuffle(animePool);
        return shuffle([...normalPool, ...animePool]);
    }
    drawNextWord() {
        if (this.deckCursor >= this.wordDeck.length) {
            this.wordDeck = this.buildWordDeck();
            this.deckCursor = 0;
        }
        const entry = this.wordDeck[this.deckCursor];
        this.deckCursor += 1;
        return entry;
    }
    startRound() {
        this.clearTimer();
        this.round += 1;
        this.phase = 'REVEAL';
        this.readyPlayerIds.clear();
        this.clues = [];
        this.votes.clear();
        this.accusedPlayerId = null;
        this.wasTie = false;
        this.chameleonGuess = null;
        this.outcome = null;
        this.roundDeltas.clear();
        const players = this.ctx.getPlayers();
        const connected = players.filter((p) => p.connected);
        const activePool = connected.length >= 3 ? connected : players;
        // Sicherstellen, dass jeder Spieler einen Match-Score-Eintrag hat
        for (const p of players) {
            if (!this.matchScores.has(p.id)) {
                this.matchScores.set(p.id, 0);
            }
        }
        this.currentEntry = this.drawNextWord();
        // Chamäleon auslosen (möglichst nicht derselbe Spieler zweimal hintereinander)
        const candidates = activePool.filter((p) => p.id !== this.lastChameleonId);
        const pool = candidates.length > 0 ? candidates : activePool;
        this.chameleonId = pool[Math.floor(Math.random() * pool.length)].id;
        this.lastChameleonId = this.chameleonId;
        this.turnOrder = shuffle(activePool.map((p) => p.id));
        this.currentTurnIndex = 0;
        // Kurzer Reveal-Timer: Sobald alle auf „Verstanden“ klicken oder der Timer abläuft, starten die Hinweise
        this.endsAt = Date.now() + REVEAL_DURATION_MS;
        this.phaseTimer = setTimeout(() => {
            if (this.phase === 'REVEAL') {
                this.startCluesPhase();
            }
        }, REVEAL_DURATION_MS);
        this.ctx.broadcastState();
    }
    handleAcknowledgeReveal(playerId) {
        if (this.phase !== 'REVEAL') {
            return { ok: false, error: 'Die Karten-Phase ist bereits vorbei.' };
        }
        this.readyPlayerIds.add(playerId);
        const connectedIds = this.ctx
            .getPlayers()
            .filter((p) => p.connected)
            .map((p) => p.id);
        const allReady = connectedIds.length > 0 &&
            connectedIds.every((id) => this.readyPlayerIds.has(id));
        if (allReady) {
            this.startCluesPhase();
        }
        else {
            this.ctx.broadcastState();
        }
        return { ok: true };
    }
    startCluesPhase() {
        this.clearTimer();
        this.phase = 'CLUES';
        this.endsAt = null;
        this.currentTurnIndex = 0;
        this.clues = [];
        this.ctx.broadcastState();
    }
    handleNextTurn(playerId, payload) {
        if (this.phase !== 'CLUES') {
            return { ok: false, error: 'Die Hinweisrunde ist bereits abgeschlossen.' };
        }
        const activePlayerId = this.turnOrder[this.currentTurnIndex];
        const isHost = playerId === this.ctx.getHostId();
        const isActivePlayer = playerId === activePlayerId;
        if (!isActivePlayer && !isHost) {
            return {
                ok: false,
                error: 'Nur der aktive Spieler oder der Host kann zum nächsten Zug weiterklicken.',
            };
        }
        const rawText = typeof payload === 'object' &&
            payload !== null &&
            'clue' in payload &&
            typeof payload.clue === 'string'
            ? payload.clue
            : '';
        const cleanClue = rawText.trim().replace(/\s+/g, ' ').slice(0, 40);
        // Falls ein normaler Spieler im Textfeld aus Versehen das Lösungswort eintippt -> blockieren
        // (Bewusst NICHT für das Chamäleon prüfen, um Brute-Force-Leaks auszuschließen!)
        if (cleanClue.length > 0 &&
            activePlayerId !== this.chameleonId &&
            isFuzzyMatch(cleanClue, this.currentEntry)) {
            return {
                ok: false,
                error: 'Vorsicht! Dein eingetippter Hinweis ist zu nah am geheimen Wort.',
            };
        }
        const activePlayer = this.ctx
            .getPlayers()
            .find((p) => p.id === activePlayerId);
        this.clues.push({
            playerId: activePlayerId,
            playerName: activePlayer?.name ?? 'Unbekannt',
            text: cleanClue.length > 0 ? cleanClue : null,
        });
        this.currentTurnIndex += 1;
        if (this.currentTurnIndex >= this.turnOrder.length) {
            this.startVotingPhase();
        }
        else {
            this.ctx.broadcastState();
        }
        return { ok: true };
    }
    startVotingPhase() {
        this.clearTimer();
        this.phase = 'VOTING';
        this.votes.clear();
        this.endsAt = Date.now() + VOTING_DURATION_MS;
        this.phaseTimer = setTimeout(() => {
            if (this.phase === 'VOTING') {
                this.resolveVoting();
            }
        }, VOTING_DURATION_MS);
        this.ctx.broadcastState();
    }
    handleSubmitVote(playerId, payload) {
        if (this.phase !== 'VOTING') {
            return { ok: false, error: 'Aktuell findet keine Abstimmung statt.' };
        }
        if (this.votes.has(playerId)) {
            return { ok: false, error: 'Du hast bereits abgestimmt.' };
        }
        const targetPlayerId = typeof payload === 'object' &&
            payload !== null &&
            'targetPlayerId' in payload &&
            typeof payload.targetPlayerId === 'string'
            ? payload.targetPlayerId
            : '';
        if (targetPlayerId === playerId) {
            return { ok: false, error: 'Du kannst nicht für dich selbst stimmen.' };
        }
        const targetExists = this.ctx
            .getPlayers()
            .some((p) => p.id === targetPlayerId);
        if (!targetExists) {
            return { ok: false, error: 'Ungültiger Spieler ausgewählt.' };
        }
        this.votes.set(playerId, targetPlayerId);
        const connectedIds = this.ctx
            .getPlayers()
            .filter((p) => p.connected)
            .map((p) => p.id);
        const allVoted = connectedIds.length > 0 && connectedIds.every((id) => this.votes.has(id));
        if (allVoted) {
            this.resolveVoting();
        }
        else {
            this.ctx.broadcastState();
        }
        return { ok: true };
    }
    resolveVoting() {
        this.clearTimer();
        const voteCounts = new Map();
        for (const targetId of this.votes.values()) {
            voteCounts.set(targetId, (voteCounts.get(targetId) ?? 0) + 1);
        }
        let maxVotes = 0;
        for (const count of voteCounts.values()) {
            if (count > maxVotes)
                maxVotes = count;
        }
        const topTargets = [];
        for (const [targetId, count] of voteCounts.entries()) {
            if (count === maxVotes && maxVotes > 0) {
                topTargets.push(targetId);
            }
        }
        if (topTargets.length === 1) {
            this.accusedPlayerId = topTargets[0];
            this.wasTie = false;
        }
        else {
            this.accusedPlayerId = null;
            this.wasTie = true;
        }
        // Wurde das Chamäleon eindeutig enttarnt?
        if (this.accusedPlayerId === this.chameleonId) {
            if (this.settings.lastChance) {
                this.startLastChancePhase();
            }
            else {
                this.finalizeRound('PLAYERS_WIN');
            }
        }
        else {
            this.finalizeRound('CHAMELEON_ESCAPED');
        }
    }
    startLastChancePhase() {
        this.clearTimer();
        this.phase = 'LAST_CHANCE';
        this.endsAt = Date.now() + LAST_CHANCE_DURATION_MS;
        this.phaseTimer = setTimeout(() => {
            if (this.phase === 'LAST_CHANCE') {
                this.chameleonGuess = '(Zeit abgelaufen)';
                this.finalizeRound('PLAYERS_WIN');
            }
        }, LAST_CHANCE_DURATION_MS);
        this.ctx.broadcastState();
    }
    handleSubmitGuess(playerId, payload) {
        if (this.phase !== 'LAST_CHANCE') {
            return { ok: false, error: 'Aktuell ist kein Rateversuch aktiv.' };
        }
        if (playerId !== this.chameleonId) {
            return { ok: false, error: 'Nur das enttarnte Chamäleon darf raten.' };
        }
        const rawGuess = typeof payload === 'object' &&
            payload !== null &&
            'guess' in payload &&
            typeof payload.guess === 'string'
            ? payload.guess
            : '';
        const cleanGuess = rawGuess.trim().replace(/\s+/g, ' ').slice(0, 60);
        if (cleanGuess.length < 1) {
            return { ok: false, error: 'Bitte gib deinen Tipp ein.' };
        }
        this.chameleonGuess = cleanGuess;
        if (isFuzzyMatch(cleanGuess, this.currentEntry)) {
            this.finalizeRound('CHAMELEON_GUESSED_WORD');
        }
        else {
            this.finalizeRound('PLAYERS_WIN');
        }
        return { ok: true };
    }
    finalizeRound(outcome) {
        this.clearTimer();
        this.phase = 'RESULT';
        this.endsAt = null;
        this.outcome = outcome;
        const players = this.ctx.getPlayers();
        for (const p of players) {
            this.roundDeltas.set(p.id, 0);
        }
        const award = (targetId, pts) => {
            this.roundDeltas.set(targetId, (this.roundDeltas.get(targetId) ?? 0) + pts);
            this.matchScores.set(targetId, (this.matchScores.get(targetId) ?? 0) + pts);
            this.ctx.addScore(targetId, pts);
        };
        if (outcome === 'CHAMELEON_ESCAPED' || outcome === 'CHAMELEON_GUESSED_WORD') {
            award(this.chameleonId, POINTS_WIN);
        }
        else {
            for (const p of players) {
                if (p.id !== this.chameleonId) {
                    award(p.id, POINTS_WIN);
                }
            }
        }
        this.ctx.broadcastState();
    }
    handleNextRound(playerId) {
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host kann eine neue Runde starten.' };
        }
        if (this.phase !== 'RESULT') {
            return { ok: false, error: 'Aktuell ist kein Rundenwechsel möglich.' };
        }
        this.startRound();
        return { ok: true };
    }
    clearTimer() {
        if (this.phaseTimer) {
            clearTimeout(this.phaseTimer);
            this.phaseTimer = null;
        }
    }
}
exports.ChameleonGame = ChameleonGame;
