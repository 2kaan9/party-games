"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CodenamesGame = void 0;
const codenames_normal_json_1 = __importDefault(require("../../data/codenames_normal.json"));
const codenames_anime_json_1 = __importDefault(require("../../data/codenames_anime.json"));
const BOARD_SIZE = 25;
const POINTS_WIN = 1000;
function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
function oppositeTeam(team) {
    return team === 'red' ? 'blue' : 'red';
}
class CodenamesGame {
    ctx;
    id = 'codenames';
    settings;
    assignments = new Map();
    wordDeck = [];
    deckCursor = 0;
    round = 0;
    phase = 'CLUE';
    startingTeam = 'red';
    activeTeam = 'red';
    board = [];
    currentClue = null;
    guessesRemaining = 0;
    logs = [];
    winnerTeam = null;
    winReason = null;
    roundDeltas = new Map();
    matchScores = new Map();
    constructor(ctx, settings, initialAssignments) {
        this.ctx = ctx;
        this.settings = {
            theme: settings?.theme ?? 'normal',
            assassinEnabled: settings?.assassinEnabled ?? true,
        };
        if (initialAssignments) {
            for (const [pid, assign] of Object.entries(initialAssignments)) {
                this.assignments.set(pid, { ...assign });
            }
        }
    }
    start() {
        this.wordDeck = this.buildWordDeck();
        this.deckCursor = 0;
        this.round = 0;
        for (const p of this.ctx.getPlayers()) {
            this.matchScores.set(p.id, 0);
        }
        this.ensureValidAssignments();
        this.startRound();
    }
    destroy() {
        // Keine offenen Timer vorhanden
    }
    handleAction(playerId, actionType, payload) {
        switch (actionType) {
            case 'submit_clue':
                return this.handleSubmitClue(playerId, payload);
            case 'pick_card':
                return this.handlePickCard(playerId, payload);
            case 'end_turn':
                return this.handleEndTurn(playerId);
            case 'next_round':
                return this.handleNextRound(playerId, payload);
            default:
                return { ok: false, error: 'Unbekannte Spielaktion.' };
        }
    }
    // =========================================================================
    // ANTI-CHEAT: Unaufgedeckte Kartenfarben verlassen den Server NIEMALS
    // an Ermittler-Sockets – nur Geheimdienstchefs (oder ab RESULT) erhalten sie!
    // =========================================================================
    getClientState(playerId) {
        const players = this.ctx.getPlayers();
        const myAssign = this.assignments.get(playerId) ?? {
            team: 'red',
            role: 'operative',
        };
        const canSeeSecretColors = myAssign.role === 'spymaster' || this.phase === 'RESULT';
        const clientBoard = this.board.map((card) => ({
            index: card.index,
            word: card.word,
            revealed: card.revealed,
            revealedByTeam: card.revealedByTeam,
            color: card.revealed || canSeeSecretColors ? card.color : null,
        }));
        const teamPlayers = players.map((p) => {
            const assign = this.assignments.get(p.id) ?? {
                team: 'red',
                role: 'operative',
            };
            return {
                playerId: p.id,
                name: p.name,
                connected: p.connected,
                team: assign.team,
                role: assign.role,
            };
        });
        const redRemaining = this.board.filter((c) => c.color === 'red' && !c.revealed).length;
        const blueRemaining = this.board.filter((c) => c.color === 'blue' && !c.revealed).length;
        let roundSummary = [];
        if (this.phase === 'RESULT') {
            roundSummary = players
                .map((p) => ({
                playerId: p.id,
                name: p.name,
                team: this.assignments.get(p.id)?.team ?? 'red',
                roundDelta: this.roundDeltas.get(p.id) ?? 0,
                matchScore: this.matchScores.get(p.id) ?? 0,
            }))
                .sort((a, b) => b.matchScore - a.matchScore);
        }
        return {
            phase: this.phase,
            round: this.round,
            settings: this.settings,
            startingTeam: this.startingTeam,
            activeTeam: this.activeTeam,
            myTeam: myAssign.team,
            myRole: myAssign.role,
            board: clientBoard,
            redRemaining,
            blueRemaining,
            currentClue: this.currentClue,
            guessesRemaining: this.guessesRemaining,
            players: teamPlayers,
            logs: this.logs.slice(-8),
            winnerTeam: this.phase === 'RESULT' ? this.winnerTeam : null,
            winReason: this.phase === 'RESULT' ? this.winReason : null,
            roundSummary,
        };
    }
    buildWordDeck() {
        const normalPool = codenames_normal_json_1.default;
        const animePool = codenames_anime_json_1.default;
        if (this.settings.theme === 'normal')
            return shuffle(normalPool);
        if (this.settings.theme === 'anime')
            return shuffle(animePool);
        return shuffle([...normalPool, ...animePool]);
    }
    drawBoardWords() {
        if (this.deckCursor + BOARD_SIZE > this.wordDeck.length) {
            this.wordDeck = this.buildWordDeck();
            this.deckCursor = 0;
        }
        const slice = this.wordDeck.slice(this.deckCursor, this.deckCursor + BOARD_SIZE);
        this.deckCursor += BOARD_SIZE;
        return slice;
    }
    ensureValidAssignments() {
        const players = this.ctx.getPlayers();
        for (const p of players) {
            if (!this.assignments.has(p.id)) {
                const redCount = Array.from(this.assignments.values()).filter((a) => a.team === 'red').length;
                const blueCount = Array.from(this.assignments.values()).filter((a) => a.team === 'blue').length;
                this.assignments.set(p.id, {
                    team: redCount <= blueCount ? 'red' : 'blue',
                    role: 'operative',
                });
            }
        }
        // Sicherstellen, dass jedes Team genau 1 Spymaster hat
        for (const team of ['red', 'blue']) {
            const members = players.filter((p) => this.assignments.get(p.id)?.team === team);
            const spymasters = members.filter((p) => this.assignments.get(p.id)?.role === 'spymaster');
            if (spymasters.length === 0 && members.length > 0) {
                this.assignments.set(members[0].id, { team, role: 'spymaster' });
            }
            else if (spymasters.length > 1) {
                spymasters.slice(1).forEach((extra) => {
                    this.assignments.set(extra.id, { team, role: 'operative' });
                });
            }
        }
    }
    startRound() {
        this.round += 1;
        this.phase = 'CLUE';
        this.startingTeam =
            this.round === 1
                ? Math.random() < 0.5
                    ? 'red'
                    : 'blue'
                : oppositeTeam(this.startingTeam);
        this.activeTeam = this.startingTeam;
        this.currentClue = null;
        this.guessesRemaining = 0;
        this.logs = [];
        this.winnerTeam = null;
        this.winReason = null;
        this.roundDeltas.clear();
        const words = this.drawBoardWords();
        const secondTeam = oppositeTeam(this.startingTeam);
        // 9 Startteam, 8 Gegner, 1 Attentäter (optional), Rest Neutral
        const colors = [
            ...Array(9).fill(this.startingTeam),
            ...Array(8).fill(secondTeam),
            ...(this.settings.assassinEnabled
                ? ['assassin']
                : ['neutral']),
            ...Array(7).fill('neutral'),
        ];
        const shuffledColors = shuffle(colors);
        this.board = words.map((entry, index) => ({
            index,
            word: entry.word,
            color: shuffledColors[index],
            revealed: false,
            revealedByTeam: null,
        }));
        this.pushLog(`Runde ${this.round} gestartet – Team ${this.startingTeam === 'red' ? 'Rot' : 'Blau'} beginnt (9 Karten).`);
        this.ctx.broadcastState();
    }
    handleSubmitClue(playerId, payload) {
        if (this.phase !== 'CLUE') {
            return { ok: false, error: 'Aktuell wird kein Hinweis erwartet.' };
        }
        const assign = this.assignments.get(playerId);
        if (!assign || assign.team !== this.activeTeam || assign.role !== 'spymaster') {
            return {
                ok: false,
                error: 'Nur der Geheimdienstchef des aktiven Teams darf den Hinweis geben.',
            };
        }
        const rawWord = typeof payload === 'object' &&
            payload !== null &&
            'word' in payload &&
            typeof payload.word === 'string'
            ? payload.word
            : '';
        const rawCount = typeof payload === 'object' &&
            payload !== null &&
            'count' in payload &&
            typeof payload.count === 'number'
            ? payload.count
            : NaN;
        const count = Math.round(rawCount);
        if (!Number.isFinite(count) || count < 1 || count > 9) {
            return { ok: false, error: 'Bitte wähle eine Zahl zwischen 1 und 9.' };
        }
        const cleanWord = rawWord.trim().slice(0, 30);
        if (cleanWord.length > 0) {
            if (/\s/.test(cleanWord)) {
                return {
                    ok: false,
                    error: 'Bitte gib genau EIN Wort ohne Leerzeichen ein (oder lass das Feld leer für Call-Ansage).',
                };
            }
            const lower = cleanWord.toLowerCase();
            const matchesBoardWord = this.board.some((c) => !c.revealed && c.word.toLowerCase() === lower);
            if (matchesBoardWord) {
                return {
                    ok: false,
                    error: `„${cleanWord}“ liegt noch unaufgedeckt auf dem Spielfeld!`,
                };
            }
        }
        const spymaster = this.ctx.getPlayers().find((p) => p.id === playerId);
        this.currentClue = {
            word: cleanWord.length > 0 ? cleanWord.toUpperCase() : null,
            count,
            team: this.activeTeam,
            spymasterName: spymaster?.name ?? 'Geheimdienstchef',
        };
        this.guessesRemaining = count + 1;
        this.phase = 'GUESS';
        const teamLabel = this.activeTeam === 'red' ? 'Rot' : 'Blau';
        this.pushLog(`Chef (${teamLabel}): ${this.currentClue.word ?? '(Im Call)'} · ${count}`);
        this.ctx.broadcastState();
        return { ok: true };
    }
    handlePickCard(playerId, payload) {
        if (this.phase !== 'GUESS') {
            return { ok: false, error: 'Aktuell können keine Karten aufgedeckt werden.' };
        }
        const assign = this.assignments.get(playerId);
        if (!assign || assign.team !== this.activeTeam || assign.role !== 'operative') {
            return {
                ok: false,
                error: 'Nur die Ermittler des aktiven Teams dürfen Karten anklicken.',
            };
        }
        const cardIndex = typeof payload === 'object' &&
            payload !== null &&
            'cardIndex' in payload &&
            typeof payload.cardIndex === 'number'
            ? payload.cardIndex
            : -1;
        const card = this.board[cardIndex];
        if (!card) {
            return { ok: false, error: 'Ungültige Karte.' };
        }
        if (card.revealed) {
            return { ok: false, error: 'Diese Karte ist bereits aufgedeckt.' };
        }
        card.revealed = true;
        card.revealedByTeam = this.activeTeam;
        const actor = this.ctx.getPlayers().find((p) => p.id === playerId);
        const actorName = actor?.name ?? 'Ermittler';
        const opponent = oppositeTeam(this.activeTeam);
        // 1. Attentäter getroffen -> sofortige Niederlage!
        if (card.color === 'assassin') {
            this.pushLog(`${actorName} deckt „${card.word}“ auf – ATTENTÄTER!`);
            this.finishRound(opponent, 'ASSASSIN');
            return { ok: true };
        }
        // 2. Eigene Teamfarbe
        if (card.color === this.activeTeam) {
            this.pushLog(`${actorName} trifft „${card.word}“ (Treffer!).`);
            const ownRemaining = this.board.filter((c) => c.color === this.activeTeam && !c.revealed).length;
            if (ownRemaining === 0) {
                this.finishRound(this.activeTeam, 'ALL_FOUND');
                return { ok: true };
            }
            this.guessesRemaining -= 1;
            if (this.guessesRemaining <= 0) {
                this.switchTurnTo(opponent);
            }
            else {
                this.ctx.broadcastState();
            }
            return { ok: true };
        }
        // 3. Gegnerische Karte
        if (card.color === opponent) {
            this.pushLog(`${actorName} deckt „${card.word}“ auf – Karte des Gegners!`);
            const opponentRemaining = this.board.filter((c) => c.color === opponent && !c.revealed).length;
            if (opponentRemaining === 0) {
                this.finishRound(opponent, 'OPPONENT_COMPLETED');
                return { ok: true };
            }
            this.switchTurnTo(opponent);
            return { ok: true };
        }
        // 4. Neutrale Karte
        this.pushLog(`${actorName} deckt „${card.word}“ auf (Neutral).`);
        this.switchTurnTo(opponent);
        return { ok: true };
    }
    handleEndTurn(playerId) {
        if (this.phase !== 'GUESS') {
            return { ok: false, error: 'Der Zug kann aktuell nicht beendet werden.' };
        }
        const assign = this.assignments.get(playerId);
        const isActiveOperative = assign?.team === this.activeTeam && assign?.role === 'operative';
        const isHost = playerId === this.ctx.getHostId();
        if (!isActiveOperative && !isHost) {
            return {
                ok: false,
                error: 'Nur Ermittler des aktiven Teams (oder der Host) können den Zug beenden.',
            };
        }
        const teamLabel = this.activeTeam === 'red' ? 'Rot' : 'Blau';
        this.pushLog(`Team ${teamLabel} beendet den Zug freiwillig.`);
        this.switchTurnTo(oppositeTeam(this.activeTeam));
        return { ok: true };
    }
    switchTurnTo(nextTeam) {
        this.activeTeam = nextTeam;
        this.phase = 'CLUE';
        this.currentClue = null;
        this.guessesRemaining = 0;
        this.ctx.broadcastState();
    }
    finishRound(winner, reason) {
        this.phase = 'RESULT';
        this.winnerTeam = winner;
        this.winReason = reason;
        this.currentClue = null;
        this.guessesRemaining = 0;
        const players = this.ctx.getPlayers();
        for (const p of players) {
            this.roundDeltas.set(p.id, 0);
            const assign = this.assignments.get(p.id);
            if (assign?.team === winner) {
                this.roundDeltas.set(p.id, POINTS_WIN);
                this.matchScores.set(p.id, (this.matchScores.get(p.id) ?? 0) + POINTS_WIN);
                this.ctx.addScore(p.id, POINTS_WIN);
            }
        }
        this.ctx.broadcastState();
    }
    handleNextRound(playerId, payload) {
        if (playerId !== this.ctx.getHostId()) {
            return { ok: false, error: 'Nur der Host kann eine neue Runde starten.' };
        }
        if (this.phase !== 'RESULT') {
            return { ok: false, error: 'Aktuell ist kein Rundenwechsel möglich.' };
        }
        const rotateSpymasters = typeof payload === 'object' &&
            payload !== null &&
            'rotateSpymasters' in payload &&
            Boolean(payload.rotateSpymasters);
        if (rotateSpymasters) {
            this.rotateTeamSpymasters();
        }
        this.ensureValidAssignments();
        this.startRound();
        return { ok: true };
    }
    rotateTeamSpymasters() {
        const players = this.ctx.getPlayers();
        for (const team of ['red', 'blue']) {
            const members = players.filter((p) => this.assignments.get(p.id)?.team === team);
            if (members.length < 2)
                continue;
            const currentIdx = members.findIndex((p) => this.assignments.get(p.id)?.role === 'spymaster');
            const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % members.length : 0;
            members.forEach((m, idx) => {
                this.assignments.set(m.id, {
                    team,
                    role: idx === nextIdx ? 'spymaster' : 'operative',
                });
            });
        }
    }
    pushLog(text) {
        this.logs.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            text,
        });
    }
}
exports.CodenamesGame = CodenamesGame;
