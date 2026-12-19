import {
  ActionResult,
  HigherLowerChoice,
  HigherLowerClientState,
  HigherLowerPhase,
  HigherLowerPlayerReveal,
  HigherLowerPlayerSummary,
  HigherLowerSettings,
} from '../../../../shared/types';
import { GameContext, GameModule } from '../../core/GameModule';
import normalItemsRaw from '../../data/higherLower_normal.json';
import animeItemsRaw from '../../data/higherLower_anime.json';

interface HigherLowerItem {
  id: string;
  theme: 'normal' | 'anime';
  metricGroup: string;
  metricLabel: string;
  unit: string;
  title: string;
  value: number;
}

interface ComparisonPair {
  left: HigherLowerItem;
  right: HigherLowerItem;
}

const GUESS_DURATION_MS = 12 * 1000;
const REVEAL_DURATION_MS = 4 * 1000;
const BASE_CORRECT_POINTS = 500;
const STREAK_BONUS_STEP = 150;
const STREAK_BONUS_CAP = 600;
const MAX_CHAIN_IN_SAME_GROUP = 4;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class HigherLowerGame implements GameModule {
  public readonly id = 'higher-lower' as const;

  private readonly settings: HigherLowerSettings;
  private matchPairs: ComparisonPair[] = [];
  private roundIndex = 0; // 0-basiert
  private phase: HigherLowerPhase = 'GUESS';

  private endsAt: number | null = null;
  private phaseTimer: NodeJS.Timeout | null = null;

  // Runden- & Match-Daten (strikt serverseitig)
  private guesses = new Map<string, HigherLowerChoice>();
  private lastRoundReveals: HigherLowerPlayerReveal[] = [];

  private roundDeltas = new Map<string, number>();
  private matchScores = new Map<string, number>();
  private correctCounts = new Map<string, number>();
  private currentStreaks = new Map<string, number>();
  private bestStreaks = new Map<string, number>();

  constructor(
    private readonly ctx: GameContext,
    settings?: HigherLowerSettings
  ) {
    const rawRounds = Number(settings?.rounds ?? 12);
    const rounds = ([8, 12, 16] as const).includes(rawRounds as 8 | 12 | 16)
      ? (rawRounds as 8 | 12 | 16)
      : 12;

    this.settings = {
      theme: settings?.theme ?? 'normal',
      rounds,
    };
  }

  public start(): void {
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
  public getClientState(playerId: string): HigherLowerClientState {
    const players = this.ctx.getPlayers();
    const pair = this.matchPairs[this.roundIndex];
    const isReveal = this.phase === 'REVEAL';
    const isResult = this.phase === 'RESULT';
    const totalRounds = this.matchPairs.length;

    const correctChoice: HigherLowerChoice | null =
      isReveal && pair
        ? pair.right.value > pair.left.value
          ? 'higher'
          : 'lower'
        : null;

    const leaderboard: HigherLowerPlayerSummary[] = players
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
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
        return b.bestStreak - a.bestStreak;
      });

    return {
      phase: this.phase,
      round: Math.min(this.roundIndex + 1, Math.max(1, totalRounds)),
      totalRounds,
      settings: this.settings,
      leftCard:
        pair && !isResult
          ? {
              id: pair.left.id,
              metricGroup: pair.left.metricGroup,
              metricLabel: pair.left.metricLabel,
              unit: pair.left.unit,
              title: pair.left.title,
              value: pair.left.value,
            }
          : null,
      rightCard:
        pair && !isResult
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

  private getPoolItems(): HigherLowerItem[] {
    const normalItems = normalItemsRaw as HigherLowerItem[];
    const animeItems = animeItemsRaw as HigherLowerItem[];

    if (this.settings.theme === 'normal') return normalItems;
    if (this.settings.theme === 'anime') return animeItems;
    return [...normalItems, ...animeItems];
  }

  // Generiert exakt `count` faire Paare innerhalb derselben metricGroup mit unterschiedlichen Werten
  private generateMatchPairs(count: number): ComparisonPair[] {
    const items = this.getPoolItems();
    const byGroup = new Map<string, HigherLowerItem[]>();

    for (const item of items) {
      const list = byGroup.get(item.metricGroup) ?? [];
      list.push(item);
      byGroup.set(item.metricGroup, list);
    }

    // Nur Gruppen behalten, die mindestens 2 unterschiedliche Werte haben
    const validGroups: string[] = [];
    const groupQueues = new Map<string, HigherLowerItem[]>();
    for (const [group, list] of byGroup.entries()) {
      const distinctValues = new Set(list.map((i) => i.value));
      if (distinctValues.size >= 2) {
        validGroups.push(group);
        groupQueues.set(group, shuffle(list));
      }
    }

    const groupOrder = shuffle(validGroups);
    let groupCursor = 0;

    const drawFromGroup = (
      group: string,
      excludeItem?: HigherLowerItem
    ): HigherLowerItem => {
      let queue = groupQueues.get(group) ?? [];
      const pickIndex = queue.findIndex(
        (candidate) =>
          !excludeItem ||
          (candidate.id !== excludeItem.id &&
            candidate.value !== excludeItem.value)
      );

      if (pickIndex >= 0) {
        const [picked] = queue.splice(pickIndex, 1);
        groupQueues.set(group, queue);
        return picked;
      }

      // Gruppe neu mischen, wenn alle Einträge durch sind
      const fullGroup = byGroup.get(group) ?? [];
      queue = shuffle(fullGroup);
      const freshIndex = queue.findIndex(
        (candidate) =>
          !excludeItem ||
          (candidate.id !== excludeItem.id &&
            candidate.value !== excludeItem.value)
      );
      const idx = freshIndex >= 0 ? freshIndex : 0;
      const [picked] = queue.splice(idx, 1);
      groupQueues.set(group, queue);
      return picked;
    };

    const pairs: ComparisonPair[] = [];
    let currentGroup = groupOrder[0];
    let chainCount = 0;
    let previousRight: HigherLowerItem | null = null;

    for (let i = 0; i < count; i++) {
      const remainingInCurrent = (groupQueues.get(currentGroup) ?? []).filter(
        (item) =>
          !previousRight ||
          (item.id !== previousRight.id && item.value !== previousRight.value)
      );

      const shouldSwitchGroup =
        !previousRight ||
        chainCount >= MAX_CHAIN_IN_SAME_GROUP ||
        remainingInCurrent.length === 0;

      if (shouldSwitchGroup) {
        if (i > 0) {
          groupCursor = (groupCursor + 1) % groupOrder.length;
          currentGroup = groupOrder[groupCursor];
        }
        const left = drawFromGroup(currentGroup);
        if (!left) continue;
const right = drawFromGroup(currentGroup, left);
if (!right) continue;
pairs.push({ left, right });
        previousRight = right;
        chainCount = 1;
      } else {
        const left = previousRight;
        if (!left) continue;
const right = drawFromGroup(currentGroup, left);
if (!right) continue;
pairs.push({ left, right });
        previousRight = right;
        chainCount += 1;
      }
    }

    return pairs;
  }

  private startMatch(): void {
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

  private startRound(): void {
    this.clearTimer();
    this.phase = 'GUESS';
    this.guesses.clear();
    this.lastRoundReveals = [];
    this.roundDeltas.clear();

    for (const p of this.ctx.getPlayers()) {
      if (!this.matchScores.has(p.id)) this.matchScores.set(p.id, 0);
      if (!this.correctCounts.has(p.id)) this.correctCounts.set(p.id, 0);
      if (!this.currentStreaks.has(p.id)) this.currentStreaks.set(p.id, 0);
      if (!this.bestStreaks.has(p.id)) this.bestStreaks.set(p.id, 0);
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

  private handleSubmitGuess(playerId: string, payload: unknown): ActionResult {
    if (this.phase !== 'GUESS') {
      return { ok: false, error: 'Die Tippzeit ist bereits vorbei.' };
    }

    if (this.guesses.has(playerId)) {
      return { ok: false, error: 'Du hast deinen Tipp bereits eingeloggt.' };
    }

    const choice =
      typeof payload === 'object' &&
      payload !== null &&
      'choice' in payload &&
      ((payload as { choice: unknown }).choice === 'higher' ||
        (payload as { choice: unknown }).choice === 'lower')
        ? ((payload as { choice: HigherLowerChoice }).choice)
        : null;

    if (!choice) {
      return { ok: false, error: 'Bitte wähle „Höher“ oder „Tiefer“.' };
    }

    this.guesses.set(playerId, choice);

    const connectedIds = this.ctx
      .getPlayers()
      .filter((p) => p.connected)
      .map((p) => p.id);

    const allGuessed =
      connectedIds.length > 0 &&
      connectedIds.every((id) => this.guesses.has(id));

    if (allGuessed) {
      this.transitionToReveal();
    } else {
      this.ctx.broadcastState();
    }

    return { ok: true };
  }

  private transitionToReveal(): void {
    this.clearTimer();
    this.phase = 'REVEAL';

    const pair = this.matchPairs[this.roundIndex];
    const correctChoice: HigherLowerChoice =
      pair.right.value > pair.left.value ? 'higher' : 'lower';

    const players = this.ctx.getPlayers();
    const reveals: HigherLowerPlayerReveal[] = [];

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
      } else {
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

  private handleHostNextCard(playerId: string): ActionResult {
    if (playerId !== this.ctx.getHostId()) {
      return { ok: false, error: 'Nur der Host kann sofort weiterschalten.' };
    }
    if (this.phase !== 'REVEAL') {
      return { ok: false, error: 'Aktuell ist kein Kartenwechsel möglich.' };
    }

    this.advanceAfterReveal();
    return { ok: true };
  }

  private advanceAfterReveal(): void {
    this.clearTimer();

    if (this.roundIndex + 1 < this.matchPairs.length) {
      this.roundIndex += 1;
      this.startRound();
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


