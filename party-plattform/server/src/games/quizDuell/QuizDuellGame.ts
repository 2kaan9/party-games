import {
  ActionResult,
  QuizDuellClientState,
  QuizDuellPhase,
  QuizDuellPlayerReveal,
  QuizDuellPlayerSummary,
  QuizDuellSettings,
} from '../../../../shared/types';
import { GameContext, GameModule } from '../../core/GameModule';
import normalQuestionsRaw from '../../data/quizDuell_normal.json';
import animeQuestionsRaw from '../../data/quizDuell_anime.json';

interface QuizDuellQuestion {
  id: string;
  theme: 'normal' | 'anime';
  category: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number; // Strikt serverseitig bis REVEAL!
}

interface StoredAnswer {
  optionIndex: number;
  answeredAt: number; // Server-Timestamp in ms
}

const QUESTION_DURATION_MS = 15 * 1000;
const REVEAL_DURATION_MS = 5 * 1000;
const BASE_CORRECT_POINTS = 500;
const MAX_SPEED_BONUS = 500;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class QuizDuellGame implements GameModule {
  public readonly id = 'quiz-duell' as const;

  private readonly settings: QuizDuellSettings;
  private questionDeck: QuizDuellQuestion[] = [];
  private deckCursor = 0;

  private matchQuestions: QuizDuellQuestion[] = [];
  private roundIndex = 0; // 0-basiert
  private phase: QuizDuellPhase = 'QUESTION';

  private questionStartedAt = 0;
  private questionEndsAt = 0;
  private endsAt: number | null = null;
  private phaseTimer: NodeJS.Timeout | null = null;

  // Runden- & Match-Daten (strikt serverseitig berechnet)
  private answers = new Map<string, StoredAnswer>();
  private lastRoundReveals: QuizDuellPlayerReveal[] = [];
  private lastOptionCounts: number[] = [0, 0, 0, 0];

  private roundDeltas = new Map<string, number>();
  private matchScores = new Map<string, number>();
  private correctCounts = new Map<string, number>();

  constructor(
    private readonly ctx: GameContext,
    settings?: QuizDuellSettings
  ) {
    const rawRounds = Number(settings?.rounds ?? 10);
    const clampedRounds = [5, 10, 15].includes(rawRounds) ? rawRounds : 10;

    this.settings = {
      theme: settings?.theme ?? 'normal',
      rounds: clampedRounds,
    };
  }

  public start(): void {
    this.questionDeck = this.buildDeck();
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
      case 'submit_answer':
        return this.handleSubmitAnswer(playerId, payload);
      case 'next_question':
        return this.handleHostNextQuestion(playerId);
      case 'play_again':
        return this.handlePlayAgain(playerId);
      default:
        return { ok: false, error: 'Unbekannte Spielaktion.' };
    }
  }

  // =========================================================================
  // ANTI-CHEAT: Während QUESTION verlässt correctIndex den Server NIEMALS!
  // =========================================================================
  public getClientState(playerId: string): QuizDuellClientState {
    const players = this.ctx.getPlayers();
    const current = this.matchQuestions[this.roundIndex];
    const isReveal = this.phase === 'REVEAL';
    const isResult = this.phase === 'RESULT';
    const totalQuestions = this.matchQuestions.length;

    const myStored = this.answers.get(playerId);

    const leaderboard: QuizDuellPlayerSummary[] = players
      .map((p) => {
        const correct = this.correctCounts.get(p.id) ?? 0;
        const answeredRounds = isResult
          ? totalQuestions
          : isReveal
          ? this.roundIndex + 1
          : this.roundIndex;
        const denom = Math.max(1, answeredRounds);
        return {
          playerId: p.id,
          name: p.name,
          roundDelta: this.roundDeltas.get(p.id) ?? 0,
          matchScore: this.matchScores.get(p.id) ?? 0,
          correctCount: correct,
          totalQuestions,
          accuracyPercent: Math.round((correct / denom) * 100),
        };
      })
      .sort((a, b) => {
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
        return b.correctCount - a.correctCount;
      });

    return {
      phase: this.phase,
      round: Math.min(this.roundIndex + 1, totalQuestions),
      totalRounds: totalQuestions,
      settings: this.settings,
      category: current ? current.category : '',
      question: current && !isResult ? current.question : '',
      options: current && !isResult ? current.options : [],
      questionDurationMs: QUESTION_DURATION_MS,
      endsAt: this.endsAt,
      hasAnswered: Boolean(myStored),
      myOptionIndex: myStored ? myStored.optionIndex : null,
      answeredPlayerIds: Array.from(this.answers.keys()),
      // Erst in REVEAL sichtbar – in QUESTION strikt null!
      correctIndex: isReveal && current ? current.correctIndex : null,
      optionVoteCounts: isReveal ? this.lastOptionCounts : [],
      playerReveals: isReveal ? this.lastRoundReveals : [],
      leaderboard: isReveal || isResult ? leaderboard : [],
    };
  }

  private buildDeck(): QuizDuellQuestion[] {
    const normalPool = normalQuestionsRaw as QuizDuellQuestion[];
    const animePool = animeQuestionsRaw as QuizDuellQuestion[];

    if (this.settings.theme === 'normal') return shuffle(normalPool);
    if (this.settings.theme === 'anime') return shuffle(animePool);
    return shuffle([...normalPool, ...animePool]);
  }

  private drawQuestions(count: number): QuizDuellQuestion[] {
    const picked: QuizDuellQuestion[] = [];
    for (let i = 0; i < count; i++) {
      if (this.deckCursor >= this.questionDeck.length) {
        this.questionDeck = this.buildDeck();
        this.deckCursor = 0;
      }
      picked.push(this.questionDeck[this.deckCursor]);
      this.deckCursor += 1;
    }
    return picked;
  }

  private startMatch(): void {
    this.clearTimer();
    this.matchQuestions = this.drawQuestions(this.settings.rounds);
    this.roundIndex = 0;
    this.matchScores.clear();
    this.correctCounts.clear();
    this.roundDeltas.clear();

    for (const p of this.ctx.getPlayers()) {
      this.matchScores.set(p.id, 0);
      this.correctCounts.set(p.id, 0);
      this.roundDeltas.set(p.id, 0);
    }

    this.startQuestion();
  }

  private startQuestion(): void {
    this.clearTimer();
    this.phase = 'QUESTION';
    this.answers.clear();
    this.lastRoundReveals = [];
    this.lastOptionCounts = [0, 0, 0, 0];
    this.roundDeltas.clear();

    for (const p of this.ctx.getPlayers()) {
      if (!this.matchScores.has(p.id)) this.matchScores.set(p.id, 0);
      if (!this.correctCounts.has(p.id)) this.correctCounts.set(p.id, 0);
      this.roundDeltas.set(p.id, 0);
    }

    const now = Date.now();
    this.questionStartedAt = now;
    this.questionEndsAt = now + QUESTION_DURATION_MS;
    this.endsAt = this.questionEndsAt;

    this.phaseTimer = this.ctx.scheduleTimer(() => {
      if (this.phase === 'QUESTION') {
        this.transitionToReveal();
      }
    }, QUESTION_DURATION_MS);

    this.ctx.broadcastState();
  }

  private handleSubmitAnswer(playerId: string, payload: unknown): ActionResult {
    if (this.phase !== 'QUESTION') {
      return { ok: false, error: 'Die Antwortzeit ist bereits abgelaufen.' };
    }

    if (this.answers.has(playerId)) {
      return { ok: false, error: 'Du hast bereits eine Antwort eingeloggt.' };
    }

    const rawIndex =
      typeof payload === 'object' &&
      payload !== null &&
      'optionIndex' in payload &&
      typeof (payload as { optionIndex: unknown }).optionIndex === 'number'
        ? (payload as { optionIndex: number }).optionIndex
        : -1;

    if (!Number.isInteger(rawIndex) || rawIndex < 0 || rawIndex > 3) {
      return { ok: false, error: 'Ungültige Antwortmöglichkeit.' };
    }

    // Serverseitiger Zeitstempel für betrugssichere Geschwindigkeitsberechnung
    this.answers.set(playerId, {
      optionIndex: rawIndex,
      answeredAt: Date.now(),
    });

    const connectedIds = this.ctx
      .getPlayers()
      .filter((p) => p.connected)
      .map((p) => p.id);

    const allAnswered =
      connectedIds.length > 0 &&
      connectedIds.every((id) => this.answers.has(id));

    if (allAnswered) {
      this.transitionToReveal();
    } else {
      this.ctx.broadcastState();
    }

    return { ok: true };
  }

  private transitionToReveal(): void {
    this.clearTimer();
    this.phase = 'REVEAL';

    const current = this.matchQuestions[this.roundIndex];
    const players = this.ctx.getPlayers();
    const counts = [0, 0, 0, 0];
    const reveals: QuizDuellPlayerReveal[] = [];

    for (const p of players) {
      const stored = this.answers.get(p.id);
      let isCorrect = false;
      let points = 0;
      let responseTimeMs: number | null = null;

      if (stored) {
        if (stored.optionIndex >= 0 && stored.optionIndex <= 3) {
          counts[stored.optionIndex] += 1;
        }
        responseTimeMs = Math.max(0, stored.answeredAt - this.questionStartedAt);

        if (current && stored.optionIndex === current.correctIndex) {
          isCorrect = true;
          const remainingMs = Math.max(0, this.questionEndsAt - stored.answeredAt);
          const speedBonus = Math.min(
            MAX_SPEED_BONUS,
            Math.max(
              0,
              Math.round(MAX_SPEED_BONUS * (remainingMs / QUESTION_DURATION_MS))
            )
          );
          points = BASE_CORRECT_POINTS + speedBonus;

          this.correctCounts.set(p.id, (this.correctCounts.get(p.id) ?? 0) + 1);
          this.matchScores.set(p.id, (this.matchScores.get(p.id) ?? 0) + points);
          this.ctx.addScore(p.id, points);
        }
      }

      this.roundDeltas.set(p.id, points);
      reveals.push({
        playerId: p.id,
        name: p.name,
        chosenIndex: stored ? stored.optionIndex : null,
        isCorrect,
        points,
        responseTimeMs,
      });
    }

    reveals.sort((a, b) => b.points - a.points);
    this.lastOptionCounts = counts;
    this.lastRoundReveals = reveals;

    // 5-Sekunden Auto-Countdown zur nächsten Frage (Host kann jederzeit überspringen)
    this.endsAt = Date.now() + REVEAL_DURATION_MS;
    this.phaseTimer = this.ctx.scheduleTimer(() => {
      if (this.phase === 'REVEAL') {
        this.advanceAfterReveal();
      }
    }, REVEAL_DURATION_MS);

    this.ctx.broadcastState();
  }

  private handleHostNextQuestion(playerId: string): ActionResult {
    if (playerId !== this.ctx.getHostId()) {
      return { ok: false, error: 'Nur der Host kann sofort weiterschalten.' };
    }
    if (this.phase !== 'REVEAL') {
      return { ok: false, error: 'Aktuell ist kein Weiter-Klick möglich.' };
    }

    this.advanceAfterReveal();
    return { ok: true };
  }

  private advanceAfterReveal(): void {
    this.clearTimer();

    if (this.roundIndex + 1 < this.matchQuestions.length) {
      this.roundIndex += 1;
      this.startQuestion();
    } else {
      this.phase = 'RESULT';
      this.endsAt = null;
      this.ctx.broadcastState();
    }
  }

  private handlePlayAgain(playerId: string): ActionResult {
    if (playerId !== this.ctx.getHostId()) {
      return { ok: false, error: 'Nur der Host kann eine neue Runde starten.' };
    }
    if (this.phase !== 'RESULT') {
      return { ok: false, error: 'Das aktuelle Match läuft noch.' };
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

