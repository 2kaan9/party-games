import {
  ActionResult,
  QuestionImposterAnswerEntry,
  QuestionImposterClientState,
  QuestionImposterOutcome,
  QuestionImposterPhase,
  QuestionImposterPlayerSummary,
  QuestionImposterSettings,
  QuestionImposterVoteBreakdown,
} from '../../../../shared/types';
import { GameContext, GameModule } from '../../core/GameModule';
import normalQuestionsRaw from '../../data/questionImposter_normal.json';
import animeQuestionsRaw from '../../data/questionImposter_anime.json';

interface QuestionImposterEntry {
  id: string;
  theme: 'normal' | 'anime';
  category: string;
  normalQuestion: string;
  imposterQuestion: string;
  points: number;
}

const ANSWER_DURATION_MS = 60 * 1000;
const VOTE_DURATION_MS = 90 * 1000;
const POINTS_CORRECT_VOTE = 1000;
const POINTS_IMPOSTER_ESCAPE = 1000;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class QuestionImposterGame implements GameModule {
  public readonly id = 'question-imposter' as const;

  private readonly settings: QuestionImposterSettings;
  private questionDeck: QuestionImposterEntry[] = [];
  private deckCursor = 0;

  private phase: QuestionImposterPhase = 'ANSWER';
  private round = 0;
  private endsAt: number | null = null;
  private phaseTimer: NodeJS.Timeout | null = null;

  // Strikt serverseitige Geheimnisse
  private currentEntry: QuestionImposterEntry = {
    id: '',
    theme: 'normal',
    category: '',
    normalQuestion: '',
    imposterQuestion: '',
    points: 400,
  };
  private imposterId = '';
  private lastImposterId: string | null = null;

  // Phasen-Zustand
  private answers = new Map<string, string>(); // playerId -> answer text
  private displayOrder: string[] = [];
  private votes = new Map<string, string>(); // voterId -> targetPlayerId
  private accusedPlayerId: string | null = null;
  private wasTie = false;
  private outcome: QuestionImposterOutcome | null = null;

  private roundDeltas = new Map<string, number>();
  private matchScores = new Map<string, number>();

  constructor(
    private readonly ctx: GameContext,
    settings?: QuestionImposterSettings
  ) {
    this.settings = {
      theme: settings?.theme ?? 'normal',
    };
  }

  public start(): void {
    this.questionDeck = this.buildDeck();
    this.deckCursor = 0;
    this.round = 0;
    this.lastImposterId = null;

    for (const p of this.ctx.getPlayers()) {
      this.matchScores.set(p.id, 0);
    }

    this.startRound();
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
      case 'submit_vote':
        return this.handleSubmitVote(playerId, payload);
      case 'next_round':
        return this.handleNextRound(playerId);
      default:
        return { ok: false, error: 'Unbekannte Spielaktion.' };
    }
  }

  // =========================================================================
  // ANTI-CHEAT: Individuell gefilterter State pro Socket
  // - In ANSWER bekommt jeder NUR myQuestion (niemals normalQuestion/imposterId!)
  // - In REVEAL_AND_VOTE wird normalQuestion + Antworten gezeigt (imposterId bleibt null!)
  // - Erst in RESULT werden imposterId und imposterQuestion aufgedeckt.
  // =========================================================================
  public getClientState(playerId: string): QuestionImposterClientState {
    const players = this.ctx.getPlayers();
    const playerNameById = new Map(players.map((p) => [p.id, p.name]));
    const isImposter = playerId === this.imposterId;

    const myQuestion = isImposter
      ? this.currentEntry.imposterQuestion
      : this.currentEntry.normalQuestion;

    const isRevealOrResult =
      this.phase === 'REVEAL_AND_VOTE' || this.phase === 'RESULT';
    const isResult = this.phase === 'RESULT';

    let answerEntries: QuestionImposterAnswerEntry[] = [];
    if (isRevealOrResult) {
      answerEntries = this.displayOrder.map((pid) => ({
        playerId: pid,
        playerName: playerNameById.get(pid) ?? 'Unbekannt',
        answer: this.answers.get(pid) ?? '(Keine Antwort abgegeben)',
      }));
    }

    let voteBreakdown: QuestionImposterVoteBreakdown[] = [];
    let roundSummary: QuestionImposterPlayerSummary[] = [];

    if (isResult) {
      voteBreakdown = players
        .map((target) => {
          const voterNames: string[] = [];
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
      myQuestion,
      normalQuestion: isRevealOrResult ? this.currentEntry.normalQuestion : null,
      imposterQuestion: isResult ? this.currentEntry.imposterQuestion : null,
      endsAt: this.endsAt,
      hasAnswered: this.answers.has(playerId),
      answeredPlayerIds: Array.from(this.answers.keys()),
      myAnswer: this.answers.get(playerId) ?? null,
      answers: answerEntries,
      hasVoted: this.votes.has(playerId),
      votedPlayerIds: Array.from(this.votes.keys()),
      myVoteTargetId: this.votes.get(playerId) ?? null,
      imposterId: isResult ? this.imposterId : null,
      imposterName: isResult
        ? playerNameById.get(this.imposterId) ?? 'Unbekannt'
        : null,
      accusedPlayerId: isResult ? this.accusedPlayerId : null,
      wasTie: isResult ? this.wasTie : false,
      outcome: isResult ? this.outcome : null,
      voteBreakdown,
      roundSummary,
    };
  }

  private buildDeck(): QuestionImposterEntry[] {
    const normalPool = normalQuestionsRaw as QuestionImposterEntry[];
    const animePool = animeQuestionsRaw as QuestionImposterEntry[];

    if (this.settings.theme === 'normal') return shuffle(normalPool);
    if (this.settings.theme === 'anime') return shuffle(animePool);
    return shuffle([...normalPool, ...animePool]);
  }

  private drawNextQuestion(): QuestionImposterEntry {
    if (this.deckCursor >= this.questionDeck.length) {
      this.questionDeck = this.buildDeck();
      this.deckCursor = 0;
    }
    const entry = this.questionDeck[this.deckCursor];
    this.deckCursor += 1;
    return entry;
  }

  private startRound(): void {
    this.clearTimer();
    this.round += 1;
    this.phase = 'ANSWER';
    this.answers.clear();
    this.votes.clear();
    this.accusedPlayerId = null;
    this.wasTie = false;
    this.outcome = null;
    this.roundDeltas.clear();

    const players = this.ctx.getPlayers();
    const connected = players.filter((p) => p.connected);
    const activePool = connected.length >= 3 ? connected : players;

    for (const p of players) {
      if (!this.matchScores.has(p.id)) {
        this.matchScores.set(p.id, 0);
      }
    }

    this.currentEntry = this.drawNextQuestion();

    // Imposter auslosen (möglichst nicht zweimal hintereinander derselbe Spieler)
    const candidates = activePool.filter((p) => p.id !== this.lastImposterId);
    const pool = candidates.length > 0 ? candidates : activePool;
    this.imposterId = pool[Math.floor(Math.random() * pool.length)].id;
    this.lastImposterId = this.imposterId;

    // Reihenfolge der Antwortkarten zufällig mischen
    this.displayOrder = shuffle(activePool.map((p) => p.id));

    this.endsAt = Date.now() + ANSWER_DURATION_MS;
    this.phaseTimer = this.ctx.scheduleTimer(() => {
      if (this.phase === 'ANSWER') {
        this.transitionToRevealAndVote();
      }
    }, ANSWER_DURATION_MS);

    this.ctx.broadcastState();
  }

  private handleSubmitAnswer(playerId: string, payload: unknown): ActionResult {
    if (this.phase !== 'ANSWER') {
      return { ok: false, error: 'Die Antwortphase ist bereits beendet.' };
    }

    if (this.answers.has(playerId)) {
      return { ok: false, error: 'Du hast deine Antwort bereits abgegeben.' };
    }

    const rawText =
      typeof payload === 'object' &&
      payload !== null &&
      'answer' in payload &&
      typeof (payload as { answer: unknown }).answer === 'string'
        ? (payload as { answer: string }).answer
        : '';

    const cleanAnswer = rawText.trim().replace(/\s+/g, ' ').slice(0, 90);
    if (cleanAnswer.length < 1) {
      return { ok: false, error: 'Bitte gib eine kurze Antwort ein.' };
    }

    this.answers.set(playerId, cleanAnswer);

    if (!this.displayOrder.includes(playerId)) {
      this.displayOrder.push(playerId);
    }

    const connectedIds = this.ctx
      .getPlayers()
      .filter((p) => p.connected)
      .map((p) => p.id);

    const allAnswered =
      connectedIds.length > 0 && connectedIds.every((id) => this.answers.has(id));

    if (allAnswered) {
      this.transitionToRevealAndVote();
    } else {
      this.ctx.broadcastState();
    }

    return { ok: true };
  }

  private transitionToRevealAndVote(): void {
    this.clearTimer();
    this.phase = 'REVEAL_AND_VOTE';
    this.votes.clear();
    this.endsAt = Date.now() + VOTE_DURATION_MS;

    this.phaseTimer = this.ctx.scheduleTimer(() => {
      if (this.phase === 'REVEAL_AND_VOTE') {
        this.resolveVoting();
      }
    }, VOTE_DURATION_MS);

    this.ctx.broadcastState();
  }

  private handleSubmitVote(playerId: string, payload: unknown): ActionResult {
    if (this.phase !== 'REVEAL_AND_VOTE') {
      return { ok: false, error: 'Aktuell findet keine Abstimmung statt.' };
    }

    if (this.votes.has(playerId)) {
      return { ok: false, error: 'Du hast bereits abgestimmt.' };
    }

    const targetPlayerId =
      typeof payload === 'object' &&
      payload !== null &&
      'targetPlayerId' in payload &&
      typeof (payload as { targetPlayerId: unknown }).targetPlayerId === 'string'
        ? (payload as { targetPlayerId: string }).targetPlayerId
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

    const allVoted =
      connectedIds.length > 0 && connectedIds.every((id) => this.votes.has(id));

    if (allVoted) {
      this.resolveVoting();
    } else {
      this.ctx.broadcastState();
    }

    return { ok: true };
  }

  private resolveVoting(): void {
    this.clearTimer();
    this.phase = 'RESULT';
    this.endsAt = null;

    const voteCounts = new Map<string, number>();
    for (const targetId of this.votes.values()) {
      voteCounts.set(targetId, (voteCounts.get(targetId) ?? 0) + 1);
    }

    let maxVotes = 0;
    for (const count of voteCounts.values()) {
      if (count > maxVotes) maxVotes = count;
    }

    const topTargets: string[] = [];
    for (const [targetId, count] of voteCounts.entries()) {
      if (count === maxVotes && maxVotes > 0) {
        topTargets.push(targetId);
      }
    }

    if (topTargets.length === 1) {
      this.accusedPlayerId = topTargets[0];
      this.wasTie = false;
    } else {
      this.accusedPlayerId = null;
      this.wasTie = true;
    }

    const imposterCaught = this.accusedPlayerId === this.imposterId;
    this.outcome = imposterCaught ? 'IMPOSTER_CAUGHT' : 'IMPOSTER_ESCAPED';

    const players = this.ctx.getPlayers();
    for (const p of players) {
      this.roundDeltas.set(p.id, 0);
    }

    const award = (targetId: string, pts: number) => {
      this.roundDeltas.set(targetId, (this.roundDeltas.get(targetId) ?? 0) + pts);
      this.matchScores.set(targetId, (this.matchScores.get(targetId) ?? 0) + pts);
      this.ctx.addScore(targetId, pts);
    };

    // +1000 für alle Spieler, die richtig auf den Imposter getippt haben
    for (const [voterId, targetId] of this.votes.entries()) {
      if (voterId !== this.imposterId && targetId === this.imposterId) {
        award(voterId, POINTS_CORRECT_VOTE);
      }
    }

    // +1000 für den Imposter, falls er nicht eindeutig enttarnt wurde
    if (!imposterCaught) {
      award(this.imposterId, POINTS_IMPOSTER_ESCAPE);
    }

    this.ctx.broadcastState();
  }

  private handleNextRound(playerId: string): ActionResult {
    if (playerId !== this.ctx.getHostId()) {
      return { ok: false, error: 'Nur der Host kann eine neue Runde starten.' };
    }

    if (this.phase !== 'RESULT') {
      return { ok: false, error: 'Aktuell ist kein Rundenwechsel möglich.' };
    }

    this.startRound();
    return { ok: true };
  }

  private clearTimer(): void {
    if (this.phaseTimer) {
      this.ctx.cancelTimer(this.phaseTimer);
      this.phaseTimer = null;
    }
  }
}
