"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.QuizDuellGame = void 0;
const quizDuell_normal_json_1 = __importDefault(require("../../data/quizDuell_normal.json"));
const quizDuell_anime_json_1 = __importDefault(require("../../data/quizDuell_anime.json"));
const BOARD_COLS = 6;
const BOARD_ROWS = 5;
const TOTAL_CELLS = BOARD_COLS * BOARD_ROWS;
const DIFFICULTY_POINTS = {
    1: 200,
    2: 400,
    3: 600,
    4: 800,
    5: 1000,
};
const QUESTION_DURATION_MS = 20 * 1000;
const STEAL_BUZZ_DURATION_MS = 9 * 1000;
const STEAL_ANSWER_DURATION_MS = 12 * 1000;
const REVEAL_DURATION_MS = 5 * 1000;
function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
class QuizDuellGame {
    ctx;
    id = 'quiz-duell';
    settings;
    usedQuestionIds = new Set();
    categories = [];
    board = []; // board[col][row]
    playedCellsCount = 0;
    playerOrder = [];
    turnIndex = 0;
    phase = 'BOARD';
    selectedCol = null;
    selectedRow = null;
    activePlayerId = '';
    stealPlayerId = null;
    activeChosenIndex = null;
    stealChosenIndex = null;
    eliminatedOptionIndices = [];
    lastOutcomeText = null;
    lastRoundReveals = [];
    lastOptionCounts = [0, 0, 0, 0];
    questionStartedAt = 0;
    questionEndsAt = 0;
    phaseDurationMs = 0;
    endsAt = null;
    phaseTimer = null;
    roundDeltas = new Map();
    matchScores = new Map();
    correctCounts = new Map();
    attemptedCounts = new Map();
    constructor(ctx, settings) {
        this.ctx = ctx;
        this.settings = {
            theme: settings?.theme ?? 'normal',
            rounds: TOTAL_CELLS,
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
            case 'select_cell':
                return this.handleSelectCell(playerId, payload);
            case 'submit_answer':
                return this.handleSubmitAnswer(playerId, payload);
            case 'buzz_steal':
                return this.handleBuzzSteal(playerId);
            case 'next_question':
            case 'next_turn':
                return this.handleHostNext(playerId);
            case 'finish_game':
                return this.handleHostFinishGame(playerId);
            case 'play_again':
                return this.handlePlayAgain(playerId);
            default:
                return { ok: false, error: 'Unbekannte Spielaktion.' };
        }
    }
    // =========================================================================
    // ANTI-CHEAT: correctIndex verlaesst den Server NUR in Phase REVEAL!
    // =========================================================================
    getClientState(playerId) {
        const players = this.ctx.getPlayers();
        const nameOf = (id) => {
            if (!id)
                return '';
            return players.find((p) => p.id === id)?.name ?? 'Spieler';
        };
        const currentCell = this.getCurrentCell();
        const isReveal = this.phase === 'REVEAL';
        const showQuestion = currentCell !== null &&
            (this.phase === 'QUESTION' ||
                this.phase === 'STEAL_BUZZ' ||
                this.phase === 'STEAL_ANSWER' ||
                this.phase === 'REVEAL');
        const leaderboard = players
            .map((p) => {
            const correct = this.correctCounts.get(p.id) ?? 0;
            const attempted = this.attemptedCounts.get(p.id) ?? 0;
            return {
                playerId: p.id,
                name: p.name,
                roundDelta: this.roundDeltas.get(p.id) ?? 0,
                matchScore: this.matchScores.get(p.id) ?? 0,
                correctCount: correct,
                totalQuestions: attempted,
                accuracyPercent: attempted > 0 ? Math.round((correct / attempted) * 100) : 0,
            };
        })
            .sort((a, b) => {
            if (b.matchScore !== a.matchScore)
                return b.matchScore - a.matchScore;
            return b.correctCount - a.correctCount;
        });
        const publicBoard = this.board.map((column) => column.map((cell) => ({
            col: cell.col,
            row: cell.row,
            category: cell.category,
            difficulty: cell.difficulty,
            points: cell.points,
            used: cell.used,
            winnerId: cell.winnerId,
            winnerName: cell.winnerName,
            wasSteal: cell.wasSteal,
        })));
        const answeredIds = [];
        if (this.activeChosenIndex !== null && this.activePlayerId) {
            answeredIds.push(this.activePlayerId);
        }
        if (this.stealChosenIndex !== null && this.stealPlayerId) {
            answeredIds.push(this.stealPlayerId);
        }
        let myOptionIndex = null;
        if (playerId === this.activePlayerId && this.activeChosenIndex !== null) {
            myOptionIndex = this.activeChosenIndex;
        }
        else if (playerId === this.stealPlayerId &&
            this.stealChosenIndex !== null) {
            myOptionIndex = this.stealChosenIndex;
        }
        const hasAnswered = (this.phase === 'QUESTION' &&
            playerId === this.activePlayerId &&
            this.activeChosenIndex !== null) ||
            (this.phase === 'STEAL_ANSWER' &&
                playerId === this.stealPlayerId &&
                this.stealChosenIndex !== null);
        const currentPoints = currentCell ? currentCell.points : 0;
        const currentHalfPoints = Math.round(currentPoints / 2);
        return {
            phase: this.phase,
            round: Math.min(this.playedCellsCount, TOTAL_CELLS),
            totalRounds: TOTAL_CELLS,
            settings: this.settings,
            categories: [...this.categories],
            board: publicBoard,
            selectedCol: this.selectedCol,
            selectedRow: this.selectedRow,
            activePlayerId: this.activePlayerId,
            activePlayerName: nameOf(this.activePlayerId),
            stealPlayerId: this.stealPlayerId,
            stealPlayerName: this.stealPlayerId ? nameOf(this.stealPlayerId) : null,
            currentPoints,
            currentHalfPoints,
            currentDifficulty: currentCell ? currentCell.difficulty : 0,
            category: showQuestion && currentCell ? currentCell.category : '',
            question: showQuestion && currentCell ? currentCell.question.question : '',
            options: showQuestion && currentCell ? [...currentCell.question.options] : [],
            eliminatedOptionIndices: [...this.eliminatedOptionIndices],
            activeChosenIndex: this.activeChosenIndex,
            stealChosenIndex: this.stealChosenIndex,
            lastOutcomeText: this.lastOutcomeText,
            questionDurationMs: QUESTION_DURATION_MS,
            phaseDurationMs: this.phaseDurationMs,
            endsAt: this.endsAt,
            hasAnswered,
            myOptionIndex,
            answeredPlayerIds: answeredIds,
            // Strikt null ausserhalb von REVEAL!
            correctIndex: isReveal && currentCell ? currentCell.question.correctIndex : null,
            optionVoteCounts: isReveal ? [...this.lastOptionCounts] : [],
            playerReveals: isReveal || this.phase === 'RESULT' ? this.lastRoundReveals : [],
            leaderboard,
        };
    }
    getCurrentCell() {
        if (this.selectedCol === null || this.selectedRow === null)
            return null;
        return this.board[this.selectedCol]?.[this.selectedRow] ?? null;
    }
    buildBoard() {
        const normalPool = quizDuell_normal_json_1.default;
        const animePool = quizDuell_anime_json_1.default;
        const getCategories = (pool) => {
            const seen = new Set();
            const list = [];
            for (const q of pool) {
                if (!seen.has(q.category)) {
                    seen.add(q.category);
                    list.push(q.category);
                }
            }
            return list;
        };
        let selectedEntries = [];
        if (this.settings.theme === 'normal') {
            const cats = getCategories(normalPool).slice(0, BOARD_COLS);
            selectedEntries = cats.map((category) => ({ category, pool: normalPool }));
        }
        else if (this.settings.theme === 'anime') {
            const cats = getCategories(animePool).slice(0, BOARD_COLS);
            selectedEntries = cats.map((category) => ({ category, pool: animePool }));
        }
        else {
            const normCats = shuffle(getCategories(normalPool)).slice(0, 3);
            const animeCats = shuffle(getCategories(animePool)).slice(0, 3);
            selectedEntries = [
                ...normCats.map((category) => ({ category, pool: normalPool })),
                ...animeCats.map((category) => ({ category, pool: animePool })),
            ];
        }
        this.categories = selectedEntries.map((e) => e.category);
        this.board = selectedEntries.map((entry, col) => {
            const catQuestions = entry.pool.filter((q) => q.category === entry.category);
            const column = [];
            for (let row = 0; row < BOARD_ROWS; row++) {
                const diff = (row + 1);
                const points = DIFFICULTY_POINTS[diff];
                const matchingDiff = catQuestions.filter((q) => (q.difficulty ?? 1) === diff);
                const candidates = matchingDiff.length > 0 ? matchingDiff : catQuestions;
                const unused = candidates.filter((q) => !this.usedQuestionIds.has(q.id));
                const pickFrom = unused.length > 0 ? unused : candidates;
                const picked = pickFrom[Math.floor(Math.random() * pickFrom.length)] ??
                    entry.pool[0];
                this.usedQuestionIds.add(picked.id);
                column.push({
                    col,
                    row,
                    category: entry.category,
                    difficulty: diff,
                    points,
                    question: picked,
                    used: false,
                    winnerId: null,
                    winnerName: null,
                    wasSteal: false,
                });
            }
            return column;
        });
    }
    startMatch() {
        this.clearTimer();
        this.buildBoard();
        this.playedCellsCount = 0;
        this.selectedCol = null;
        this.selectedRow = null;
        this.stealPlayerId = null;
        this.activeChosenIndex = null;
        this.stealChosenIndex = null;
        this.eliminatedOptionIndices = [];
        this.lastOutcomeText = null;
        this.lastRoundReveals = [];
        this.lastOptionCounts = [0, 0, 0, 0];
        this.matchScores.clear();
        this.correctCounts.clear();
        this.attemptedCounts.clear();
        this.roundDeltas.clear();
        const players = this.ctx.getPlayers();
        this.playerOrder = players.map((p) => p.id);
        this.turnIndex = 0;
        this.activePlayerId = this.playerOrder[0] ?? '';
        for (const p of players) {
            this.matchScores.set(p.id, 0);
            this.correctCounts.set(p.id, 0);
            this.attemptedCounts.set(p.id, 0);
            this.roundDeltas.set(p.id, 0);
        }
        this.phase = 'BOARD';
        this.endsAt = null;
        this.phaseDurationMs = 0;
        this.ctx.broadcastState();
    }
    handleSelectCell(playerId, payload) {
        if (this.phase !== 'BOARD') {
            return { ok: false, error: 'Gerade kann kein Feld ausgewählt werden.' };
        }
        const activePlayer = this.ctx
            .getPlayers()
            .find((p) => p.id === this.activePlayerId);
        const activeDisconnected = !activePlayer || !activePlayer.connected;
        const isHost = playerId === this.ctx.getHostId();
        if (playerId !== this.activePlayerId && !(activeDisconnected && isHost)) {
            return {
                ok: false,
                error: `Gerade ist ${activePlayer?.name ?? 'ein anderer Spieler'} an der Reihe.`,
            };
        }
        const col = typeof payload === 'object' &&
            payload !== null &&
            'col' in payload &&
            typeof payload.col === 'number'
            ? payload.col
            : -1;
        const row = typeof payload === 'object' &&
            payload !== null &&
            'row' in payload &&
            typeof payload.row === 'number'
            ? payload.row
            : -1;
        const cell = this.board[col]?.[row];
        if (!cell) {
            return { ok: false, error: 'Ungültiges Feld gewählt.' };
        }
        if (cell.used) {
            return { ok: false, error: 'Dieses Feld wurde bereits gespielt.' };
        }
        // Falls der Host fuer einen getrennten Spieler uebernimmt, uebernimmt der Host den Zug
        if (activeDisconnected && isHost) {
            this.activePlayerId = playerId;
        }
        cell.used = true;
        this.playedCellsCount += 1;
        this.selectedCol = col;
        this.selectedRow = row;
        this.stealPlayerId = null;
        this.activeChosenIndex = null;
        this.stealChosenIndex = null;
        this.eliminatedOptionIndices = [];
        this.lastOutcomeText = null;
        this.lastRoundReveals = [];
        this.lastOptionCounts = [0, 0, 0, 0];
        this.roundDeltas.clear();
        for (const p of this.ctx.getPlayers()) {
            this.roundDeltas.set(p.id, 0);
        }
        this.phase = 'QUESTION';
        const now = Date.now();
        this.questionStartedAt = now;
        this.questionEndsAt = now + QUESTION_DURATION_MS;
        this.phaseDurationMs = QUESTION_DURATION_MS;
        this.endsAt = this.questionEndsAt;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            if (this.phase === 'QUESTION') {
                this.resolveActiveAnswer(null);
            }
        }, QUESTION_DURATION_MS);
        this.ctx.broadcastState();
        return { ok: true };
    }
    handleSubmitAnswer(playerId, payload) {
        const rawIndex = typeof payload === 'object' &&
            payload !== null &&
            'optionIndex' in payload &&
            typeof payload.optionIndex === 'number'
            ? payload.optionIndex
            : -1;
        if (!Number.isInteger(rawIndex) || rawIndex < 0 || rawIndex > 3) {
            return { ok: false, error: 'Ungültige Antwortmöglichkeit.' };
        }
        if (this.phase === 'QUESTION') {
            if (playerId !== this.activePlayerId) {
                return {
                    ok: false,
                    error: 'Gerade darf nur der aktive Spieler antworten.',
                };
            }
            if (this.activeChosenIndex !== null) {
                return { ok: false, error: 'Du hast bereits geantwortet.' };
            }
            this.resolveActiveAnswer(rawIndex);
            return { ok: true };
        }
        if (this.phase === 'STEAL_ANSWER') {
            if (playerId !== this.stealPlayerId) {
                return {
                    ok: false,
                    error: 'Gerade darf nur der Spieler antworten, der gebuzzert hat.',
                };
            }
            if (this.stealChosenIndex !== null) {
                return { ok: false, error: 'Du hast bereits geantwortet.' };
            }
            if (this.eliminatedOptionIndices.includes(rawIndex)) {
                return {
                    ok: false,
                    error: 'Diese Antwort wurde bereits ausgeschlossen.',
                };
            }
            this.resolveStealAnswer(rawIndex);
            return { ok: true };
        }
        return { ok: false, error: 'Aktuell wird keine Antwort erwartet.' };
    }
    resolveActiveAnswer(chosenIndex) {
        this.clearTimer();
        const cell = this.getCurrentCell();
        if (!cell)
            return;
        const players = this.ctx.getPlayers();
        const activePlayer = players.find((p) => p.id === this.activePlayerId);
        const activeName = activePlayer?.name ?? 'Spieler';
        const now = Date.now();
        const responseTimeMs = chosenIndex !== null ? Math.max(0, now - this.questionStartedAt) : null;
        const isCorrect = chosenIndex !== null && chosenIndex === cell.question.correctIndex;
        this.activeChosenIndex = chosenIndex;
        if (chosenIndex !== null && chosenIndex >= 0 && chosenIndex <= 3) {
            this.lastOptionCounts[chosenIndex] += 1;
        }
        this.attemptedCounts.set(this.activePlayerId, (this.attemptedCounts.get(this.activePlayerId) ?? 0) + 1);
        if (isCorrect) {
            const delta = cell.points;
            this.applyScoreDelta(this.activePlayerId, delta);
            this.correctCounts.set(this.activePlayerId, (this.correctCounts.get(this.activePlayerId) ?? 0) + 1);
            cell.winnerId = this.activePlayerId;
            cell.winnerName = activeName;
            cell.wasSteal = false;
            this.lastRoundReveals.push({
                playerId: this.activePlayerId,
                name: activeName,
                chosenIndex,
                isCorrect: true,
                points: delta,
                responseTimeMs,
                role: 'active',
            });
            this.lastOutcomeText = `${activeName} antwortet richtig (+${delta} Pkt.)!`;
            this.enterRevealPhase();
            return;
        }
        // Falsch oder Zeit abgelaufen: -halbe Punktzahl
        const penalty = -Math.round(cell.points / 2);
        this.applyScoreDelta(this.activePlayerId, penalty);
        if (chosenIndex !== null) {
            this.eliminatedOptionIndices = [chosenIndex];
        }
        this.lastRoundReveals.push({
            playerId: this.activePlayerId,
            name: activeName,
            chosenIndex,
            isCorrect: false,
            points: penalty,
            responseTimeMs,
            role: 'active',
        });
        const stealCandidates = players.filter((p) => p.connected && p.id !== this.activePlayerId);
        if (stealCandidates.length === 0) {
            this.lastOutcomeText =
                chosenIndex === null
                    ? `Zeit abgelaufen für ${activeName} (${penalty} Pkt.).`
                    : `${activeName} lag leider falsch (${penalty} Pkt.).`;
            this.enterRevealPhase();
            return;
        }
        // Buzzer-/Steal-Phase (9s) fuer alle anderen Spieler starten
        this.phase = 'STEAL_BUZZ';
        this.lastOutcomeText =
            chosenIndex === null
                ? `Zeit abgelaufen (${penalty} Pkt.) – STEAL-BUZZER ist offen!`
                : `${activeName} liegt falsch (${penalty} Pkt.) – jetzt abstauben!`;
        const buzzNow = Date.now();
        this.questionStartedAt = buzzNow;
        this.questionEndsAt = buzzNow + STEAL_BUZZ_DURATION_MS;
        this.phaseDurationMs = STEAL_BUZZ_DURATION_MS;
        this.endsAt = this.questionEndsAt;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            if (this.phase === 'STEAL_BUZZ') {
                this.lastOutcomeText = `Niemand hat gebuzzert – keine Steal-Punkte.`;
                this.enterRevealPhase();
            }
        }, STEAL_BUZZ_DURATION_MS);
        this.ctx.broadcastState();
    }
    handleBuzzSteal(playerId) {
        if (this.phase !== 'STEAL_BUZZ') {
            return { ok: false, error: 'Der Buzzer ist aktuell nicht aktiv.' };
        }
        if (playerId === this.activePlayerId) {
            return {
                ok: false,
                error: 'Du hast diese Frage bereits beantwortet und darfst nicht stealen.',
            };
        }
        const stealer = this.ctx.getPlayers().find((p) => p.id === playerId);
        if (!stealer || !stealer.connected) {
            return { ok: false, error: 'Spieler nicht verfügbar.' };
        }
        this.clearTimer();
        this.stealPlayerId = playerId;
        this.phase = 'STEAL_ANSWER';
        this.lastOutcomeText = `${stealer.name} hat gebuzzert und darf jetzt antworten!`;
        const now = Date.now();
        this.questionStartedAt = now;
        this.questionEndsAt = now + STEAL_ANSWER_DURATION_MS;
        this.phaseDurationMs = STEAL_ANSWER_DURATION_MS;
        this.endsAt = this.questionEndsAt;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            if (this.phase === 'STEAL_ANSWER') {
                this.resolveStealAnswer(null);
            }
        }, STEAL_ANSWER_DURATION_MS);
        this.ctx.broadcastState();
        return { ok: true };
    }
    resolveStealAnswer(chosenIndex) {
        this.clearTimer();
        const cell = this.getCurrentCell();
        if (!cell || !this.stealPlayerId)
            return;
        const stealer = this.ctx
            .getPlayers()
            .find((p) => p.id === this.stealPlayerId);
        const stealerName = stealer?.name ?? 'Spieler';
        const now = Date.now();
        const responseTimeMs = chosenIndex !== null ? Math.max(0, now - this.questionStartedAt) : null;
        const isCorrect = chosenIndex !== null && chosenIndex === cell.question.correctIndex;
        const halfPoints = Math.round(cell.points / 2);
        this.stealChosenIndex = chosenIndex;
        if (chosenIndex !== null && chosenIndex >= 0 && chosenIndex <= 3) {
            this.lastOptionCounts[chosenIndex] += 1;
        }
        this.attemptedCounts.set(this.stealPlayerId, (this.attemptedCounts.get(this.stealPlayerId) ?? 0) + 1);
        if (isCorrect) {
            this.applyScoreDelta(this.stealPlayerId, halfPoints);
            this.correctCounts.set(this.stealPlayerId, (this.correctCounts.get(this.stealPlayerId) ?? 0) + 1);
            cell.winnerId = this.stealPlayerId;
            cell.winnerName = stealerName;
            cell.wasSteal = true;
            this.lastRoundReveals.push({
                playerId: this.stealPlayerId,
                name: stealerName,
                chosenIndex,
                isCorrect: true,
                points: halfPoints,
                responseTimeMs,
                role: 'steal',
            });
            this.lastOutcomeText = `STEAL! ${stealerName} holt sich +${halfPoints} Pkt.!`;
        }
        else {
            const penalty = -halfPoints;
            this.applyScoreDelta(this.stealPlayerId, penalty);
            this.lastRoundReveals.push({
                playerId: this.stealPlayerId,
                name: stealerName,
                chosenIndex,
                isCorrect: false,
                points: penalty,
                responseTimeMs,
                role: 'steal',
            });
            this.lastOutcomeText =
                chosenIndex === null
                    ? `Steal-Zeit abgelaufen für ${stealerName} (${penalty} Pkt.).`
                    : `Steal verfehlt! ${stealerName} verliert ${halfPoints} Pkt.`;
        }
        this.enterRevealPhase();
    }
    enterRevealPhase() {
        this.clearTimer();
        this.phase = 'REVEAL';
        this.phaseDurationMs = REVEAL_DURATION_MS;
        this.endsAt = Date.now() + REVEAL_DURATION_MS;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            if (this.phase === 'REVEAL') {
                this.advanceAfterReveal();
            }
        }, REVEAL_DURATION_MS);
        this.ctx.broadcastState();
    }
    handleHostNext(playerId) {
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host kann sofort weiterschalten.' };
        }
        if (this.phase !== 'REVEAL') {
            return { ok: false, error: 'Aktuell ist kein Weiter-Klick möglich.' };
        }
        this.advanceAfterReveal();
        return { ok: true };
    }
    handleHostFinishGame(playerId) {
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host darf das Spiel vorzeitig beenden.' };
        }
        if (this.phase === 'RESULT') {
            return { ok: false, error: 'Das Spiel ist bereits beendet.' };
        }
        this.clearTimer();
        this.phase = 'RESULT';
        this.endsAt = null;
        this.phaseDurationMs = 0;
        this.ctx.broadcastState();
        return { ok: true };
    }
    advanceAfterReveal() {
        this.clearTimer();
        if (this.playedCellsCount >= TOTAL_CELLS) {
            this.phase = 'RESULT';
            this.endsAt = null;
            this.phaseDurationMs = 0;
            this.ctx.broadcastState();
            return;
        }
        // Naechster verbundener Spieler ist dran
        const players = this.ctx.getPlayers();
        for (const p of players) {
            if (!this.playerOrder.includes(p.id)) {
                this.playerOrder.push(p.id);
            }
        }
        const activeIds = new Set(players.map((p) => p.id));
        this.playerOrder = this.playerOrder.filter((id) => activeIds.has(id));
        if (this.playerOrder.length > 0) {
            const len = this.playerOrder.length;
            let nextIdx = (this.turnIndex + 1) % len;
            for (let step = 0; step < len; step++) {
                const candidateId = this.playerOrder[nextIdx];
                const candidate = players.find((p) => p.id === candidateId);
                if (candidate?.connected) {
                    break;
                }
                nextIdx = (nextIdx + 1) % len;
            }
            this.turnIndex = nextIdx;
            this.activePlayerId = this.playerOrder[this.turnIndex];
        }
        this.phase = 'BOARD';
        this.selectedCol = null;
        this.selectedRow = null;
        this.stealPlayerId = null;
        this.activeChosenIndex = null;
        this.stealChosenIndex = null;
        this.eliminatedOptionIndices = [];
        this.lastOutcomeText = null;
        this.endsAt = null;
        this.phaseDurationMs = 0;
        this.ctx.broadcastState();
    }
    handlePlayAgain(playerId) {
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host kann eine neue Runde starten.' };
        }
        if (this.phase !== 'RESULT') {
            return { ok: false, error: 'Das aktuelle Match läuft noch.' };
        }
        this.startMatch();
        return { ok: true };
    }
    applyScoreDelta(playerId, delta) {
        const prev = this.matchScores.get(playerId) ?? 0;
        this.matchScores.set(playerId, prev + delta);
        this.roundDeltas.set(playerId, (this.roundDeltas.get(playerId) ?? 0) + delta);
        this.ctx.addScore(playerId, delta);
    }
    clearTimer() {
        if (this.phaseTimer) {
            this.ctx.cancelTimer(this.phaseTimer);
            this.phaseTimer = null;
        }
    }
}
exports.QuizDuellGame = QuizDuellGame;
