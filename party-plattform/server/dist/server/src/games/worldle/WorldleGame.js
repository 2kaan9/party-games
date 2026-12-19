"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorldleGame = void 0;
const worldle_countries_json_1 = __importDefault(require("../../data/worldle_countries.json"));
const GUESS_DURATION_MS = 60 * 1000;
const REVEAL_DURATION_MS = 5 * 1000;
const MAX_ATTEMPTS = 6;
const ATTEMPT_BASE_POINTS = [1000, 850, 700, 550, 400, 250];
const MAX_TIME_BONUS = 150;
const DIRECTION_ARROWS = ['⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️'];
function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) *
            Math.cos(toRad(lat2)) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
}
function bearingArrow(lat1, lon1, lat2, lon2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const phi1 = toRad(lat1);
    const phi2 = toRad(lat2);
    const dLon = toRad(lon2 - lon1);
    const y = Math.sin(dLon) * Math.cos(phi2);
    const x = Math.cos(phi1) * Math.sin(phi2) -
        Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
    const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    const index = Math.round(deg / 45) % 8;
    return DIRECTION_ARROWS[index];
}
// Fasst Nord-, Süd- und Mittelamerika zur groben Region "Amerika" zusammen
function toBroadRegion(continent) {
    if (continent === 'Nordamerika' ||
        continent === 'Südamerika' ||
        continent === 'Mittelamerika') {
        return 'Amerika';
    }
    return continent;
}
// Exakte Einwohner-Größenordnungen für Stufe 1
function getPopulationBracket(popMio) {
    if (popMio < 15)
        return '< 15 Mio.';
    if (popMio < 60)
        return '15–60 Mio.';
    if (popMio <= 150)
        return '60–150 Mio.';
    return '> 150 Mio.';
}
class WorldleGame {
    ctx;
    id = 'worldle';
    settings;
    allCountries;
    countryByCode;
    countryChoices;
    targetDeck = [];
    deckCursor = 0;
    matchTargets = [];
    roundIndex = 0;
    phase = 'GUESS';
    roundStartedAt = 0;
    roundEndsAt = 0;
    endsAt = null;
    phaseTimer = null;
    records = new Map();
    lastRoundReveals = [];
    roundDeltas = new Map();
    matchScores = new Map();
    solvedCounts = new Map();
    constructor(ctx, settings) {
        this.ctx = ctx;
        const rawRounds = Number(settings?.rounds ?? 5);
        const rounds = [3, 5, 8].includes(rawRounds)
            ? rawRounds
            : 5;
        // Standard: 'easy' (bekannte Länder)
        this.settings = {
            rounds,
            difficulty: settings?.difficulty === 'mixed' ? 'mixed' : 'easy',
        };
        this.allCountries = worldle_countries_json_1.default;
        this.countryByCode = new Map(this.allCountries.map((c) => [c.code.toUpperCase(), c]));
        this.countryChoices = [...this.allCountries]
            .sort((a, b) => a.name.localeCompare(b.name, 'de'))
            .map((c) => ({ code: c.code, name: c.name }));
    }
    start() {
        this.targetDeck = this.buildTargetDeck();
        this.deckCursor = 0;
        this.startMatch();
    }
    destroy() {
        this.clearTimer();
    }
    handleAction(playerId, actionType, payload) {
        switch (actionType) {
            case 'submit_guess':
                return this.handleSubmitGuess(playerId, payload);
            case 'next_country':
                return this.handleHostNextCountry(playerId);
            case 'play_again':
                return this.handlePlayAgain(playerId);
            default:
                return { ok: false, error: 'Unbekannte Spielaktion.' };
        }
    }
    // =========================================================================
    // ANTI-CHEAT:
    // - In GUESS verlassen code, name, lat, lon des Ziellands NIEMALS den Server!
    // - Jeder Hinweis wird individuell nach den eigenen Fehlversuchen freigeschaltet:
    //   0 Fehlversuche -> alle Hinweise null
    //   >= 1 -> Einwohner-Größenordnung
    //   >= 2 -> Grobe Region (Amerika, Europa, Afrika, Asien, Ozeanien)
    //   >= 3 -> Anfangsbuchstabe des Ziellands
    //   >= 4 -> Hauptstadt des Ziellands
    // =========================================================================
    getClientState(playerId) {
        const players = this.ctx.getPlayers();
        const target = this.matchTargets[this.roundIndex];
        const isReveal = this.phase === 'REVEAL';
        const isResult = this.phase === 'RESULT';
        const totalRounds = this.matchTargets.length;
        const myRecord = this.records.get(playerId) ?? {
            guesses: [],
            solved: false,
            solvedAt: null,
            solveTimeMs: null,
            points: 0,
        };
        const wrongAttempts = myRecord.guesses.filter((g) => !g.isCorrect).length;
        const populationHint = target && !isResult && (isReveal || wrongAttempts >= 1)
            ? getPopulationBracket(target.populationMio)
            : null;
        const regionHint = target && !isResult && (isReveal || wrongAttempts >= 2)
            ? toBroadRegion(target.continent)
            : null;
        const firstLetterHint = target && !isResult && (isReveal || wrongAttempts >= 3)
            ? target.name.charAt(0).toUpperCase()
            : null;
        const capitalHint = target && !isResult && (isReveal || wrongAttempts >= 4)
            ? target.capital
            : null;
        const playerProgress = players.map((p) => {
            const rec = this.records.get(p.id);
            const attemptsUsed = rec ? rec.guesses.length : 0;
            const solved = rec ? rec.solved : false;
            const exhausted = !solved && attemptsUsed >= MAX_ATTEMPTS;
            return {
                playerId: p.id,
                name: p.name,
                attemptsUsed,
                solved,
                exhausted,
            };
        });
        const leaderboard = players
            .map((p) => ({
            playerId: p.id,
            name: p.name,
            roundDelta: this.roundDeltas.get(p.id) ?? 0,
            matchScore: this.matchScores.get(p.id) ?? 0,
            solvedCount: this.solvedCounts.get(p.id) ?? 0,
            totalRounds,
        }))
            .sort((a, b) => {
            if (b.matchScore !== a.matchScore)
                return b.matchScore - a.matchScore;
            return b.solvedCount - a.solvedCount;
        });
        return {
            phase: this.phase,
            round: Math.min(this.roundIndex + 1, Math.max(1, totalRounds)),
            totalRounds,
            settings: this.settings,
            maxAttempts: MAX_ATTEMPTS,
            guessDurationMs: GUESS_DURATION_MS,
            endsAt: this.endsAt,
            populationHint,
            regionHint,
            firstLetterHint,
            capitalHint,
            countryChoices: this.countryChoices,
            myGuesses: myRecord.guesses,
            mySolved: myRecord.solved,
            myExhausted: !myRecord.solved && myRecord.guesses.length >= MAX_ATTEMPTS,
            playerProgress,
            revealedCountry: isReveal && target
                ? {
                    code: target.code,
                    name: target.name,
                    continent: toBroadRegion(target.continent),
                    capital: target.capital,
                    populationMio: target.populationMio,
                }
                : null,
            playerReveals: isReveal ? this.lastRoundReveals : [],
            leaderboard: isReveal || isResult ? leaderboard : [],
        };
    }
    buildTargetDeck() {
        const pool = this.settings.difficulty === 'easy'
            ? this.allCountries.filter((c) => c.difficulty === 'easy')
            : this.allCountries;
        return shuffle(pool);
    }
    drawTargets(count) {
        const picked = [];
        for (let i = 0; i < count; i++) {
            if (this.deckCursor >= this.targetDeck.length) {
                this.targetDeck = this.buildTargetDeck();
                this.deckCursor = 0;
            }
            picked.push(this.targetDeck[this.deckCursor]);
            this.deckCursor += 1;
        }
        return picked;
    }
    startMatch() {
        this.clearTimer();
        this.matchTargets = this.drawTargets(this.settings.rounds);
        this.roundIndex = 0;
        this.matchScores.clear();
        this.solvedCounts.clear();
        this.roundDeltas.clear();
        for (const p of this.ctx.getPlayers()) {
            this.matchScores.set(p.id, 0);
            this.solvedCounts.set(p.id, 0);
            this.roundDeltas.set(p.id, 0);
        }
        this.startRound();
    }
    startRound() {
        this.clearTimer();
        this.phase = 'GUESS';
        this.records.clear();
        this.lastRoundReveals = [];
        this.roundDeltas.clear();
        for (const p of this.ctx.getPlayers()) {
            if (!this.matchScores.has(p.id))
                this.matchScores.set(p.id, 0);
            if (!this.solvedCounts.has(p.id))
                this.solvedCounts.set(p.id, 0);
            this.roundDeltas.set(p.id, 0);
            this.records.set(p.id, {
                guesses: [],
                solved: false,
                solvedAt: null,
                solveTimeMs: null,
                points: 0,
            });
        }
        const now = Date.now();
        this.roundStartedAt = now;
        this.roundEndsAt = now + GUESS_DURATION_MS;
        this.endsAt = this.roundEndsAt;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            if (this.phase === 'GUESS') {
                this.transitionToReveal();
            }
        }, GUESS_DURATION_MS);
        this.ctx.broadcastState();
    }
    handleSubmitGuess(playerId, payload) {
        if (this.phase !== 'GUESS') {
            return { ok: false, error: 'Die Ratephase ist bereits vorbei.' };
        }
        let record = this.records.get(playerId);
        if (!record) {
            record = {
                guesses: [],
                solved: false,
                solvedAt: null,
                solveTimeMs: null,
                points: 0,
            };
            this.records.set(playerId, record);
        }
        if (record.solved) {
            return { ok: false, error: 'Du hast das gesuchte Land bereits erraten.' };
        }
        if (record.guesses.length >= MAX_ATTEMPTS) {
            return { ok: false, error: 'Alle 6 Versuche sind bereits aufgebraucht.' };
        }
        const rawCode = typeof payload === 'object' &&
            payload !== null &&
            'countryCode' in payload &&
            typeof payload.countryCode === 'string'
            ? payload.countryCode.trim().toUpperCase()
            : '';
        const guessedCountry = this.countryByCode.get(rawCode);
        if (!guessedCountry) {
            return { ok: false, error: 'Bitte wähle ein gültiges Land aus der Liste.' };
        }
        if (record.guesses.some((g) => g.countryCode === guessedCountry.code)) {
            return { ok: false, error: `Du hast ${guessedCountry.name} bereits getippt.` };
        }
        const target = this.matchTargets[this.roundIndex];
        const now = Date.now();
        const isCorrect = guessedCountry.code === target.code;
        const distanceKm = isCorrect
            ? 0
            : haversineKm(guessedCountry.lat, guessedCountry.lon, target.lat, target.lon);
        const directionArrow = isCorrect
            ? '🎯'
            : bearingArrow(guessedCountry.lat, guessedCountry.lon, target.lat, target.lon);
        const proximityPercent = isCorrect
            ? 100
            : Math.max(0, Math.round(100 * (1 - distanceKm / 20000)));
        record.guesses.push({
            countryCode: guessedCountry.code,
            countryName: guessedCountry.name,
            distanceKm,
            directionArrow,
            proximityPercent,
            isCorrect,
        });
        if (isCorrect) {
            record.solved = true;
            record.solvedAt = now;
            record.solveTimeMs = Math.max(0, now - this.roundStartedAt);
            const attemptIdx = Math.min(ATTEMPT_BASE_POINTS.length - 1, Math.max(0, record.guesses.length - 1));
            const basePoints = ATTEMPT_BASE_POINTS[attemptIdx];
            const remainingMs = Math.max(0, this.roundEndsAt - now);
            const timeBonus = Math.min(MAX_TIME_BONUS, Math.max(0, Math.round(MAX_TIME_BONUS * (remainingMs / GUESS_DURATION_MS))));
            record.points = basePoints + timeBonus;
        }
        const connectedIds = this.ctx
            .getPlayers()
            .filter((p) => p.connected)
            .map((p) => p.id);
        const allDone = connectedIds.length > 0 &&
            connectedIds.every((id) => {
                const rec = this.records.get(id);
                return Boolean(rec && (rec.solved || rec.guesses.length >= MAX_ATTEMPTS));
            });
        if (allDone) {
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
        const players = this.ctx.getPlayers();
        const reveals = [];
        for (const p of players) {
            const rec = this.records.get(p.id);
            const solved = Boolean(rec?.solved);
            const points = solved && rec ? rec.points : 0;
            this.roundDeltas.set(p.id, points);
            if (solved && points > 0) {
                this.solvedCounts.set(p.id, (this.solvedCounts.get(p.id) ?? 0) + 1);
                this.matchScores.set(p.id, (this.matchScores.get(p.id) ?? 0) + points);
                this.ctx.addScore(p.id, points);
            }
            reveals.push({
                playerId: p.id,
                name: p.name,
                solved,
                attemptsUsed: rec ? rec.guesses.length : 0,
                solveTimeMs: rec ? rec.solveTimeMs : null,
                points,
            });
        }
        reveals.sort((a, b) => {
            if (b.points !== a.points)
                return b.points - a.points;
            if (a.solved !== b.solved)
                return a.solved ? -1 : 1;
            return (a.solveTimeMs ?? Infinity) - (b.solveTimeMs ?? Infinity);
        });
        this.lastRoundReveals = reveals;
        this.endsAt = Date.now() + REVEAL_DURATION_MS;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
            if (this.phase === 'REVEAL') {
                this.advanceAfterReveal();
            }
        }, REVEAL_DURATION_MS);
        this.ctx.broadcastState();
    }
    handleHostNextCountry(playerId) {
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host kann sofort weiterschalten.' };
        }
        if (this.phase !== 'REVEAL') {
            return { ok: false, error: 'Aktuell ist kein Rundenwechsel möglich.' };
        }
        this.advanceAfterReveal();
        return { ok: true };
    }
    advanceAfterReveal() {
        this.clearTimer();
        if (this.roundIndex + 1 < this.matchTargets.length) {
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
exports.WorldleGame = WorldleGame;
