import {
  ActionResult,
  CodenamesCardColor,
  CodenamesClientCard,
  CodenamesClientState,
  CodenamesClue,
  CodenamesLogEntry,
  CodenamesPhase,
  CodenamesPlayerAssignment,
  CodenamesPlayerInfo,
  CodenamesPlayerSummary,
  CodenamesSettings,
  CodenamesTeam,
  CodenamesWinReason,
} from '../../../../shared/types';
import { GameContext, GameModule } from '../../core/GameModule';
import normalWordsRaw from '../../data/codenames_normal.json';
import animeWordsRaw from '../../data/codenames_anime.json';

interface CodenamesWordEntry {
  id: string;
  theme: 'normal' | 'anime';
  word: string;
}

interface InternalCard {
  index: number;
  word: string;
  color: CodenamesCardColor; // Strikt serverseitig bis Aufdeckung / Spymaster / RESULT
  revealed: boolean;
  revealedByTeam: CodenamesTeam | null;
}

const BOARD_SIZE = 25;
const POINTS_WIN = 1000;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function oppositeTeam(team: CodenamesTeam): CodenamesTeam {
  return team === 'red' ? 'blue' : 'red';
}

export class CodenamesGame implements GameModule {
  public readonly id = 'codenames' as const;

  private readonly settings: CodenamesSettings;
  private assignments = new Map<string, CodenamesPlayerAssignment>();
  private wordDeck: CodenamesWordEntry[] = [];
  private deckCursor = 0;

  private round = 0;
  private phase: CodenamesPhase = 'CLUE';
  private startingTeam: CodenamesTeam = 'red';
  private activeTeam: CodenamesTeam = 'red';
  private board: InternalCard[] = [];

  private currentClue: CodenamesClue | null = null;
  private guessesRemaining = 0;
  private logs: CodenamesLogEntry[] = [];

  private winnerTeam: CodenamesTeam | null = null;
  private winReason: CodenamesWinReason | null = null;

  private roundDeltas = new Map<string, number>();
  private matchScores = new Map<string, number>();

  constructor(
    private readonly ctx: GameContext,
    settings?: CodenamesSettings,
    initialAssignments?: Record<string, CodenamesPlayerAssignment>
  ) {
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

  public start(): void {
    this.wordDeck = this.buildWordDeck();
    this.deckCursor = 0;
    this.round = 0;

    for (const p of this.ctx.getPlayers()) {
      this.matchScores.set(p.id, 0);
    }

    this.ensureValidAssignments();
    this.startRound();
  }

  public destroy(): void {
    // Keine offenen Timer vorhanden
  }

  public handleAction(
    playerId: string,
    actionType: string,
    payload: unknown
  ): ActionResult {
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
  public getClientState(playerId: string): CodenamesClientState {
    const players = this.ctx.getPlayers();
    const myAssign = this.assignments.get(playerId) ?? {
      team: 'red' as CodenamesTeam,
      role: 'operative' as const,
    };

    const canSeeSecretColors =
      myAssign.role === 'spymaster' || this.phase === 'RESULT';

    const clientBoard: CodenamesClientCard[] = this.board.map((card) => ({
      index: card.index,
      word: card.word,
      revealed: card.revealed,
      revealedByTeam: card.revealedByTeam,
      color: card.revealed || canSeeSecretColors ? card.color : null,
    }));

    const teamPlayers: CodenamesPlayerInfo[] = players.map((p) => {
      const assign = this.assignments.get(p.id) ?? {
        team: 'red' as CodenamesTeam,
        role: 'operative' as const,
      };
      return {
        playerId: p.id,
        name: p.name,
        connected: p.connected,
        team: assign.team,
        role: assign.role,
      };
    });

    const redRemaining = this.board.filter(
      (c) => c.color === 'red' && !c.revealed
    ).length;
    const blueRemaining = this.board.filter(
      (c) => c.color === 'blue' && !c.revealed
    ).length;

    let roundSummary: CodenamesPlayerSummary[] = [];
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

  private buildWordDeck(): CodenamesWordEntry[] {
    const normalPool = normalWordsRaw as CodenamesWordEntry[];
    const animePool = animeWordsRaw as CodenamesWordEntry[];

    if (this.settings.theme === 'normal') return shuffle(normalPool);
    if (this.settings.theme === 'anime') return shuffle(animePool);
    return shuffle([...normalPool, ...animePool]);
  }

  private drawBoardWords(): CodenamesWordEntry[] {
    if (this.deckCursor + BOARD_SIZE > this.wordDeck.length) {
      this.wordDeck = this.buildWordDeck();
      this.deckCursor = 0;
    }
    const slice = this.wordDeck.slice(this.deckCursor, this.deckCursor + BOARD_SIZE);
    this.deckCursor += BOARD_SIZE;
    return slice;
  }

  private ensureValidAssignments(): void {
    const players = this.ctx.getPlayers();
    for (const p of players) {
      if (!this.assignments.has(p.id)) {
        const redCount = Array.from(this.assignments.values()).filter(
          (a) => a.team === 'red'
        ).length;
        const blueCount = Array.from(this.assignments.values()).filter(
          (a) => a.team === 'blue'
        ).length;
        this.assignments.set(p.id, {
          team: redCount <= blueCount ? 'red' : 'blue',
          role: 'operative',
        });
      }
    }

    // Sicherstellen, dass jedes Team genau 1 Spymaster hat
    for (const team of ['red', 'blue'] as CodenamesTeam[]) {
      const members = players.filter((p) => this.assignments.get(p.id)?.team === team);
      const spymasters = members.filter(
        (p) => this.assignments.get(p.id)?.role === 'spymaster'
      );
      if (spymasters.length === 0 && members.length > 0) {
        this.assignments.set(members[0].id, { team, role: 'spymaster' });
      } else if (spymasters.length > 1) {
        spymasters.slice(1).forEach((extra) => {
          this.assignments.set(extra.id, { team, role: 'operative' });
        });
      }
    }
  }

  private startRound(): void {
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
    const colors: CodenamesCardColor[] = [
      ...Array<CodenamesCardColor>(9).fill(this.startingTeam),
      ...Array<CodenamesCardColor>(8).fill(secondTeam),
      ...(this.settings.assassinEnabled
        ? (['assassin'] as CodenamesCardColor[])
        : (['neutral'] as CodenamesCardColor[])),
      ...Array<CodenamesCardColor>(7).fill('neutral'),
    ];

    const shuffledColors = shuffle(colors);
    this.board = words.map((entry, index) => ({
      index,
      word: entry.word,
      color: shuffledColors[index],
      revealed: false,
      revealedByTeam: null,
    }));

    this.pushLog(
      `Runde ${this.round} gestartet – Team ${
        this.startingTeam === 'red' ? 'Rot' : 'Blau'
      } beginnt (9 Karten).`
    );

    this.ctx.broadcastState();
  }

  private handleSubmitClue(playerId: string, payload: unknown): ActionResult {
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

    const rawWord =
      typeof payload === 'object' &&
      payload !== null &&
      'word' in payload &&
      typeof (payload as { word: unknown }).word === 'string'
        ? (payload as { word: string }).word
        : '';

    const rawCount =
      typeof payload === 'object' &&
      payload !== null &&
      'count' in payload &&
      typeof (payload as { count: unknown }).count === 'number'
        ? (payload as { count: number }).count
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
          error:
            'Bitte gib genau EIN Wort ohne Leerzeichen ein (oder lass das Feld leer für Call-Ansage).',
        };
      }

      const lower = cleanWord.toLowerCase();
      const matchesBoardWord = this.board.some(
        (c) => !c.revealed && c.word.toLowerCase() === lower
      );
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
    this.pushLog(
      `Chef (${teamLabel}): ${this.currentClue.word ?? '(Im Call)'} · ${count}`
    );

    this.ctx.broadcastState();
    return { ok: true };
  }

  private handlePickCard(playerId: string, payload: unknown): ActionResult {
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

    const cardIndex =
      typeof payload === 'object' &&
      payload !== null &&
      'cardIndex' in payload &&
      typeof (payload as { cardIndex: unknown }).cardIndex === 'number'
        ? (payload as { cardIndex: number }).cardIndex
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

      const ownRemaining = this.board.filter(
        (c) => c.color === this.activeTeam && !c.revealed
      ).length;
      if (ownRemaining === 0) {
        this.finishRound(this.activeTeam, 'ALL_FOUND');
        return { ok: true };
      }

      this.guessesRemaining -= 1;
      if (this.guessesRemaining <= 0) {
        this.switchTurnTo(opponent);
      } else {
        this.ctx.broadcastState();
      }
      return { ok: true };
    }

    // 3. Gegnerische Karte
    if (card.color === opponent) {
      this.pushLog(
        `${actorName} deckt „${card.word}“ auf – Karte des Gegners!`
      );

      const opponentRemaining = this.board.filter(
        (c) => c.color === opponent && !c.revealed
      ).length;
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

  private handleEndTurn(playerId: string): ActionResult {
    if (this.phase !== 'GUESS') {
      return { ok: false, error: 'Der Zug kann aktuell nicht beendet werden.' };
    }

    const assign = this.assignments.get(playerId);
    const isActiveOperative =
      assign?.team === this.activeTeam && assign?.role === 'operative';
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

  private switchTurnTo(nextTeam: CodenamesTeam): void {
    this.activeTeam = nextTeam;
    this.phase = 'CLUE';
    this.currentClue = null;
    this.guessesRemaining = 0;
    this.ctx.broadcastState();
  }

  private finishRound(winner: CodenamesTeam, reason: CodenamesWinReason): void {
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

  private handleNextRound(playerId: string, payload: unknown): ActionResult {
    if (playerId !== this.ctx.getHostId()) {
      return { ok: false, error: 'Nur der Host kann eine neue Runde starten.' };
    }

    if (this.phase !== 'RESULT') {
      return { ok: false, error: 'Aktuell ist kein Rundenwechsel möglich.' };
    }

    const rotateSpymasters =
      typeof payload === 'object' &&
      payload !== null &&
      'rotateSpymasters' in payload &&
      Boolean((payload as { rotateSpymasters: unknown }).rotateSpymasters);

    if (rotateSpymasters) {
      this.rotateTeamSpymasters();
    }

    this.ensureValidAssignments();
    this.startRound();
    return { ok: true };
  }

  private rotateTeamSpymasters(): void {
    const players = this.ctx.getPlayers();
    for (const team of ['red', 'blue'] as CodenamesTeam[]) {
      const members = players.filter((p) => this.assignments.get(p.id)?.team === team);
      if (members.length < 2) continue;

      const currentIdx = members.findIndex(
        (p) => this.assignments.get(p.id)?.role === 'spymaster'
      );
      const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % members.length : 0;

      members.forEach((m, idx) => {
        this.assignments.set(m.id, {
          team,
          role: idx === nextIdx ? 'spymaster' : 'operative',
        });
      });
    }
  }

  private pushLog(text: string): void {
    this.logs.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text,
    });
  }
}
