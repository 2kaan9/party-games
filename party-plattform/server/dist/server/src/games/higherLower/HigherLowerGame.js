"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.HigherLowerGame = void 0;
const higherLower_normal_json_1 = __importDefault(require("../../data/higherLower_normal.json"));
const higherLower_anime_json_1 = __importDefault(require("../../data/higherLower_anime.json"));
const GUESS_DURATION_MS = 12 * 1000;
const REVEAL_DURATION_MS = 4 * 1000;
const BASE_CORRECT_POINTS = 500;
const STREAK_BONUS_STEP = 150;
const STREAK_BONUS_CAP = 600;
const MAX_CHAIN_IN_SAME_GROUP = 4;
function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
class HigherLowerGame {
    ctx;
    id = 'higher-lower';
    settings;
    matchPairs = [];
    roundIndex = 0; // 0-basiert
    phase = 'GUESS';
    endsAt = null;
    phaseTimer = null;
    // Runden- & Match-Daten (strikt serverseitig)
    guesses = new Map();
    lastRoundReveals = [];
    roundDeltas = new Map();
    matchScores = new Map();
    correctCounts = new Map();
    currentStreaks = new Map();
    bestStreaks = new Map();
    constructor(ctx, settings) {
        this.ctx = ctx;
        const rawRounds = Number(settings?.rounds ?? 12);
        const rounds = [8, 12, 16].includes(rawRounds)
            ? rawRounds
            : 12;
        this.settings = {
            theme: settings?.theme ?? 'normal',
            rounds,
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
            case 'submit_guess':
                return this.handleSubmitGuess(playerId, payload);
            case 'next_card':
                return this.handleHostNextCard(playerId);
            case 'play_again':
                return this.handlePlayAgain(playerId);
            default:
                return { ok: false, error: 'Unbekannte Spielaktion.' };
        }
    }
    // =========================================================================
    // ANTI-CHEAT:
    // - In GUESS bleibt rightCard.value strikt null!
    // - Tipps anderer Spieler sowie correctChoice bleiben bis REVEAL verborgen.
    // =========================================================================
    getClientState(playerId) {
        const players = this.ctx.getPlayers();
        const pair = this.matchPairs[this.roundIndex];
        const isReveal = this.phase === 'REVEAL';
        const isResult = this.phase === 'RESULT';
        const totalRounds = this.matchPairs.length;
        const correctChoice = isReveal && pair
            ? pair.right.value > pair.left.value
                ? 'higher'
                : 'lower'
            : null;
        const leaderboard = players
            .map((p) => ({
            playerId: p.id,
            name: p.name,
            roundDelta: this.roundDeltas.get(p.id) ?? 0,
            matchScore: this.matchScores.get(p.id) ?? 0,
            correctCount: this.correctCounts.get(p.id) ?? 0,
            currentStreak: this.currentStreaks.get(p.id) ?? 0,
            bestStreak: this.bestStreaks.get(p.id) ?? 0,
        }))
            .sort((a, b) => {
            if (b.matchScore !== a.matchScore)
                return b.matchScore - a.matchScore;
            return b.bestStreak - a.bestStreak;
        });
        return {
            phase: this.phase,
            round: Math.min(this.roundIndex + 1, Math.max(1, totalRounds)),
            totalRounds,
            settings: this.settings,
            leftCard: pair && !isResult
                ? {
                    id: pair.left.id,
                    metricGroup: pair.left.metricGroup,
                    metricLabel: pair.left.metricLabel,
                    unit: pair.left.unit,
                    title: pair.left.title,
                    value: pair.left.value,
                }
                : null,
            rightCard: pair && !isResult
                ? {
                    id: pair.right.id,
                    metricGroup: pair.right.metricGroup,
                    metricLabel: pair.right.metricLabel,
                    unit: pair.right.unit,
                    title: pair.right.title,
                    // ANTI-CHEAT: Wert der rechten Karte erst in REVEAL mitschicken!
                    value: isReveal ? pair.right.value : null,
                }
                : null,
            guessDurationMs: GUESS_DURATION_MS,
            endsAt: this.endsAt,
            hasGuessed: this.guesses.has(playerId),
            myGuess: this.guesses.get(playerId) ?? null,
            guessedPlayerIds: Array.from(this.guesses.keys()),
            correctChoice,
            playerReveals: isReveal ? this.lastRoundReveals : [],
            leaderboard: isReveal || isResult ? leaderboard : [],
        };
    }
    getPoolItems() {
        const normalItems = higherLower_normal_json_1.default;
        const animeItems = higherLower_anime_json_1.default;
        if (this.settings.theme === 'normal')
            return normalItems;
        if (this.settings.theme === 'anime')
            return animeItems;
        return [...normalItems, ...animeItems];
    }
    // Generiert exakt `count` faire Paare innerhalb derselben metricGroup mit unterschiedlichen Werten
    generateMatchPairs(count) {
        const items = this.getPoolItems();
        const byGroup = new Map();
        for (const item of items) {
            const list = byGroup.get(item.metricGroup) ?? [];
            list.push(item);
            byGroup.set(item.metricGroup, list);
        }
        // Nur Gruppen behalten, die mindestens 2 unterschiedliche Werte haben
        const validGroups = [];
        const groupQueues = new Map();
        for (const [group, list] of byGroup.entries()) {
            const distinctValues = new Set(list.map((i) => i.value));
            if (distinctValues.size >= 2) {
                validGroups.push(group);
                groupQueues.set(group, shuffle(list));
            }
        }
        const groupOrder = shuffle(validGroups);
        let groupCursor = 0;
        const drawFromGroup = (group, excludeItem) => {
            let queue = groupQueues.get(group) ?? [];
            const pickIndex = queue.findIndex((candidate) => !excludeItem ||
                (candidate.id !== excludeItem.id &&
                    candidate.value !== excludeItem.value));
            if (pickIndex >= 0) {
                const [picked] = queue.splice(pickIndex, 1);
                groupQueues.set(group, queue);
                return picked;
            }
            // Gruppe neu mischen, wenn alle Einträge durch sind
            const fullGroup = byGroup.get(group) ?? [];
            queue = shuffle(fullGroup);
            const freshIndex = queue.findIndex((candidate) => !excludeItem ||
                (candidate.id !== excludeItem.id &&
                    candidate.value !== excludeItem.value));
            const idx = freshIndex >= 0 ? freshIndex : 0;
            const [picked] = queue.splice(idx, 1);
            groupQueues.set(group, queue);
            return picked;
        };
        const pairs = [];
        let currentGroup = groupOrder[0];
        let chainCount = 0;
        let previousRight = null;
        for (let i = 0; i < count; i++) {
            const remainingInCurrent = (groupQueues.get(currentGroup) ?? []).filter((item) => !previousRight ||
                (item.id !== previousRight.id && item.value !== previousRight.value));
            const shouldSwitchGroup = !previousRight ||
                chainCount >= MAX_CHAIN_IN_SAME_GROUP ||
                remainingInCurrent.length === 0;
            if (shouldSwitchGroup) {
                if (i > 0) {
                    groupCursor = (groupCursor + 1) % groupOrder.length;
                    currentGroup = groupOrder[groupCursor];
                }
                const left = drawFromGroup(currentGroup);
                if (!left)
                    continue;
                const right = drawFromGroup(currentGroup, left);
                if (!right)
                    continue;
                pairs.push({ left, right });
                previousRight = right;
                chainCount = 1;
            }
            else {
                const left = previousRight;
                if (!left)
                    continue;
                const right = drawFromGroup(currentGroup, left);
                if (!right)
                    continue;
                pairs.push({ left, right });
                previousRight = right;
                chainCount += 1;
            }
        }
        return pairs;
    }
    startMatch() {
        this.clearTimer();
        this.matchPairs = this.generateMatchPairs(this.settings.rounds);
        this.roundIndex = 0;
        this.matchScores.clear();
        this.correctCounts.clear();
        this.currentStreaks.clear();
        this.bestStreaks.clear();
        this.roundDeltas.clear();
        for (const p of this.ctx.getPlayers()) {
            this.matchScores.set(p.id, 0);
            this.correctCounts.set(p.id, 0);
            this.currentStreaks.set(p.id, 0);
            this.bestStreaks.set(p.id, 0);
            this.roundDeltas.set(p.id, 0);
        }
        this.startRound();
    }
    startRound() {
        this.clearTimer();
        this.phase = 'GUESS';
        this.guesses.clear();
        this.lastRoundReveals = [];
        this.roundDeltas.clear();
        for (const p of this.ctx.getPlayers()) {
            if (!this.matchScores.has(p.id))
                this.matchScores.set(p.id, 0);
            if (!this.correctCounts.has(p.id))
                this.correctCounts.set(p.id, 0);
            if (!this.currentStreaks.has(p.id))
                this.currentStreaks.set(p.id, 0);
            if (!this.bestStreaks.has(p.id))
                this.bestStreaks.set(p.id, 0);
            this.roundDeltas.set(p.id, 0);
        }
        this.endsAt = Date.now() + GUESS_DURATION_MS;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            if (this.phase === 'GUESS') {
                this.transitionToReveal();
            }
        }, GUESS_DURATION_MS);
        this.ctx.broadcastState();
    }
    handleSubmitGuess(playerId, payload) {
        if (this.phase !== 'GUESS') {
            return { ok: false, error: 'Die Tippzeit ist bereits vorbei.' };
        }
        if (this.guesses.has(playerId)) {
            return { ok: false, error: 'Du hast deinen Tipp bereits eingeloggt.' };
        }
        const choice = typeof payload === 'object' &&
            payload !== null &&
            'choice' in payload &&
            (payload.choice === 'higher' ||
                payload.choice === 'lower')
            ? (payload.choice)
            : null;
        if (!choice) {
            return { ok: false, error: 'Bitte wähle „Höher“ oder „Tiefer“.' };
        }
        this.guesses.set(playerId, choice);
        const connectedIds = this.ctx
            .getPlayers()
            .filter((p) => p.connected)
            .map((p) => p.id);
        const allGuessed = connectedIds.length > 0 &&
            connectedIds.every((id) => this.guesses.has(id));
        if (allGuessed) {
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
        const pair = this.matchPairs[this.roundIndex];
        const correctChoice = pair.right.value > pair.left.value ? 'higher' : 'lower';
        const players = this.ctx.getPlayers();
        const reveals = [];
        for (const p of players) {
            const choice = this.guesses.get(p.id) ?? null;
            const isCorrect = choice === correctChoice;
            let points = 0;
            let streakBonus = 0;
            let newStreak = 0;
            if (isCorrect) {
                newStreak = (this.currentStreaks.get(p.id) ?? 0) + 1;
                this.currentStreaks.set(p.id, newStreak);
                const prevBest = this.bestStreaks.get(p.id) ?? 0;
                if (newStreak > prevBest) {
                    this.bestStreaks.set(p.id, newStreak);
                }
                // +150 Streak-Bonus ab 2 Richtigen in Folge, gedeckelt auf +600
                streakBonus =
                    newStreak >= 2
                        ? Math.min(STREAK_BONUS_CAP, (newStreak - 1) * STREAK_BONUS_STEP)
                        : 0;
                points = BASE_CORRECT_POINTS + streakBonus;
                this.correctCounts.set(p.id, (this.correctCounts.get(p.id) ?? 0) + 1);
                this.matchScores.set(p.id, (this.matchScores.get(p.id) ?? 0) + points);
                this.ctx.addScore(p.id, points);
            }
            else {
                this.currentStreaks.set(p.id, 0);
            }
            this.roundDeltas.set(p.id, points);
            reveals.push({
                playerId: p.id,
                name: p.name,
                choice,
                isCorrect,
                points,
                streakBonus,
                currentStreak: newStreak,
            });
        }
        reveals.sort((a, b) => b.points - a.points);
        this.lastRoundReveals = reveals;
        // Automatisch nach 4 Sekunden zur nächsten Karte (Host kann jederzeit überspringen)
        this.endsAt = Date.now() + REVEAL_DURATION_MS;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            if (this.phase === 'REVEAL') {
                this.advanceAfterReveal();
            }
        }, REVEAL_DURATION_MS);
        this.ctx.broadcastState();
    }
    handleHostNextCard(playerId) {
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host kann sofort weiterschalten.' };
        }
        if (this.phase !== 'REVEAL') {
            return { ok: false, error: 'Aktuell ist kein Kartenwechsel möglich.' };
        }
        this.advanceAfterReveal();
        return { ok: true };
    }
    advanceAfterReveal() {
        this.clearTimer();
        if (this.roundIndex + 1 < this.matchPairs.length) {
            this.roundIndex += 1;
            this.startRound();
        }
        else {
            this.phase = 'RESULT';
            this.endsAt = null;
            this.ctx.broadcastState();
        }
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
    clearTimer() {
        if (this.phaseTimer) {
            this.ctx.cancelTimer(this.phaseTimer);
            this.phaseTimer = null;
        }
    }
}
exports.HigherLowerGame = HigherLowerGame;
