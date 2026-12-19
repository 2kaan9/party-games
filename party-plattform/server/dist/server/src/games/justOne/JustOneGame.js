"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.JustOneGame = void 0;
const justOne_normal_json_1 = __importDefault(require("../../data/justOne_normal.json"));
const justOne_anime_json_1 = __importDefault(require("../../data/justOne_anime.json"));
const CLUE_DURATION_MS = 45 * 1000;
const POINTS_GUESSER_CORRECT = 500;
const POINTS_CLUE_GIVER_VALID = 250;
function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
// Normalisiert Groß-/Kleinschreibung, Umlaute, ß, Satzzeichen und Leerzeichen
function normalizeToken(raw) {
    return raw
        .trim()
        .toLowerCase()
        .replace(/ä/g, 'ae')
        .replace(/ö/g, 'oe')
        .replace(/ü/g, 'ue')
        .replace(/ß/g, 'ss')
        .replace(/[-_.,!?;:"'„“()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
class JustOneGame {
    ctx;
    id = 'just-one';
    settings;
    wordDeck = [];
    deckCursor = 0;
    guesserOrder = [];
    guesserCursor = 0;
    round = 0; // 1-basiert nach startRound()
    phase = 'CLUE';
    endsAt = null;
    phaseTimer = null;
    // Strikt serverseitige Runden-Geheimnisse
    currentWord = { id: '', theme: 'normal', word: '' };
    guesserId = '';
    submittedClues = new Map(); // playerId -> Ein-Wort-Hinweis
    // Manuelle Streichen-/Freigeben-Overrides in FILTER (playerId -> isCancelled)
    manualCancelOverrides = new Map();
    // Rate- & Auflösungszustand
    guesserInput = null;
    didPass = false;
    wasCorrect = false;
    overriddenByHost = false;
    pointsAwardedThisRound = false;
    // Match-Statistiken
    teamScore = 0;
    roundDeltas = new Map();
    matchScores = new Map();
    validClueCounts = new Map();
    guessedCorrectCounts = new Map();
    constructor(ctx, settings) {
        this.ctx = ctx;
        const rawRounds = Number(settings?.rounds ?? 8);
        const rounds = [6, 8, 10, 13].includes(rawRounds)
            ? rawRounds
            : 8;
        this.settings = {
            theme: settings?.theme ?? 'normal',
            rounds,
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
            case 'submit_clue':
                return this.handleSubmitClue(playerId, payload);
            case 'toggle_cancel':
                return this.handleToggleCancel(playerId, payload);
            case 'release_clues':
                return this.handleReleaseClues(playerId);
            case 'submit_guess':
                return this.handleSubmitGuess(playerId, payload);
            case 'pass_guess':
                return this.handlePassGuess(playerId);
            case 'override_correct':
                return this.handleOverrideCorrect(playerId);
            case 'next_card':
                return this.handleNextCard(playerId);
            case 'play_again':
                return this.handlePlayAgain(playerId);
            default:
                return { ok: false, error: 'Unbekannte Spielaktion.' };
        }
    }
    // =========================================================================
    // ANTI-CHEAT: Individuell gefilterter Client-State pro Socket
    // - Zielwort (secretWord) verlässt den Server für den Rater NIEMALS vor REVEAL!
    // - In CLUE bleiben fremde Hinweise komplett verborgen (clues: []).
    // - In FILTER sieht der Rater KEINE Hinweise (clues: []), nur die Hinweisgeber!
    // - In GUESS sieht der Rater NUR nicht-gestrichene Hinweise (+ cancelledCount).
    // - In REVEAL werden Zielwort & alle Hinweise inkl. gestrichener aufgedeckt.
    // =========================================================================
    getClientState(playerId) {
        const players = this.ctx.getPlayers();
        const playerNameById = new Map(players.map((p) => [p.id, p.name]));
        const myRole = playerId === this.guesserId ? 'guesser' : 'clueGiver';
        const canSeeSecretWord = this.phase === 'REVEAL' ||
            (this.phase !== 'RESULT' && myRole === 'clueGiver');
        const expectedClueGiverIds = players
            .filter((p) => p.id !== this.guesserId)
            .map((p) => p.id);
        const allEvaluatedClues = this.buildEvaluatedClues(playerNameById);
        const cancelledCount = allEvaluatedClues.filter((c) => c.isCancelled).length;
        const validCluesOnly = allEvaluatedClues.filter((c) => !c.isCancelled);
        let visibleClues = [];
        if (this.phase === 'FILTER') {
            // Nur Hinweisgeber sehen & filtern die Hinweise – niemals der Rater!
            visibleClues = myRole === 'clueGiver' ? allEvaluatedClues : [];
        }
        else if (this.phase === 'GUESS') {
            // Rater sieht strikt nur die nicht-gestrichenen Hinweise!
            visibleClues = myRole === 'guesser' ? validCluesOnly : allEvaluatedClues;
        }
        else if (this.phase === 'REVEAL') {
            visibleClues = allEvaluatedClues;
        }
        const leaderboard = players
            .map((p) => ({
            playerId: p.id,
            name: p.name,
            roundDelta: this.roundDeltas.get(p.id) ?? 0,
            matchScore: this.matchScores.get(p.id) ?? 0,
            validCluesCount: this.validClueCounts.get(p.id) ?? 0,
            guessedCorrectCount: this.guessedCorrectCounts.get(p.id) ?? 0,
        }))
            .sort((a, b) => {
            if (b.matchScore !== a.matchScore)
                return b.matchScore - a.matchScore;
            return b.guessedCorrectCount - a.guessedCorrectCount;
        });
        return {
            phase: this.phase,
            round: this.round,
            totalRounds: this.settings.rounds,
            settings: this.settings,
            guesserId: this.guesserId,
            guesserName: playerNameById.get(this.guesserId) ?? 'Unbekannt',
            myRole,
            secretWord: canSeeSecretWord ? this.currentWord.word : null,
            clueDurationMs: CLUE_DURATION_MS,
            endsAt: this.endsAt,
            expectedClueGiverIds,
            submittedCluePlayerIds: Array.from(this.submittedClues.keys()),
            hasSubmittedClue: this.submittedClues.has(playerId),
            myClueText: this.submittedClues.get(playerId) ?? null,
            clues: visibleClues,
            totalSubmittedClues: allEvaluatedClues.length,
            cancelledCluesCount: this.phase === 'CLUE' ? 0 : cancelledCount,
            guesserInput: this.phase === 'REVEAL' ? this.guesserInput : null,
            didPass: this.phase === 'REVEAL' ? this.didPass : false,
            wasCorrect: this.phase === 'REVEAL' ? this.wasCorrect : false,
            overriddenByHost: this.phase === 'REVEAL' ? this.overriddenByHost : false,
            teamScore: this.teamScore,
            leaderboard: this.phase === 'REVEAL' || this.phase === 'RESULT' ? leaderboard : [],
        };
    }
    buildDeck() {
        const normalPool = justOne_normal_json_1.default;
        const animePool = justOne_anime_json_1.default;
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
    pickNextGuesser() {
        const players = this.ctx.getPlayers();
        const validIds = new Set(players.map((p) => p.id));
        this.guesserOrder = this.guesserOrder.filter((id) => validIds.has(id));
        for (const p of players) {
            if (!this.guesserOrder.includes(p.id)) {
                this.guesserOrder.push(p.id);
            }
        }
        if (this.guesserOrder.length === 0) {
            return players[0]?.id ?? '';
        }
        for (let offset = 0; offset < this.guesserOrder.length; offset++) {
            const idx = (this.guesserCursor + offset) % this.guesserOrder.length;
            const candidateId = this.guesserOrder[idx];
            const player = players.find((p) => p.id === candidateId);
            if (player?.connected) {
                this.guesserCursor = (idx + 1) % this.guesserOrder.length;
                return candidateId;
            }
        }
        const fallback = this.guesserOrder[this.guesserCursor % this.guesserOrder.length];
        this.guesserCursor = (this.guesserCursor + 1) % this.guesserOrder.length;
        return fallback;
    }
    startMatch() {
        this.clearTimer();
        const players = this.ctx.getPlayers();
        const connected = players.filter((p) => p.connected);
        const activePool = connected.length >= 3 ? connected : players;
        this.guesserOrder = shuffle(activePool.map((p) => p.id));
        this.guesserCursor = 0;
        this.round = 0;
        this.teamScore = 0;
        this.matchScores.clear();
        this.validClueCounts.clear();
        this.guessedCorrectCounts.clear();
        this.roundDeltas.clear();
        for (const p of players) {
            this.matchScores.set(p.id, 0);
            this.validClueCounts.set(p.id, 0);
            this.guessedCorrectCounts.set(p.id, 0);
            this.roundDeltas.set(p.id, 0);
        }
        this.startRound();
    }
    startRound() {
        this.clearTimer();
        this.round += 1;
        this.phase = 'CLUE';
        this.currentWord = this.drawNextWord();
        this.guesserId = this.pickNextGuesser();
        this.submittedClues.clear();
        this.manualCancelOverrides.clear();
        this.guesserInput = null;
        this.didPass = false;
        this.wasCorrect = false;
        this.overriddenByHost = false;
        this.pointsAwardedThisRound = false;
        this.roundDeltas.clear();
        for (const p of this.ctx.getPlayers()) {
            if (!this.matchScores.has(p.id))
                this.matchScores.set(p.id, 0);
            if (!this.validClueCounts.has(p.id))
                this.validClueCounts.set(p.id, 0);
            if (!this.guessedCorrectCounts.has(p.id)) {
                this.guessedCorrectCounts.set(p.id, 0);
            }
            this.roundDeltas.set(p.id, 0);
        }
        this.endsAt = Date.now() + CLUE_DURATION_MS;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            if (this.phase === 'CLUE') {
                this.transitionToFilter();
            }
        }, CLUE_DURATION_MS);
        this.ctx.broadcastState();
    }
    buildEvaluatedClues(playerNameById) {
        const normalizedSecret = normalizeToken(this.currentWord.word);
        const freq = new Map();
        for (const text of this.submittedClues.values()) {
            const norm = normalizeToken(text);
            freq.set(norm, (freq.get(norm) ?? 0) + 1);
        }
        const items = [];
        for (const [pid, text] of this.submittedClues.entries()) {
            const norm = normalizeToken(text);
            const matchesTarget = norm.length > 0 && norm === normalizedSecret;
            const isDuplicate = norm.length > 0 && (freq.get(norm) ?? 0) > 1;
            const autoCancelled = matchesTarget || isDuplicate;
            const manualOverride = this.manualCancelOverrides.get(pid);
            const isCancelled = manualOverride !== undefined ? manualOverride : autoCancelled;
            let cancelReason = null;
            if (isCancelled) {
                if (matchesTarget) {
                    cancelReason = 'MATCHES_WORD';
                }
                else if (isDuplicate) {
                    cancelReason = 'DUPLICATE';
                }
                else {
                    cancelReason = 'MANUAL';
                }
            }
            items.push({
                playerId: pid,
                playerName: playerNameById.get(pid) ?? 'Unbekannt',
                text,
                isCancelled,
                autoCancelled,
                cancelReason,
            });
        }
        return items;
    }
    handleSubmitClue(playerId, payload) {
        if (this.phase !== 'CLUE') {
            return { ok: false, error: 'Die Hinweisphase ist bereits beendet.' };
        }
        if (playerId === this.guesserId) {
            return {
                ok: false,
                error: 'Als Rater gibst du in dieser Runde keinen Hinweis ein.',
            };
        }
        if (this.submittedClues.has(playerId)) {
            return { ok: false, error: 'Du hast deinen Hinweis bereits abgegeben.' };
        }
        const rawText = typeof payload === 'object' &&
            payload !== null &&
            'clue' in payload &&
            typeof payload.clue === 'string'
            ? payload.clue
            : '';
        const cleanClue = rawText.trim().slice(0, 24);
        if (cleanClue.length < 1) {
            return { ok: false, error: 'Bitte gib genau ein Hinweiswort ein.' };
        }
        if (/\s/.test(cleanClue)) {
            return {
                ok: false,
                error: 'Bitte gib genau EIN einzelnes Wort ohne Leerzeichen ein.',
            };
        }
        this.submittedClues.set(playerId, cleanClue);
        const connectedClueGiverIds = this.ctx
            .getPlayers()
            .filter((p) => p.connected && p.id !== this.guesserId)
            .map((p) => p.id);
        const allSubmitted = connectedClueGiverIds.length > 0 &&
            connectedClueGiverIds.every((id) => this.submittedClues.has(id));
        if (allSubmitted) {
            this.transitionToFilter();
        }
        else {
            this.ctx.broadcastState();
        }
        return { ok: true };
    }
    transitionToFilter() {
        this.clearTimer();
        this.phase = 'FILTER';
        this.endsAt = null;
        this.manualCancelOverrides.clear();
        this.ctx.broadcastState();
    }
    handleToggleCancel(playerId, payload) {
        if (this.phase !== 'FILTER') {
            return {
                ok: false,
                error: 'Hinweise können nur in der Filter-Phase gestrichen werden.',
            };
        }
        // Anti-Cheat: Der Rater sieht keine Hinweise und darf sie nicht umschalten
        if (playerId === this.guesserId) {
            return {
                ok: false,
                error: 'Nur Hinweisgeber dürfen Duplikate streichen oder freigeben.',
            };
        }
        const targetPlayerId = typeof payload === 'object' &&
            payload !== null &&
            'targetPlayerId' in payload &&
            typeof payload.targetPlayerId === 'string'
            ? payload.targetPlayerId
            : '';
        if (!this.submittedClues.has(targetPlayerId)) {
            return { ok: false, error: 'Hinweis wurde nicht gefunden.' };
        }
        const playerNameById = new Map(this.ctx.getPlayers().map((p) => [p.id, p.name]));
        const evaluated = this.buildEvaluatedClues(playerNameById);
        const current = evaluated.find((c) => c.playerId === targetPlayerId);
        if (!current) {
            return { ok: false, error: 'Hinweis wurde nicht gefunden.' };
        }
        this.manualCancelOverrides.set(targetPlayerId, !current.isCancelled);
        this.ctx.broadcastState();
        return { ok: true };
    }
    handleReleaseClues(playerId) {
        if (this.phase !== 'FILTER') {
            return { ok: false, error: 'Die Hinweise wurden bereits freigegeben.' };
        }
        const isClueGiver = playerId !== this.guesserId;
        const isHost = playerId === this.ctx.getHostId();
        if (!isClueGiver && !isHost) {
            return {
                ok: false,
                error: 'Nur ein Hinweisgeber oder der Host kann die Hinweise freigeben.',
            };
        }
        this.phase = 'GUESS';
        this.endsAt = null;
        this.ctx.broadcastState();
        return { ok: true };
    }
    handleSubmitGuess(playerId, payload) {
        if (this.phase !== 'GUESS') {
            return { ok: false, error: 'Aktuell ist kein Tipp möglich.' };
        }
        if (playerId !== this.guesserId) {
            return { ok: false, error: 'Nur der aktive Rater darf das Wort tippen.' };
        }
        const rawGuess = typeof payload === 'object' &&
            payload !== null &&
            'guess' in payload &&
            typeof payload.guess === 'string'
            ? payload.guess
            : '';
        const cleanGuess = rawGuess.trim().replace(/\s+/g, ' ').slice(0, 60);
        if (cleanGuess.length < 1) {
            return { ok: false, error: 'Bitte gib einen Tipp ein oder klicke auf Passen.' };
        }
        this.guesserInput = cleanGuess;
        this.didPass = false;
        this.wasCorrect =
            normalizeToken(cleanGuess) === normalizeToken(this.currentWord.word);
        this.transitionToReveal();
        return { ok: true };
    }
    handlePassGuess(playerId) {
        if (this.phase !== 'GUESS') {
            return { ok: false, error: 'Aktuell ist Passen nicht möglich.' };
        }
        if (playerId !== this.guesserId) {
            return { ok: false, error: 'Nur der aktive Rater darf passen.' };
        }
        this.guesserInput = null;
        this.didPass = true;
        this.wasCorrect = false;
        this.transitionToReveal();
        return { ok: true };
    }
    transitionToReveal() {
        this.clearTimer();
        this.phase = 'REVEAL';
        this.endsAt = null;
        if (this.wasCorrect) {
            this.awardCorrectRoundPoints();
        }
        this.ctx.broadcastState();
    }
    awardCorrectRoundPoints() {
        if (this.pointsAwardedThisRound)
            return;
        this.pointsAwardedThisRound = true;
        this.teamScore += 1;
        const award = (targetId, pts) => {
            this.roundDeltas.set(targetId, (this.roundDeltas.get(targetId) ?? 0) + pts);
            this.matchScores.set(targetId, (this.matchScores.get(targetId) ?? 0) + pts);
            this.ctx.addScore(targetId, pts);
        };
        // +500 Pkt für den Rater
        award(this.guesserId, POINTS_GUESSER_CORRECT);
        this.guessedCorrectCounts.set(this.guesserId, (this.guessedCorrectCounts.get(this.guesserId) ?? 0) + 1);
        // +250 Pkt für jeden Hinweisgeber mit nicht-gestrichenem Hinweis
        const playerNameById = new Map(this.ctx.getPlayers().map((p) => [p.id, p.name]));
        const evaluated = this.buildEvaluatedClues(playerNameById);
        for (const clue of evaluated) {
            if (!clue.isCancelled) {
                award(clue.playerId, POINTS_CLUE_GIVER_VALID);
                this.validClueCounts.set(clue.playerId, (this.validClueCounts.get(clue.playerId) ?? 0) + 1);
            }
        }
    }
    handleOverrideCorrect(playerId) {
        if (playerId !== this.ctx.getHostId()) {
            return {
                ok: false,
                error: 'Nur der Host kann eine Antwort nachträglich als richtig werten.',
            };
        }
        if (this.phase !== 'REVEAL') {
            return { ok: false, error: 'Korrektur ist nur in der Auflösung möglich.' };
        }
        if (this.wasCorrect) {
            return { ok: false, error: 'Diese Antwort wurde bereits als richtig gewertet.' };
        }
        if (this.didPass) {
            return {
                ok: false,
                error: 'Eine gepasste Runde kann nicht als richtig gewertet werden.',
            };
        }
        this.wasCorrect = true;
        this.overriddenByHost = true;
        this.awardCorrectRoundPoints();
        this.ctx.broadcastState();
        return { ok: true };
    }
    handleNextCard(playerId) {
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host kann die nächste Karte starten.' };
        }
        if (this.phase !== 'REVEAL') {
            return { ok: false, error: 'Aktuell ist kein Kartenwechsel möglich.' };
        }
        if (this.round < this.settings.rounds) {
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
exports.JustOneGame = JustOneGame;
