import {
  ActionResult,
  WordleClientState,
  WordleGuessRow,
  WordleLetterStatus,
  WordlePhase,
  WordlePlayerProgress,
  WordlePlayerReveal,
  WordlePlayerSummary,
  WordleSettings,
} from '../../../../shared/types';
import { GameContext, GameModule } from '../../core/GameModule';
import normalWordsRaw from '../../data/wordle_normal.json';
import animeWordsRaw from '../../data/wordle_anime.json';

interface WordleWordEntry {
  id: string;
  theme: 'normal' | 'anime';
  word: string;
  length: 5 | 6;
}

interface PlayerRoundRecord {
  guesses: WordleGuessRow[];
  solved: boolean;
  solvedAt: number | null;
  solveTimeMs: number | null;
  basePoints: number;
}

const GUESS_DURATION_MS = 90 * 1000;
const MAX_ATTEMPTS = 6;
const ATTEMPT_POINTS = [1000, 850, 700, 550, 400, 250];
const SPEED_BONUS_POINTS = 100;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Normalisiert Benutzereingaben sauber auf A-Z (inkl. Ä->AE, Ö->OE, Ü->UE, ß->SS)
function normalizeGuess(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/Ä/g, 'AE')
    .replace(/Ö/g, 'OE')
    .replace(/Ü/g, 'UE')
    .replace(/ß/g, 'SS')
    .replace(/[^A-Z]/g, '');
}

// Korrekte 2-Pass Wordle-Auswertung mit exakter Duplikat-Logik:
// Enthält das Zielwort einen Buchstaben nur 1×, wird ein zweiter gleicher Buchstabe
// im Tipp NIEMALS zusätzlich gelb markiert.
function evaluateWordleGuess(guess: string, target: string): WordleLetterStatus[] {
  const len = target.length;
  const statuses: WordleLetterStatus[] = Array<WordleLetterStatus>(len).fill('absent');
  const remainingCounts = new Map<string, number>();

  // Pass 1: Exakte Treffer (Grün) markieren & Restbestand zählen
  for (let i = 0; i < len; i++) {
    if (guess[i] === target[i]) {
      statuses[i] = 'correct';
    } else {
      const ch = target[i];
      remainingCounts.set(ch, (remainingCounts.get(ch) ?? 0) + 1);
    }
  }

  // Pass 2: Vorhandene Buchstaben an falscher Stelle (Gelb) anhand Restbestand markieren
  for (let i = 0; i < len; i++) {
    if (statuses[i] === 'correct') continue;
    const ch = guess[i];
    const left = remainingCounts.get(ch) ?? 0;
    if (left > 0) {
      statuses[i] = 'present';
      remainingCounts.set(ch, left - 1);
    }
  }

  return statuses;
}

export class WordleGame implements GameModule {
  public readonly id = 'wordle' as const;

  private readonly settings: WordleSettings;
  private wordDeck: WordleWordEntry[] = [];
  private deckCursor = 0;

  private matchWords: WordleWordEntry[] = [];
  private roundIndex = 0; // 0-basiert
  private phase: WordlePhase = 'GUESS';

  private roundStartedAt = 0;
  private endsAt: number | null = null;
  private phaseTimer: NodeJS.Timeout | null = null;

  // Strikt serverseitige Runden- & Match-Daten
  private records = new Map<string, PlayerRoundRecord>();
  private lastRoundReveals: WordlePlayerReveal[] = [];

  private roundDeltas = new Map<string, number>();
  private matchScores = new Map<string, number>();
  private solvedCounts = new Map<string, number>();
  private totalSolvedAttempts = new Map<string, number>();

  constructor(
    private readonly ctx: GameContext,
    settings?: WordleSettings
  ) {
    const rawRounds = Number(settings?.rounds ?? 3);
    const rounds = ([3, 5, 7] as const).includes(rawRounds as 3 | 5 | 7)
      ? (rawRounds as 3 | 5 | 7)
      : 3;

    const rawLength = settings?.wordLength;
    const wordLength =
      rawLength === 5 || rawLength === 6 || rawLength === 'gemischt'
        ? rawLength
        : 5;

    this.settings = {
      theme: settings?.theme ?? 'normal',
      wordLength,
      rounds,
    };
  }

  public start(): void {
    this.wordDeck = this.buildDeck();
    this.deckCursor = 0;
    this.startMatch();
  }

  public destroy(): void {
    this.clearTimer();
  }

  public handleAction(
    playerId: string,
    actionType: string,
    payload: unknown
  ): ActionResult {
    switch (actionType) {
      case 'submit_guess':
        return this.handleSubmitGuess(playerId, payload);
      case 'next_round':
        return this.handleNextRound(playerId);
      case 'play_again':
        return this.handlePlayAgain(playerId);
      default:
        return { ok: false, error: 'Unbekannte Spielaktion.' };
    }
  }

  // =========================================================================
  // ANTI-CHEAT:
  // - revealedWord bleibt während GUESS strikt null!
  // - Jeder Spieler bekommt NUR seine eigenen getippten Wörter (myGuesses).
  // - Von anderen Spielern werden ausschließlich Farbmuster (patterns) ohne
  //   Buchstaben gesendet!
  // =========================================================================
  public getClientState(playerId: string): WordleClientState {
    const players = this.ctx.getPlayers();
    const targetEntry = this.matchWords[this.roundIndex];
    const isReveal = this.phase === 'REVEAL';
    const isResult = this.phase === 'RESULT';
    const totalRounds = this.matchWords.length;

    const myRecord = this.records.get(playerId) ?? {
      guesses: [],
      solved: false,
      solvedAt: null,
      solveTimeMs: null,
      basePoints: 0,
    };

    const playerProgress: WordlePlayerProgress[] = players.map((p) => {
      const rec = this.records.get(p.id);
      const guesses = rec ? rec.guesses : [];
      const solved = rec ? rec.solved : false;
      const exhausted = !solved && guesses.length >= MAX_ATTEMPTS;
      return {
        playerId: p.id,
        name: p.name,
        attemptsUsed: guesses.length,
        solved,
        exhausted,
        // Nur Farbmuster (keine Buchstaben!)
        patterns: guesses.map((g) => [...g.statuses]),
      };
    });

    const leaderboard: WordlePlayerSummary[] = players
      .map((p) => {
        const solvedCount = this.solvedCounts.get(p.id) ?? 0;
        const sumAttempts = this.totalSolvedAttempts.get(p.id) ?? 0;
        const avgAttempts =
          solvedCount > 0
            ? Math.round((sumAttempts / solvedCount) * 10) / 10
            : null;
        return {
          playerId: p.id,
          name: p.name,
          roundDelta: this.roundDeltas.get(p.id) ?? 0,
          matchScore: this.matchScores.get(p.id) ?? 0,
          solvedCount,
          totalRounds,
          avgAttempts,
        };
      })
      .sort((a, b) => {
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
        if (b.solvedCount !== a.solvedCount) return b.solvedCount - a.solvedCount;
        return (a.avgAttempts ?? 99) - (b.avgAttempts ?? 99);
      });

    return {
      phase: this.phase,
      round: Math.min(this.roundIndex + 1, Math.max(1, totalRounds)),
      totalRounds,
      settings: this.settings,
      wordLength: targetEntry ? targetEntry.word.length : 5,
      maxAttempts: MAX_ATTEMPTS,
      guessDurationMs: GUESS_DURATION_MS,
      endsAt: this.endsAt,
      myGuesses: myRecord.guesses,
      mySolved: myRecord.solved,
      myExhausted: !myRecord.solved && myRecord.guesses.length >= MAX_ATTEMPTS,
      playerProgress,
      // ANTI-CHEAT: Zielwort erst ab REVEAL!
      revealedWord: isReveal && targetEntry ? targetEntry.word : null,
      playerReveals: isReveal ? this.lastRoundReveals : [],
      leaderboard: isReveal || isResult ? leaderboard : [],
    };
  }

  private buildDeck(): WordleWordEntry[] {
    const normalPool = normalWordsRaw as WordleWordEntry[];
    const animePool = animeWordsRaw as WordleWordEntry[];

    let combined: WordleWordEntry[];
    if (this.settings.theme === 'normal') {
      combined = normalPool;
    } else if (this.settings.theme === 'anime') {
      combined = animePool;
    } else {
      combined = [...normalPool, ...animePool];
    }

    // Sicherheits-Filter: nur gültige A-Z Wörter mit gewünschter Länge
    const filtered = combined.filter((entry) => {
      const validFormat = /^[A-Z]{5,6}$/.test(entry.word);
      if (!validFormat) return false;
      if (this.settings.wordLength === 'gemischt') return true;
      return entry.word.length === this.settings.wordLength;
    });

    return shuffle(filtered);
  }

  private drawWords(count: number): WordleWordEntry[] {
    const picked: WordleWordEntry[] = [];
    for (let i = 0; i < count; i++) {
      if (this.deckCursor >= this.wordDeck.length) {
        this.wordDeck = this.buildDeck();
        this.deckCursor = 0;
      }
      picked.push(this.wordDeck[this.deckCursor]);
      this.deckCursor += 1;
    }
    return picked;
  }

  private startMatch(): void {
    this.clearTimer();
    this.matchWords = this.drawWords(this.settings.rounds);
    this.roundIndex = 0;

    this.matchScores.clear();
    this.solvedCounts.clear();
    this.totalSolvedAttempts.clear();
    this.roundDeltas.clear();

    for (const p of this.ctx.getPlayers()) {
      this.matchScores.set(p.id, 0);
      this.solvedCounts.set(p.id, 0);
      this.totalSolvedAttempts.set(p.id, 0);
      this.roundDeltas.set(p.id, 0);
    }

    this.startRound();
  }

  private startRound(): void {
    this.clearTimer();
    this.phase = 'GUESS';
    this.records.clear();
    this.lastRoundReveals = [];
    this.roundDeltas.clear();

    for (const p of this.ctx.getPlayers()) {
      if (!this.matchScores.has(p.id)) this.matchScores.set(p.id, 0);
      if (!this.solvedCounts.has(p.id)) this.solvedCounts.set(p.id, 0);
      if (!this.totalSolvedAttempts.has(p.id)) {
        this.totalSolvedAttempts.set(p.id, 0);
      }
      this.roundDeltas.set(p.id, 0);
      this.records.set(p.id, {
        guesses: [],
        solved: false,
        solvedAt: null,
        solveTimeMs: null,
        basePoints: 0,
      });
    }

    const now = Date.now();
    this.roundStartedAt = now;
    this.endsAt = now + GUESS_DURATION_MS;

    this.phaseTimer = this.ctx.scheduleTimer(() => {
      if (this.phase === 'GUESS') {
        this.transitionToReveal();
      }
    }, GUESS_DURATION_MS);

    this.ctx.broadcastState();
  }

  private handleSubmitGuess(playerId: string, payload: unknown): ActionResult {
    if (this.phase !== 'GUESS') {
      return { ok: false, error: 'Die Ratephase ist bereits vorbei.' };
    }

    const targetEntry = this.matchWords[this.roundIndex];
    if (!targetEntry) {
      return { ok: false, error: 'Kein Zielwort aktiv.' };
    }

    let record = this.records.get(playerId);
    if (!record) {
      record = {
        guesses: [],
        solved: false,
        solvedAt: null,
        solveTimeMs: null,
        basePoints: 0,
      };
      this.records.set(playerId, record);
    }

    if (record.solved) {
      return { ok: false, error: 'Du hast das Wort bereits gelöst.' };
    }

    if (record.guesses.length >= MAX_ATTEMPTS) {
      return { ok: false, error: 'Alle 6 Versuche sind bereits verbraucht.' };
    }

    const rawWord =
      typeof payload === 'object' &&
      payload !== null &&
      'word' in payload &&
      typeof (payload as { word: unknown }).word === 'string'
        ? (payload as { word: string }).word
        : '';

    const cleanGuess = normalizeGuess(rawWord);
    const expectedLen = targetEntry.word.length;

    if (cleanGuess.length !== expectedLen) {
      return {
        ok: false,
        error: `Bitte gib genau ${expectedLen} Buchstaben (A–Z) ein.`,
      };
    }

    if (record.guesses.some((g) => g.word === cleanGuess)) {
      return { ok: false, error: `Du hast „${cleanGuess}“ bereits getippt.` };
    }

    const statuses = evaluateWordleGuess(cleanGuess, targetEntry.word);
    const isSolved = cleanGuess === targetEntry.word;

    record.guesses.push({
      word: cleanGuess,
      statuses,
    });

    if (isSolved) {
      const now = Date.now();
      record.solved = true;
      record.solvedAt = now;
      record.solveTimeMs = Math.max(0, now - this.roundStartedAt);
      const attemptIdx = Math.min(
        ATTEMPT_POINTS.length - 1,
        Math.max(0, record.guesses.length - 1)
      );
      record.basePoints = ATTEMPT_POINTS[attemptIdx];
    }

    const connectedIds = this.ctx
      .getPlayers()
      .filter((p) => p.connected)
      .map((p) => p.id);

    const allDone =
      connectedIds.length > 0 &&
      connectedIds.every((id) => {
        const rec = this.records.get(id);
        return Boolean(rec && (rec.solved || rec.guesses.length >= MAX_ATTEMPTS));
      });

    if (allDone) {
      this.transitionToReveal();
    } else {
      this.ctx.broadcastState();
    }

    return { ok: true };
  }

  private transitionToReveal(): void {
    this.clearTimer();
    this.phase = 'REVEAL';
    this.endsAt = null;

    const players = this.ctx.getPlayers();

    // Schnellsten Löser der Runde bestimmen (+100 Speed-Bonus)
    let fastestSolverId: string | null = null;
    let fastestTime = Infinity;
    for (const p of players) {
      const rec = this.records.get(p.id);
      if (rec?.solved && rec.solveTimeMs !== null && rec.solveTimeMs < fastestTime) {
        fastestTime = rec.solveTimeMs;
        fastestSolverId = p.id;
      }
    }

    const reveals: WordlePlayerReveal[] = [];

    for (const p of players) {
      const rec = this.records.get(p.id);
      const solved = Boolean(rec?.solved);
      const attemptsUsed = rec ? rec.guesses.length : 0;
      const gotSpeedBonus = solved && p.id === fastestSolverId;
      const points = solved
        ? (rec?.basePoints ?? 0) + (gotSpeedBonus ? SPEED_BONUS_POINTS : 0)
        : 0;

      this.roundDeltas.set(p.id, points);
      if (solved && points > 0) {
        this.solvedCounts.set(p.id, (this.solvedCounts.get(p.id) ?? 0) + 1);
        this.totalSolvedAttempts.set(
          p.id,
          (this.totalSolvedAttempts.get(p.id) ?? 0) + attemptsUsed
        );
        this.matchScores.set(p.id, (this.matchScores.get(p.id) ?? 0) + points);
        this.ctx.addScore(p.id, points);
      }

      reveals.push({
        playerId: p.id,
        name: p.name,
        solved,
        attemptsUsed,
        solveTimeMs: rec ? rec.solveTimeMs : null,
        gotSpeedBonus,
        points,
        patterns: rec ? rec.guesses.map((g) => [...g.statuses]) : [],
      });
    }

    reveals.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (a.solved !== b.solved) return a.solved ? -1 : 1;
      return (a.solveTimeMs ?? Infinity) - (b.solveTimeMs ?? Infinity);
    });

    this.lastRoundReveals = reveals;
    this.ctx.broadcastState();
  }

  private handleNextRound(playerId: string): ActionResult {
    if (playerId !== this.ctx.getHostId()) {
      return { ok: false, error: 'Nur der Host kann die nächste Runde starten.' };
    }
    if (this.phase !== 'REVEAL') {
      return { ok: false, error: 'Aktuell ist kein Rundenwechsel möglich.' };
    }

    if (this.roundIndex + 1 < this.matchWords.length) {
      this.roundIndex += 1;
      this.startRound();
    } else {
      this.phase = 'RESULT';
      this.endsAt = null;
      this.ctx.broadcastState();
    }

    return { ok: true };
  }

  private handlePlayAgain(playerId: string): ActionResult {
    if (playerId !== this.ctx.getHostId()) {
      return { ok: false, error: 'Nur der Host kann nochmal starten.' };
    }
    if (this.phase !== 'RESULT') {
      return { ok: false, error: 'Die aktuelle Partie läuft noch.' };
    }

    this.startMatch();
    return { ok: true };
  }

  private clearTimer(): void {
    if (this.phaseTimer) {
      this.ctx.cancelTimer(this.phaseTimer);
      this.phaseTimer = null;
    }
  }
}

