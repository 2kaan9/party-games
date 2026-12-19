import {
  ActionResult,
  StadtLandFlussClientState,
  StadtLandFlussPhase,
  StadtLandFlussPlayerSummary,
  StadtLandFlussReviewCategory,
  StadtLandFlussReviewCell,
  StadtLandFlussScoreReason,
  StadtLandFlussSettings,
} from '../../../../shared/types';
import { GameContext, GameModule } from '../../core/GameModule';
import normalCategoriesRaw from '../../data/stadtLandFluss_normal.json';
import animeCategoriesRaw from '../../data/stadtLandFluss_anime.json';

interface CategoryEntry {
  id: string;
  theme: 'normal' | 'anime';
  name: string;
}

// Faire Buchstabenauswahl (ohne Q, X, Y, ß)
const ALLOWED_LETTERS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L',
  'M', 'N', 'O', 'P', 'R', 'S', 'T', 'U', 'V', 'W', 'Z',
];

const CATEGORIES_PER_ROUND = 5;
const STOP_GRACE_MS = 10 * 1000;
const POINTS_SOLE = 200;
const POINTS_UNIQUE = 100;
const POINTS_DUPLICATE = 50;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function sanitizeAnswer(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').slice(0, 60);
}

function normalizeForDuplicate(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

function hasValidStartingLetter(text: string, expectedLetter: string): boolean {
  const cleaned = text.trim();
  if (!cleaned) return false;
  return cleaned.charAt(0).toUpperCase() === expectedLetter.toUpperCase();
}

export class StadtLandFlussGame implements GameModule {
  public readonly id = 'stadt-land-fluss' as const;

  private readonly settings: StadtLandFlussSettings;
  private letterDeck: string[] = [];
  private categoryDeck: CategoryEntry[] = [];
  private categoryCursor = 0;

  private roundIndex = 0; // 0-basiert
  private phase: StadtLandFlussPhase = 'FILL';
  private currentLetter = 'A';
  private currentCategories: string[] = [];

  private endsAt: number | null = null;
  private phaseTimer: NodeJS.Timeout | null = null;
  private stoppedByPlayerId: string | null = null;

  // Strikt serverseitige Antworten & Vetos
  private answers = new Map<string, string[]>(); // playerId -> 5 Antworten
  private submittedIds = new Set<string>();
  // Key: `${categoryIndex}:${targetPlayerId}` -> Set<voterPlayerId>
  private vetoes = new Map<string, Set<string>>();

  // Gesammelte Match-Statistiken (erst beim Bestätigen von REVIEW gutgeschrieben)
  private roundDeltas = new Map<string, number>();
  private matchScores = new Map<string, number>();
  private validCounts = new Map<string, number>();
  private uniqueCounts = new Map<string, number>();

  constructor(
    private readonly ctx: GameContext,
    settings?: StadtLandFlussSettings
  ) {
    const rawRounds = Number(settings?.rounds ?? 5);
    const rounds = ([3, 5, 8] as const).includes(rawRounds as 3 | 5 | 8)
      ? (rawRounds as 3 | 5 | 8)
      : 5;

    const rawSeconds = Number(settings?.roundSeconds ?? 60);
    const roundSeconds = ([45, 60, 90] as const).includes(
      rawSeconds as 45 | 60 | 90
    )
      ? (rawSeconds as 45 | 60 | 90)
      : 60;

    this.settings = {
      theme: settings?.theme ?? 'normal',
      rounds,
      roundSeconds,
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
      case 'sync_draft':
        return this.handleSyncDraft(playerId, payload);
      case 'submit_answers':
        return this.handleSubmitAnswers(playerId, payload);
      case 'toggle_veto':
        return this.handleToggleVeto(playerId, payload);
      case 'confirm_review':
        return this.handleConfirmReview(playerId);
      case 'play_again':
        return this.handlePlayAgain(playerId);
      default:
        return { ok: false, error: 'Unbekannte Spielaktion.' };
    }
  }

  // =========================================================================
  // ANTI-CHEAT:
  // - In FILL sieht jeder Spieler strikt NUR myAnswers (eigene Eingaben).
  // - reviewCategories bleibt während FILL leer ([]).
  // - Alle Punkte & Veto-Schwellen werden ausschließlich serverseitig berechnet.
  // =========================================================================
  public getClientState(playerId: string): StadtLandFlussClientState {
    const players = this.ctx.getPlayers();
    const playerNameById = new Map(players.map((p) => [p.id, p.name]));

    const myAnswers = this.answers.get(playerId) ?? Array(CATEGORIES_PER_ROUND).fill('');
    const reviewCategories =
      this.phase === 'REVIEW' ? this.computeReviewCategories() : [];

    // Live-Vorschau der Rundenpunkte während REVIEW (noch nicht festgeschrieben)
    const previewDeltas = new Map<string, number>();
    if (this.phase === 'REVIEW') {
      for (const cat of reviewCategories) {
        for (const cell of cat.cells) {
          previewDeltas.set(
            cell.playerId,
            (previewDeltas.get(cell.playerId) ?? 0) + cell.points
          );
        }
      }
    }

    const leaderboard: StadtLandFlussPlayerSummary[] = players
      .map((p) => {
        const delta =
          this.phase === 'REVIEW'
            ? previewDeltas.get(p.id) ?? 0
            : this.roundDeltas.get(p.id) ?? 0;
        const baseScore = this.matchScores.get(p.id) ?? 0;
        return {
          playerId: p.id,
          name: p.name,
          roundDelta: delta,
          matchScore: this.phase === 'REVIEW' ? baseScore + delta : baseScore,
          validCount: this.validCounts.get(p.id) ?? 0,
          uniqueCount: this.uniqueCounts.get(p.id) ?? 0,
        };
      })
      .sort((a, b) => {
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
        return b.uniqueCount - a.uniqueCount;
      });

    return {
      phase: this.phase,
      round: Math.min(this.roundIndex + 1, this.settings.rounds),
      totalRounds: this.settings.rounds,
      settings: this.settings,
      letter: this.currentLetter,
      categories: this.currentCategories,
      roundDurationMs: this.settings.roundSeconds * 1000,
      endsAt: this.endsAt,
      stoppedByName: this.stoppedByPlayerId
        ? playerNameById.get(this.stoppedByPlayerId) ?? 'Ein Spieler'
        : null,
      hasSubmitted: this.submittedIds.has(playerId),
      submittedPlayerIds: Array.from(this.submittedIds),
      myAnswers: [...myAnswers],
      reviewCategories,
      leaderboard: this.phase === 'REVIEW' || this.phase === 'RESULT' ? leaderboard : [],
    };
  }

  private buildCategoryDeck(): CategoryEntry[] {
    const normalPool = normalCategoriesRaw as CategoryEntry[];
    const animePool = animeCategoriesRaw as CategoryEntry[];

    if (this.settings.theme === 'normal') return shuffle(normalPool);
    if (this.settings.theme === 'anime') return shuffle(animePool);
    return shuffle([...normalPool, ...animePool]);
  }

  private drawRoundCategories(): string[] {
    const picked: string[] = [];
    for (let i = 0; i < CATEGORIES_PER_ROUND; i++) {
      if (this.categoryCursor >= this.categoryDeck.length) {
        this.categoryDeck = this.buildCategoryDeck();
        this.categoryCursor = 0;
      }
      picked.push(this.categoryDeck[this.categoryCursor].name);
      this.categoryCursor += 1;
    }
    return picked;
  }

  private startMatch(): void {
    this.clearTimer();
    this.letterDeck = shuffle(ALLOWED_LETTERS).slice(0, this.settings.rounds);
    this.categoryDeck = this.buildCategoryDeck();
    this.categoryCursor = 0;
    this.roundIndex = 0;

    this.matchScores.clear();
    this.validCounts.clear();
    this.uniqueCounts.clear();
    this.roundDeltas.clear();

    for (const p of this.ctx.getPlayers()) {
      this.matchScores.set(p.id, 0);
      this.validCounts.set(p.id, 0);
      this.uniqueCounts.set(p.id, 0);
      this.roundDeltas.set(p.id, 0);
    }

    this.startRound();
  }

  private startRound(): void {
    this.clearTimer();
    this.phase = 'FILL';
    this.currentLetter = this.letterDeck[this.roundIndex] ?? 'A';
    this.currentCategories = this.drawRoundCategories();
    this.stoppedByPlayerId = null;

    this.answers.clear();
    this.submittedIds.clear();
    this.vetoes.clear();
    this.roundDeltas.clear();

    for (const p of this.ctx.getPlayers()) {
      if (!this.matchScores.has(p.id)) this.matchScores.set(p.id, 0);
      if (!this.validCounts.has(p.id)) this.validCounts.set(p.id, 0);
      if (!this.uniqueCounts.has(p.id)) this.uniqueCounts.set(p.id, 0);
      this.roundDeltas.set(p.id, 0);
      this.answers.set(p.id, Array(CATEGORIES_PER_ROUND).fill(''));
    }

    const durationMs = this.settings.roundSeconds * 1000;
    this.endsAt = Date.now() + durationMs;
    this.phaseTimer = this.ctx.scheduleTimer(() => {
      if (this.phase === 'FILL') {
        this.transitionToReview();
      }
    }, durationMs);

    this.ctx.broadcastState();
  }

  private extractAnswersArray(payload: unknown): string[] | null {
    if (
      typeof payload !== 'object' ||
      payload === null ||
      !('answers' in payload) ||
      !Array.isArray((payload as { answers: unknown }).answers)
    ) {
      return null;
    }

    const rawArr = (payload as { answers: unknown[] }).answers;
    return Array.from({ length: CATEGORIES_PER_ROUND }, (_, i) =>
      sanitizeAnswer(rawArr[i])
    );
  }

  // Speichert laufende Eingaben geheim auf dem Server (damit bei Timer-Ende nichts verloren geht)
  private handleSyncDraft(playerId: string, payload: unknown): ActionResult {
    if (this.phase !== 'FILL' || this.submittedIds.has(playerId)) {
      return { ok: true };
    }

    const cleaned = this.extractAnswersArray(payload);
    if (!cleaned) {
      return { ok: false, error: 'Ungültiges Antwortformat.' };
    }

    this.answers.set(playerId, cleaned);
    return { ok: true };
  }

  private handleSubmitAnswers(playerId: string, payload: unknown): ActionResult {
    if (this.phase !== 'FILL') {
      return { ok: false, error: 'Die Ausfüllphase ist bereits vorbei.' };
    }

    if (this.submittedIds.has(playerId)) {
      return { ok: false, error: 'Du hast deine Antworten bereits abgegeben.' };
    }

    const cleaned = this.extractAnswersArray(payload);
    if (!cleaned) {
      return { ok: false, error: 'Ungültiges Antwortformat.' };
    }

    const wantsStop =
      typeof payload === 'object' &&
      payload !== null &&
      'triggerStop' in payload &&
      Boolean((payload as { triggerStop: unknown }).triggerStop);

    // Vor einem STOPP darf nur abgeben, wer alle 5 Felder ausgefüllt hat
    const allFilled = cleaned.every((entry) => entry.length > 0);
    if (!this.stoppedByPlayerId && !allFilled) {
      return {
        ok: false,
        error: 'Bitte fülle erst alle 5 Kategorien aus, um „STOPP! Abgeben“ auszulösen.',
      };
    }

    this.answers.set(playerId, cleaned);
    this.submittedIds.add(playerId);

    const connectedIds = this.ctx
      .getPlayers()
      .filter((p) => p.connected)
      .map((p) => p.id);

    const allSubmitted =
      connectedIds.length > 0 &&
      connectedIds.every((id) => this.submittedIds.has(id));

    if (allSubmitted) {
      this.transitionToReview();
      return { ok: true };
    }

    // Erster Spieler drückt STOPP! -> Timer springt auf max. 10 Sekunden
    if (!this.stoppedByPlayerId && (wantsStop || allFilled)) {
      this.stoppedByPlayerId = playerId;
      const now = Date.now();
      const remainingMs = this.endsAt ? Math.max(0, this.endsAt - now) : 0;

      if (remainingMs > STOP_GRACE_MS) {
        this.clearTimer();
        this.endsAt = now + STOP_GRACE_MS;
        this.phaseTimer = this.ctx.scheduleTimer(() => {
          if (this.phase === 'FILL') {
            this.transitionToReview();
          }
        }, STOP_GRACE_MS);
      }
    }

    this.ctx.broadcastState();
    return { ok: true };
  }

  private transitionToReview(): void {
    this.clearTimer();
    this.phase = 'REVIEW';
    this.endsAt = null;
    this.vetoes.clear();
    this.ctx.broadcastState();
  }

  private handleToggleVeto(playerId: string, payload: unknown): ActionResult {
    if (this.phase !== 'REVIEW') {
      return { ok: false, error: 'Vetos sind nur in der Auswertungsphase möglich.' };
    }

    const categoryIndex =
      typeof payload === 'object' &&
      payload !== null &&
      'categoryIndex' in payload &&
      typeof (payload as { categoryIndex: unknown }).categoryIndex === 'number'
        ? (payload as { categoryIndex: number }).categoryIndex
        : -1;

    const targetPlayerId =
      typeof payload === 'object' &&
      payload !== null &&
      'targetPlayerId' in payload &&
      typeof (payload as { targetPlayerId: unknown }).targetPlayerId === 'string'
        ? (payload as { targetPlayerId: string }).targetPlayerId
        : '';

    if (
      !Number.isInteger(categoryIndex) ||
      categoryIndex < 0 ||
      categoryIndex >= CATEGORIES_PER_ROUND
    ) {
      return { ok: false, error: 'Ungültige Kategorie.' };
    }

    if (!targetPlayerId || targetPlayerId === playerId) {
      return { ok: false, error: 'Du kannst kein Veto gegen deine eigene Antwort einlegen.' };
    }

    const targetAnswers = this.answers.get(targetPlayerId);
    const rawText = targetAnswers?.[categoryIndex] ?? '';
    if (!rawText || !hasValidStartingLetter(rawText, this.currentLetter)) {
      return { ok: false, error: 'Diese Antwort ist bereits automatisch ungültig.' };
    }

    const key = `${categoryIndex}:${targetPlayerId}`;
    let voters = this.vetoes.get(key);
    if (!voters) {
      voters = new Set<string>();
      this.vetoes.set(key, voters);
    }

    if (voters.has(playerId)) {
      voters.delete(playerId);
    } else {
      voters.add(playerId);
    }

    this.ctx.broadcastState();
    return { ok: true };
  }

  // Serverseitige Berechnung aller Kategorien, Vetos & Punkte (200 / 100 / 50 / 0)
  private computeReviewCategories(): StadtLandFlussReviewCategory[] {
    const players = this.ctx.getPlayers();
    const totalPlayers = players.length;
    const otherPlayersCount = Math.max(1, totalPlayers - 1);
    const vetoThreshold = Math.floor(otherPlayersCount / 2) + 1;

    return this.currentCategories.map((categoryName, categoryIndex) => {
      // Schritt 1: Rohdaten, Format-Check & Veto-Status ermitteln
      const preliminary = players.map((p) => {
        const rawText = (this.answers.get(p.id)?.[categoryIndex] ?? '').trim();
        let invalidReason: 'EMPTY' | 'WRONG_LETTER' | null = null;
        if (rawText.length === 0) {
          invalidReason = 'EMPTY';
        } else if (!hasValidStartingLetter(rawText, this.currentLetter)) {
          invalidReason = 'WRONG_LETTER';
        }

        const autoInvalid = invalidReason !== null;
        const key = `${categoryIndex}:${p.id}`;
        const vetoVoterIds = autoInvalid
          ? []
          : Array.from(this.vetoes.get(key) ?? []);

        // > 50 % der anderen Spieler -> Veto greift
        const isVetoed =
          !autoInvalid && vetoVoterIds.length * 2 > otherPlayersCount;

        return {
          playerId: p.id,
          playerName: p.name,
          rawText,
          normalized: normalizeForDuplicate(rawText),
          autoInvalid,
          invalidReason,
          vetoVoterIds,
          isVetoed,
        };
      });

      // Schritt 2: Nur gültige Antworten für 200 / 100 / 50 auszählen
      const validEntries = preliminary.filter(
        (item) => !item.autoInvalid && !item.isVetoed
      );
      const validTotal = validEntries.length;
      const freq = new Map<string, number>();
      for (const item of validEntries) {
        freq.set(item.normalized, (freq.get(item.normalized) ?? 0) + 1);
      }

      const cells: StadtLandFlussReviewCell[] = preliminary.map((item) => {
        let points = 0;
        let scoreReason: StadtLandFlussScoreReason = 'EMPTY';

        if (item.invalidReason === 'EMPTY') {
          points = 0;
          scoreReason = 'EMPTY';
        } else if (item.invalidReason === 'WRONG_LETTER') {
          points = 0;
          scoreReason = 'WRONG_LETTER';
        } else if (item.isVetoed) {
          points = 0;
          scoreReason = 'VETOED';
        } else if (validTotal === 1) {
          points = POINTS_SOLE;
          scoreReason = 'SOLE';
        } else if ((freq.get(item.normalized) ?? 0) === 1) {
          points = POINTS_UNIQUE;
          scoreReason = 'UNIQUE';
        } else {
          points = POINTS_DUPLICATE;
          scoreReason = 'DUPLICATE';
        }

        return {
          playerId: item.playerId,
          playerName: item.playerName,
          rawText: item.rawText,
          autoInvalid: item.autoInvalid,
          invalidReason: item.invalidReason,
          vetoVoterIds: item.vetoVoterIds,
          vetoThreshold,
          isVetoed: item.isVetoed,
          points,
          scoreReason,
        };
      });

      return {
        categoryIndex,
        categoryName,
        cells,
      };
    });
  }

  private handleConfirmReview(playerId: string): ActionResult {
    if (playerId !== this.ctx.getHostId()) {
      return { ok: false, error: 'Nur der Host kann die Runde abschließen.' };
    }

    if (this.phase !== 'REVIEW') {
      return { ok: false, error: 'Aktuell ist keine Auswertung aktiv.' };
    }

    // Endgültige Punkte & Statistiken für diese Runde verbuchen
    const evaluated = this.computeReviewCategories();
    const players = this.ctx.getPlayers();
    for (const p of players) {
      this.roundDeltas.set(p.id, 0);
    }

    for (const cat of evaluated) {
      for (const cell of cat.cells) {
        if (cell.points > 0) {
          this.roundDeltas.set(
            cell.playerId,
            (this.roundDeltas.get(cell.playerId) ?? 0) + cell.points
          );
          this.matchScores.set(
            cell.playerId,
            (this.matchScores.get(cell.playerId) ?? 0) + cell.points
          );
          this.validCounts.set(
            cell.playerId,
            (this.validCounts.get(cell.playerId) ?? 0) + 1
          );
          if (cell.scoreReason === 'SOLE' || cell.scoreReason === 'UNIQUE') {
            this.uniqueCounts.set(
              cell.playerId,
              (this.uniqueCounts.get(cell.playerId) ?? 0) + 1
            );
          }
          this.ctx.addScore(cell.playerId, cell.points);
        }
      }
    }

    if (this.roundIndex + 1 < this.settings.rounds) {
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
      return { ok: false, error: 'Nur der Host kann eine neue Runde starten.' };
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

