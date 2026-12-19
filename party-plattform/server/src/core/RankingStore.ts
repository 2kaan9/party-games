import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  ActionResult,
  AvatarOverlay,
  GameId,
  GameStatBreakdown,
  MatchHistoryEntry,
  PlayerExtraStats,
  PlayerRankingProfile,
  RankingAwardTitle,
  RankingsResponse,
  TeamModeCategory,
  TeamRankingEntry,
} from '../../../shared/types';

// ============================================================================
// INTERNE SPEICHERSTRUKTUR (server/src/data/rankings.json)
// pinHash verlässt diese Klasse NIEMALS!
// ============================================================================

interface StoredPlayerRecord {
  name: string;
  pinHash: string; // Format: "<saltHex>:<scryptHashHex>"
  avatar: string | null;
  overlay: AvatarOverlay;
  solo: {
    elo: number;
    wins: number;
    losses: number;
    matches: number;
    byGame: Partial<Record<GameId, GameStatBreakdown>>;
  };
  stats: PlayerExtraStats;
}

interface StoredTeamRecord {
  size: 2 | 3 | 4;
  members: string[];
  elo: number;
  wins: number;
  losses: number;
  matches: number;
  byGame: Partial<Record<GameId, GameStatBreakdown>>;
}

interface RankingsFileData {
  version: 1;
  players: Record<string, StoredPlayerRecord>; // Key: normalisierter Spielername (lowercase)
  teams: {
    '2v2': Record<string, StoredTeamRecord>;
    '3v3': Record<string, StoredTeamRecord>;
    '4v4': Record<string, StoredTeamRecord>;
  };
  history: MatchHistoryEntry[];
}

// ============================================================================
// EINGABE-TYPEN FÜR recordMatch(...)
// ============================================================================

export interface PlayerMatchStatDelta {
  fastestSolveCount?: number;
  bluffTricks?: number;
  closeLosses?: number;
  accuracyPercent?: number; // 0 bis 100
}

export interface RecordSoloParticipant {
  name: string;
  rank: number; // 1 = bester Platz (gleiche Ränge bei Gleichstand erlaubt)
  score: number;
  statDelta?: PlayerMatchStatDelta;
}

export interface RecordSoloMatchInput {
  gameId: GameId;
  mode: 'solo';
  participants: RecordSoloParticipant[];
  summary?: string;
}

export interface RecordTeamMatchInput {
  gameId: GameId;
  mode: TeamModeCategory;
  winningTeam: string[];
  losingTeam: string[];
  playerStats?: Record<string, PlayerMatchStatDelta>;
  summary?: string;
}

export type RecordMatchInput = RecordSoloMatchInput | RecordTeamMatchInput;

// ============================================================================
// KONSTANTEN & HILFSFUNKTIONEN
// ============================================================================

const INITIAL_ELO = 1000;
const ELO_K_FACTOR = 32;
const MAX_HISTORY_ENTRIES = 50;
const VALID_OVERLAYS: AvatarOverlay[] = [
  'none',
  'sunglasses',
  'party',
  'halo',
  'clown',
];

function normalizePlayerKey(rawName: string): string {
  return rawName.trim().replace(/\s+/g, ' ').toLowerCase();
}

function sanitizeDisplayName(rawName: string): string {
  return rawName.trim().replace(/\s+/g, ' ').slice(0, 18);
}

function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPinHash(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const actualBuf = crypto.scryptSync(pin, salt, expectedBuf.length);
    if (expectedBuf.length !== actualBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
  } catch {
    return false;
  }
}

function calcWinrate(wins: number, matches: number): number {
  if (matches <= 0) return 0;
  return Math.round((wins / matches) * 100);
}

function expectedEloScore(playerElo: number, opponentElo: number): number {
  return 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
}

function createDefaultBreakdown(): GameStatBreakdown {
  return {
    elo: INITIAL_ELO,
    wins: 0,
    losses: 0,
    matches: 0,
  };
}

function createEmptyFileData(): RankingsFileData {
  return {
    version: 1,
    players: {},
    teams: {
      '2v2': {},
      '3v3': {},
      '4v4': {},
    },
    history: [],
  };
}

function buildTeamKey(members: string[]): { key: string; sortedMembers: string[] } {
  const sortedMembers = [...members]
    .map(sanitizeDisplayName)
    .sort((a, b) => a.localeCompare(b, 'de', { sensitivity: 'base' }));
  return {
    key: sortedMembers.join(' & '),
    sortedMembers,
  };
}

function expectedTeamSize(mode: TeamModeCategory): 2 | 3 | 4 {
  if (mode === '2v2') return 2;
  if (mode === '3v3') return 3;
  return 4;
}

function resolveDefaultRankingsFilePath(): string {
  // Funktioniert sowohl unter `tsx src/index.ts` als auch unter `node dist/index.js`
  const cwdSrcData = path.resolve(process.cwd(), 'src/data');
  if (fs.existsSync(cwdSrcData)) {
    return path.join(cwdSrcData, 'rankings.json');
  }
  const serverSrcData = path.resolve(process.cwd(), 'server/src/data');
  if (fs.existsSync(serverSrcData)) {
    return path.join(serverSrcData, 'rankings.json');
  }
  return path.resolve(__dirname, '../data/rankings.json');
}

// ============================================================================
// RANKING STORE SERVICE
// ============================================================================

export class RankingStore {
  private readonly filePath: string;
  private data: RankingsFileData;

  constructor(customFilePath?: string) {
    this.filePath = customFilePath ?? resolveDefaultRankingsFilePath();
    this.data = this.loadFromDisk();
  }

  private loadFromDisk(): RankingsFileData {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (!fs.existsSync(this.filePath)) {
      const initial = createEmptyFileData();
      this.writeAtomically(initial);
      return initial;
    }

    try {
      const raw = fs.readFileSync(this.filePath, 'utf8').replace(/^\uFEFF/, '');
      if (!raw.trim()) {
        const initial = createEmptyFileData();
        this.writeAtomically(initial);
        return initial;
      }

      const parsed = JSON.parse(raw) as Partial<RankingsFileData>;
      return {
        version: 1,
        players: parsed.players ?? {},
        teams: {
          '2v2': parsed.teams?.['2v2'] ?? {},
          '3v3': parsed.teams?.['3v3'] ?? {},
          '4v4': parsed.teams?.['4v4'] ?? {},
        },
        history: Array.isArray(parsed.history)
          ? parsed.history.slice(0, MAX_HISTORY_ENTRIES)
          : [],
      };
    } catch (err) {
      console.error(
        `[RankingStore] Fehler beim Lesen von ${this.filePath}, lege saubere Basis an:`,
        err
      );
      const fallback = createEmptyFileData();
      this.writeAtomically(fallback);
      return fallback;
    }
  }

  // Atomares Speichern über temporäre Datei + renameSync gegen Datenverlust
  private writeAtomically(payload: RankingsFileData): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const tempPath = `${this.filePath}.tmp.${process.pid}.${Date.now()}`;
    const serialized = JSON.stringify(payload, null, 2);

    try {
      fs.writeFileSync(tempPath, serialized, 'utf8');
      fs.renameSync(tempPath, this.filePath);
    } catch (err) {
      if (fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath);
        } catch {
          // Temporäre Datei konnte nicht entfernt werden
        }
      }
      throw err;
    }
  }

  private save(): void {
    this.writeAtomically(this.data);
  }

  // Ermittelt die aktuelle Nr. 1 im gesamten Solo-Ranking (für die automatische Krone)
  private findSoloCrownHolderKey(): string | null {
    let bestKey: string | null = null;
    let bestRecord: StoredPlayerRecord | null = null;

    for (const [key, rec] of Object.entries(this.data.players)) {
      if (rec.solo.matches <= 0) continue;
      if (!bestRecord) {
        bestKey = key;
        bestRecord = rec;
        continue;
      }
      if (
        rec.solo.elo > bestRecord.solo.elo ||
        (rec.solo.elo === bestRecord.solo.elo &&
          rec.solo.wins > bestRecord.solo.wins) ||
        (rec.solo.elo === bestRecord.solo.elo &&
          rec.solo.wins === bestRecord.solo.wins &&
          rec.solo.matches > bestRecord.solo.matches)
      ) {
        bestKey = key;
        bestRecord = rec;
      }
    }

    return bestKey;
  }

  private toPublicProfile(
    key: string,
    record: StoredPlayerRecord,
    crownKey: string | null,
    gameFilter?: GameId
  ): PlayerRankingProfile {
    const source = gameFilter ? record.solo.byGame[gameFilter] : record.solo;
    const elo = source?.elo ?? INITIAL_ELO;
    const wins = source?.wins ?? 0;
    const losses = source?.losses ?? 0;
    const matches = source?.matches ?? 0;

    // Tiefe Kopie ohne pinHash!
    const byGameCopy: Partial<Record<GameId, GameStatBreakdown>> = {};
    for (const [gid, stats] of Object.entries(record.solo.byGame)) {
      if (stats) {
        byGameCopy[gid as GameId] = { ...stats };
      }
    }

    return {
      name: record.name,
      avatar: record.avatar,
      overlay: record.overlay,
      isSoloCrown: crownKey !== null && key === crownKey,
      solo: {
        elo,
        wins,
        losses,
        matches,
        winrate: calcWinrate(wins, matches),
        byGame: byGameCopy,
      },
      stats: { ...record.stats },
    };
  }

  // --------------------------------------------------------------------------
  // 1. PIN-Authentifizierung & Profil-Erstellung (nur für Wettkampf-Modus)
  // --------------------------------------------------------------------------
  public verifyOrCreatePlayer(
    rawName: string,
    rawPin: string
  ): ActionResult<{ profile: PlayerRankingProfile; created: boolean }> {
    const name = sanitizeDisplayName(rawName);
    if (name.length < 2) {
      return {
        ok: false,
        error: 'Bitte gib einen Namen mit mindestens 2 Zeichen ein.',
      };
    }

    const pin = rawPin.trim();
    if (!isValidPin(pin)) {
      return {
        ok: false,
        error: 'Bitte gib eine exakt 4-stellige PIN (0000–9999) ein.',
      };
    }

    const key = normalizePlayerKey(name);
    const existing = this.data.players[key];
    const crownKey = this.findSoloCrownHolderKey();

    if (existing) {
      if (!verifyPinHash(pin, existing.pinHash)) {
        return {
          ok: false,
          error: 'Die eingegebene PIN für dieses Profil ist nicht korrekt.',
        };
      }

      return {
        ok: true,
        data: {
          profile: this.toPublicProfile(key, existing, crownKey),
          created: false,
        },
      };
    }

    const createdRecord: StoredPlayerRecord = {
      name,
      pinHash: hashPin(pin),
      avatar: null,
      overlay: 'none',
      solo: {
        elo: INITIAL_ELO,
        wins: 0,
        losses: 0,
        matches: 0,
        byGame: {},
      },
      stats: {
        totalGames: 0,
        fastestSolveCount: 0,
        bluffTricks: 0,
        closeLosses: 0,
        bestAccuracy: 0,
      },
    };

    this.data.players[key] = createdRecord;
    this.save();

    return {
      ok: true,
      data: {
        profile: this.toPublicProfile(key, createdRecord, crownKey),
        created: true,
      },
    };
  }

  // --------------------------------------------------------------------------
  // 2. Avatar-Overlay per Name + PIN aktualisieren
  // --------------------------------------------------------------------------
  public setOverlay(
    rawName: string,
    rawPin: string,
    overlay: AvatarOverlay
  ): ActionResult<PlayerRankingProfile> {
    if (!VALID_OVERLAYS.includes(overlay)) {
      return { ok: false, error: 'Ungültiges Overlay ausgewählt.' };
    }

    const pin = rawPin.trim();
    if (!isValidPin(pin)) {
      return {
        ok: false,
        error: 'Bitte gib deine 4-stellige PIN zur Bestätigung ein.',
      };
    }

    const key = normalizePlayerKey(rawName);
    const existing = this.data.players[key];
    if (!existing) {
      return { ok: false, error: 'Spielerprofil wurde nicht gefunden.' };
    }

    if (!verifyPinHash(pin, existing.pinHash)) {
      return { ok: false, error: 'PIN ist nicht korrekt.' };
    }

    existing.overlay = overlay;
    this.save();

    const crownKey = this.findSoloCrownHolderKey();
    return {
      ok: true,
      data: this.toPublicProfile(key, existing, crownKey),
    };
  }

  // Hilfsmethode für lesenden Profilabruf (ohne pinHash)
  public getPlayerProfile(rawName: string): PlayerRankingProfile | null {
    const key = normalizePlayerKey(rawName);
    const existing = this.data.players[key];
    if (!existing) return null;
    return this.toPublicProfile(key, existing, this.findSoloCrownHolderKey());
  }

  // --------------------------------------------------------------------------
  // 3. Match-Wertung & automatische Elo-Berechnung (Start 1000, K = 32)
  // --------------------------------------------------------------------------
  public recordMatch(
    input: RecordMatchInput
  ): ActionResult<MatchHistoryEntry> {
    if (input.mode === 'solo') {
      return this.recordSoloMatch(input);
    }
    return this.recordTeamMatch(input);
  }

  private applyExtraStats(
    record: StoredPlayerRecord,
    delta?: PlayerMatchStatDelta
  ): void {
    record.stats.totalGames += 1;
    if (!delta) return;

    if (delta.fastestSolveCount && delta.fastestSolveCount > 0) {
      record.stats.fastestSolveCount += Math.round(delta.fastestSolveCount);
    }
    if (delta.bluffTricks && delta.bluffTricks > 0) {
      record.stats.bluffTricks += Math.round(delta.bluffTricks);
    }
    if (delta.closeLosses && delta.closeLosses > 0) {
      record.stats.closeLosses += Math.round(delta.closeLosses);
    }
    if (
      typeof delta.accuracyPercent === 'number' &&
      Number.isFinite(delta.accuracyPercent)
    ) {
      const clamped = Math.max(0, Math.min(100, Math.round(delta.accuracyPercent)));
      if (clamped > record.stats.bestAccuracy) {
        record.stats.bestAccuracy = clamped;
      }
    }
  }

  private recordSoloMatch(
    input: RecordSoloMatchInput
  ): ActionResult<MatchHistoryEntry> {
    // Nur registrierte Wettkampf-Profile werten
    const resolved = input.participants
      .map((p) => {
        const key = normalizePlayerKey(p.name);
        const record = this.data.players[key];
        return record ? { key, record, participant: p } : null;
      })
      .filter(
        (
          item
        ): item is {
          key: string;
          record: StoredPlayerRecord;
          participant: RecordSoloParticipant;
        } => item !== null
      );

    if (resolved.length < 2) {
      return {
        ok: false,
        error: 'Für eine Solo-Wertung werden mindestens 2 verifizierte Spieler benötigt.',
      };
    }

    // Nach Rang (aufsteigend) und Score (absteigend) sortieren
    resolved.sort((a, b) => {
      if (a.participant.rank !== b.participant.rank) {
        return a.participant.rank - b.participant.rank;
      }
      return b.participant.score - a.participant.score;
    });

    const n = resolved.length;
    const totalSoloElo = resolved.reduce((acc, r) => acc + r.record.solo.elo, 0);
    const totalGameElo = resolved.reduce(
      (acc, r) =>
        acc + (r.record.solo.byGame[input.gameId]?.elo ?? INITIAL_ELO),
      0
    );

    // Gleichstands-fähige normierte Platzierungspunkte S in [0, 1] berechnen
    const actualScores = new Map<string, number>();
    let idx = 0;
    while (idx < n) {
      let end = idx;
      while (
        end + 1 < n &&
        resolved[end + 1].participant.rank === resolved[idx].participant.rank
      ) {
        end += 1;
      }
      const avgPosition = (idx + end) / 2;
      const normScore = n > 1 ? 1 - avgPosition / (n - 1) : 0.5;
      for (let k = idx; k <= end; k++) {
        actualScores.set(resolved[k].key, normScore);
      }
      idx = end + 1;
    }

    const bestRank = resolved[0].participant.rank;
    const topScore = resolved[0].participant.score;
    const eloDelta: Record<string, number> = {};
    const winners: string[] = [];
    const losers: string[] = [];

    // Vorherige Elos sichern, damit Updates innerhalb derselben Runde symmetrisch bleiben
    const computedDeltas = resolved.map((entry) => {
      const avgOppSoloElo = (totalSoloElo - entry.record.solo.elo) / (n - 1);
      const actualS = actualScores.get(entry.key) ?? 0.5;
      const expectedSolo = expectedEloScore(entry.record.solo.elo, avgOppSoloElo);
      const deltaSolo = Math.round(ELO_K_FACTOR * (actualS - expectedSolo));

      const currentGameStats =
        entry.record.solo.byGame[input.gameId] ?? createDefaultBreakdown();
      const avgOppGameElo = (totalGameElo - currentGameStats.elo) / (n - 1);
      const expectedGame = expectedEloScore(currentGameStats.elo, avgOppGameElo);
      const deltaGame = Math.round(ELO_K_FACTOR * (actualS - expectedGame));

      return { entry, deltaSolo, deltaGame };
    });

    for (const { entry, deltaSolo, deltaGame } of computedDeltas) {
      const isWinner = entry.participant.rank === bestRank;
      const rec = entry.record;

      rec.solo.elo = Math.max(100, rec.solo.elo + deltaSolo);
      rec.solo.matches += 1;
      if (isWinner) {
        rec.solo.wins += 1;
        winners.push(rec.name);
      } else {
        rec.solo.losses += 1;
        losers.push(rec.name);
      }

      const gameStats = rec.solo.byGame[input.gameId] ?? createDefaultBreakdown();
      gameStats.elo = Math.max(100, gameStats.elo + deltaGame);
      gameStats.matches += 1;
      if (isWinner) {
        gameStats.wins += 1;
      } else {
        gameStats.losses += 1;
      }
      rec.solo.byGame[input.gameId] = gameStats;

      // Automatische Pechvogel-Erkennung: knapper 2. Platz (<= 15% Abstand zum 1. Platz)
      const statDelta: PlayerMatchStatDelta = { ...(entry.participant.statDelta ?? {}) };
      if (
        !statDelta.closeLosses &&
        entry.participant.rank === 2 &&
        topScore > 0 &&
        topScore - entry.participant.score <= Math.ceil(topScore * 0.15)
      ) {
        statDelta.closeLosses = 1;
      }

      this.applyExtraStats(rec, statDelta);
      eloDelta[rec.name] = deltaSolo;
    }

    const historyEntry: MatchHistoryEntry = {
      id: `m-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      timestamp: Date.now(),
      gameId: input.gameId,
      mode: 'solo',
      winners,
      losers,
      eloDelta,
      summary:
        input.summary ??
        `${winners.join(' & ')} gewinnt (${resolved.length} Spieler)`,
    };

    this.pushHistory(historyEntry);
    this.save();

    return { ok: true, data: historyEntry };
  }

  private recordTeamMatch(
    input: RecordTeamMatchInput
  ): ActionResult<MatchHistoryEntry> {
    const requiredSize = expectedTeamSize(input.mode);

    const resolveNames = (names: string[]): StoredPlayerRecord[] | null => {
      const records: StoredPlayerRecord[] = [];
      for (const raw of names) {
        const rec = this.data.players[normalizePlayerKey(raw)];
        if (!rec) return null;
        records.push(rec);
      }
      return records;
    };

    const winRecords = resolveNames(input.winningTeam);
    const loseRecords = resolveNames(input.losingTeam);

    if (
      !winRecords ||
      !loseRecords ||
      winRecords.length !== requiredSize ||
      loseRecords.length !== requiredSize
    ) {
      return {
        ok: false,
        error: `Für eine ${input.mode}-Wertung müssen beide Teams je ${requiredSize} verifizierte Spieler enthalten.`,
      };
    }

    const winInfo = buildTeamKey(winRecords.map((r) => r.name));
    const loseInfo = buildTeamKey(loseRecords.map((r) => r.name));

    if (winInfo.key === loseInfo.key) {
      return { ok: false, error: 'Gewinner- und Verliererteam dürfen nicht identisch sein.' };
    }

    const bucket = this.data.teams[input.mode];
    const winTeam: StoredTeamRecord = bucket[winInfo.key] ?? {
      size: requiredSize,
      members: winInfo.sortedMembers,
      elo: INITIAL_ELO,
      wins: 0,
      losses: 0,
      matches: 0,
      byGame: {},
    };
    const loseTeam: StoredTeamRecord = bucket[loseInfo.key] ?? {
      size: requiredSize,
      members: loseInfo.sortedMembers,
      elo: INITIAL_ELO,
      wins: 0,
      losses: 0,
      matches: 0,
      byGame: {},
    };

    // Standard-Elo-Formel (K = 32)
    const expWinOverall = expectedEloScore(winTeam.elo, loseTeam.elo);
    const deltaOverall = Math.max(1, Math.round(ELO_K_FACTOR * (1 - expWinOverall)));

    winTeam.elo = Math.max(100, winTeam.elo + deltaOverall);
    winTeam.wins += 1;
    winTeam.matches += 1;

    loseTeam.elo = Math.max(100, loseTeam.elo - deltaOverall);
    loseTeam.losses += 1;
    loseTeam.matches += 1;

    // Spielspezifische Team-Statistik aktualisieren
    const winGame = winTeam.byGame[input.gameId] ?? createDefaultBreakdown();
    const loseGame = loseTeam.byGame[input.gameId] ?? createDefaultBreakdown();
    const expWinGame = expectedEloScore(winGame.elo, loseGame.elo);
    const deltaGame = Math.max(1, Math.round(ELO_K_FACTOR * (1 - expWinGame)));

    winGame.elo = Math.max(100, winGame.elo + deltaGame);
    winGame.wins += 1;
    winGame.matches += 1;
    winTeam.byGame[input.gameId] = winGame;

    loseGame.elo = Math.max(100, loseGame.elo - deltaGame);
    loseGame.losses += 1;
    loseGame.matches += 1;
    loseTeam.byGame[input.gameId] = loseGame;

    bucket[winInfo.key] = winTeam;
    bucket[loseInfo.key] = loseTeam;

    // Allgemeine Spieler-Statistiken (totalGames + optionale Zusatztitel) fortschreiben
    for (const rec of [...winRecords, ...loseRecords]) {
      const extra =
        input.playerStats?.[rec.name] ??
        input.playerStats?.[normalizePlayerKey(rec.name)];
      this.applyExtraStats(rec, extra);
    }

    const historyEntry: MatchHistoryEntry = {
      id: `m-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      timestamp: Date.now(),
      gameId: input.gameId,
      mode: input.mode,
      winners: [winInfo.key],
      losers: [loseInfo.key],
      eloDelta: {
        [winInfo.key]: deltaOverall,
        [loseInfo.key]: -deltaOverall,
      },
      summary:
        input.summary ?? `${winInfo.key} schlägt ${loseInfo.key} (${input.mode})`,
    };

    this.pushHistory(historyEntry);
    this.save();

    return { ok: true, data: historyEntry };
  }

  private pushHistory(entry: MatchHistoryEntry): void {
    this.data.history.unshift(entry);
    if (this.data.history.length > MAX_HISTORY_ENTRIES) {
      this.data.history = this.data.history.slice(0, MAX_HISTORY_ENTRIES);
    }
  }

  // --------------------------------------------------------------------------
  // 4. Öffentliche Ranglisten + automatische Krone + Statistik-Titel
  //    (NIEMALS pinHash im Rückgabewert!)
  // --------------------------------------------------------------------------
  public getPublicRankings(gameFilter?: GameId): RankingsResponse {
    const crownKey = this.findSoloCrownHolderKey();
    const soloCrownHolder = crownKey ? this.data.players[crownKey].name : null;

    const solo: PlayerRankingProfile[] = Object.entries(this.data.players)
      .filter(([, rec]) => {
        if (gameFilter) {
          return (rec.solo.byGame[gameFilter]?.matches ?? 0) > 0;
        }
        return rec.solo.matches > 0;
      })
      .map(([key, rec]) =>
        this.toPublicProfile(key, rec, crownKey, gameFilter)
      )
      .sort((a, b) => {
        if (b.solo.elo !== a.solo.elo) return b.solo.elo - a.solo.elo;
        if (b.solo.wins !== a.solo.wins) return b.solo.wins - a.solo.wins;
        return b.solo.matches - a.solo.matches;
      });

    const buildTeamList = (mode: TeamModeCategory): TeamRankingEntry[] => {
      return Object.entries(this.data.teams[mode])
        .filter(([, team]) => {
          if (gameFilter) {
            return (team.byGame[gameFilter]?.matches ?? 0) > 0;
          }
          return team.matches > 0;
        })
        .map(([key, team]) => {
          const source = gameFilter ? team.byGame[gameFilter] : team;
          const elo = source?.elo ?? INITIAL_ELO;
          const wins = source?.wins ?? 0;
          const losses = source?.losses ?? 0;
          const matches = source?.matches ?? 0;

          const byGameCopy: Partial<Record<GameId, GameStatBreakdown>> = {};
          for (const [gid, stats] of Object.entries(team.byGame)) {
            if (stats) byGameCopy[gid as GameId] = { ...stats };
          }

          return {
            key,
            size: team.size,
            mode,
            members: [...team.members],
            elo,
            wins,
            losses,
            matches,
            winrate: calcWinrate(wins, matches),
            byGame: byGameCopy,
          };
        })
        .sort((a, b) => {
          if (b.elo !== a.elo) return b.elo - a.elo;
          if (b.wins !== a.wins) return b.wins - a.wins;
          return b.matches - a.matches;
        });
    };

    const history = gameFilter
      ? this.data.history.filter((h) => h.gameId === gameFilter)
      : [...this.data.history];

    const titles = this.computeAwardTitles();

    return {
      gameFilter: gameFilter ?? null,
      soloCrownHolder,
      solo,
      teams: {
        '2v2': buildTeamList('2v2'),
        '3v3': buildTeamList('3v3'),
        '4v4': buildTeamList('4v4'),
      },
      history,
      titles,
    };
  }

  private computeAwardTitles(): RankingAwardTitle[] {
    const allPlayers = Object.values(this.data.players);
    const titles: RankingAwardTitle[] = [];

    const pickTop = (
      selector: (p: StoredPlayerRecord) => number
    ): StoredPlayerRecord | null => {
      let best: StoredPlayerRecord | null = null;
      let bestVal = 0;
      for (const p of allPlayers) {
        const val = selector(p);
        if (val > bestVal) {
          bestVal = val;
          best = p;
        }
      }
      return best;
    };

    const sharpshooter = pickTop((p) => p.stats.bestAccuracy);
    if (sharpshooter) {
      titles.push({
        id: 'scharfschuetze',
        title: 'Scharfschütze',
        description: 'Höchste Trefferquote',
        playerName: sharpshooter.name,
        avatar: sharpshooter.avatar,
        overlay: sharpshooter.overlay,
        valueLabel: `${sharpshooter.stats.bestAccuracy}% Trefferquote`,
      });
    }

    const speedrunner = pickTop((p) => p.stats.fastestSolveCount);
    if (speedrunner) {
      titles.push({
        id: 'speedrunner',
        title: 'Speedrunner',
        description: 'Meiste schnellste richtige Antworten',
        playerName: speedrunner.name,
        avatar: speedrunner.avatar,
        overlay: speedrunner.overlay,
        valueLabel: `${speedrunner.stats.fastestSolveCount}× Schnellster`,
      });
    }

    const liar = pickTop((p) => p.stats.bluffTricks);
    if (liar) {
      titles.push({
        id: 'luegner',
        title: 'Lügner des Abends',
        description: 'Meiste getäuschte Mitspieler',
        playerName: liar.name,
        avatar: liar.avatar,
        overlay: liar.overlay,
        valueLabel: `${liar.stats.bluffTricks}× getäuscht`,
      });
    }

    const unlucky = pickTop((p) => p.stats.closeLosses);
    if (unlucky) {
      titles.push({
        id: 'pechvogel',
        title: 'Pechvogel',
        description: 'Meiste knappe 2. Plätze',
        playerName: unlucky.name,
        avatar: unlucky.avatar,
        overlay: unlucky.overlay,
        valueLabel: `${unlucky.stats.closeLosses}× knapp 2. Platz`,
      });
    }

    return titles;
  }
}
