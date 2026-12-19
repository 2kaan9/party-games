export interface SoloBestScores {
  reactionBestMs: number | null;
  chimpBestLevel: number | null;
  mathBestScore: number | null;
}

export const SOLO_STORAGE_KEY = 'partybox_solo_best_scores_v1';

export const DEFAULT_SOLO_SCORES: SoloBestScores = {
  reactionBestMs: null,
  chimpBestLevel: null,
  mathBestScore: null,
};

function sanitizePositiveInt(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded > 0 ? rounded : null;
}

export function loadSoloScores(): SoloBestScores {
  try {
    const raw = window.localStorage.getItem(SOLO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SOLO_SCORES };
    const parsed = JSON.parse(raw) as Partial<SoloBestScores> | null;
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_SOLO_SCORES };
    }
    return {
      reactionBestMs: sanitizePositiveInt(parsed.reactionBestMs),
      chimpBestLevel: sanitizePositiveInt(parsed.chimpBestLevel),
      mathBestScore: sanitizePositiveInt(parsed.mathBestScore),
    };
  } catch {
    return { ...DEFAULT_SOLO_SCORES };
  }
}

export function saveSoloScores(scores: SoloBestScores): void {
  try {
    window.localStorage.setItem(SOLO_STORAGE_KEY, JSON.stringify(scores));
  } catch {
    // localStorage ggf. im Privatmodus blockiert - still ignorieren
  }
}

export function updateReactionBest(ms: number): {
  scores: SoloBestScores;
  isNewBest: boolean;
} {
  const cleanMs = sanitizePositiveInt(ms);
  const current = loadSoloScores();
  if (cleanMs === null) {
    return { scores: current, isNewBest: false };
  }

  const isNewBest =
    current.reactionBestMs === null || cleanMs < current.reactionBestMs;
  if (!isNewBest) {
    return { scores: current, isNewBest: false };
  }

  const next: SoloBestScores = {
    ...current,
    reactionBestMs: cleanMs,
  };
  saveSoloScores(next);
  return { scores: next, isNewBest: true };
}

export function updateChimpBest(level: number): {
  scores: SoloBestScores;
  isNewBest: boolean;
} {
  const cleanLevel = sanitizePositiveInt(level);
  const current = loadSoloScores();
  if (cleanLevel === null) {
    return { scores: current, isNewBest: false };
  }

  const isNewBest =
    current.chimpBestLevel === null || cleanLevel > current.chimpBestLevel;
  if (!isNewBest) {
    return { scores: current, isNewBest: false };
  }

  const next: SoloBestScores = {
    ...current,
    chimpBestLevel: cleanLevel,
  };
  saveSoloScores(next);
  return { scores: next, isNewBest: true };
}

export function updateMathBest(score: number): {
  scores: SoloBestScores;
  isNewBest: boolean;
} {
  const cleanScore = sanitizePositiveInt(score);
  const current = loadSoloScores();
  if (cleanScore === null) {
    return { scores: current, isNewBest: false };
  }

  const isNewBest =
    current.mathBestScore === null || cleanScore > current.mathBestScore;
  if (!isNewBest) {
    return { scores: current, isNewBest: false };
  }

  const next: SoloBestScores = {
    ...current,
    mathBestScore: cleanScore,
  };
  saveSoloScores(next);
  return { scores: next, isNewBest: true };
}

export function resetSoloScores(): SoloBestScores {
  const fresh = { ...DEFAULT_SOLO_SCORES };
  saveSoloScores(fresh);
  return fresh;
}
