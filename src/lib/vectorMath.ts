/**
 * Pure vector math, semantic similarity ranking, and calibrated decision rubric helpers.
 * Zero side effects — decoupled for deterministic unit testing via node:test.
 */

export function l2Normalize(vec: readonly number[]): number[] {
  let sumSq = 0;
  for (let i = 0; i < vec.length; i++) {
    const v = vec[i];
    if (Number.isFinite(v)) {
      sumSq += v * v;
    }
  }
  const mag = Math.sqrt(sumSq);
  if (mag === 0) {
    return vec.map(() => 0);
  }
  return vec.map((v) => (Number.isFinite(v) ? v / mag : 0));
}

export function computeCosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    const va = a[i];
    const vb = b[i];
    if (!Number.isFinite(va) || !Number.isFinite(vb)) continue;
    dot += va * vb;
    magA += va * va;
    magB += vb * vb;
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  if (denom === 0) return 0;
  return Math.max(-1, Math.min(1, dot / denom));
}

export interface RankedSimilarityResult<T> {
  item: T;
  score: number;
  matchPercent: number;
}

export function rankBySimilarity<T>(
  queryVector: readonly number[],
  candidates: ReadonlyArray<{ item: T; vector: readonly number[] }>,
  options?: { topK?: number; minScore?: number }
): RankedSimilarityResult<T>[] {
  const topK = options?.topK ?? candidates.length;
  const minScore = options?.minScore ?? -1;

  const scored: RankedSimilarityResult<T>[] = [];
  for (const candidate of candidates) {
    const score = computeCosineSimilarity(queryVector, candidate.vector);
    if (score >= minScore) {
      // Map cosine [-1, 1] or [0, 1] into intuitive 0..100 match percentage clamped cleanly
      const matchPercent = Math.round(Math.max(0, Math.min(1, score)) * 1000) / 10;
      scored.push({
        item: candidate.item,
        score: Number(score.toFixed(6)),
        matchPercent,
      });
    }
  }

  scored.sort((x, y) => y.score - x.score);
  return scored.slice(0, Math.max(0, topK));
}

export function normalizeRubricScore(score: number, rubricLength: number): number {
  if (!Number.isFinite(score) || rubricLength <= 1) {
    return 0;
  }
  const clamped = Math.max(1, Math.min(rubricLength, score));
  return Math.round(((clamped - 1) / (rubricLength - 1)) * 100);
}

export function classifyDecisionConfidence(confidence: number): 'high' | 'moderate' | 'low' {
  if (!Number.isFinite(confidence) || confidence < 0.55) {
    return 'low';
  }
  if (confidence >= 0.8) {
    return 'high';
  }
  return 'moderate';
}
