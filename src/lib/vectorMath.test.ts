import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyDecisionConfidence,
  computeCosineSimilarity,
  l2Normalize,
  normalizeRubricScore,
  rankBySimilarity,
} from './vectorMath.ts';

test('computeCosineSimilarity returns 1 for identical vectors and 0 for orthogonal vectors', () => {
  assert.ok(Math.abs(computeCosineSimilarity([1, 2, 3], [2, 4, 6]) - 1) < 1e-9);
  assert.equal(computeCosineSimilarity([1, 0, 0], [0, 1, 0]), 0);
  assert.ok(Math.abs(computeCosineSimilarity([1, 0], [-1, 0]) - -1) < 1e-9);
});

test('computeCosineSimilarity handles zero vectors and mismatched dimensions safely', () => {
  assert.equal(computeCosineSimilarity([0, 0, 0], [1, 2, 3]), 0);
  assert.equal(computeCosineSimilarity([1, 2], [1, 2, 3]), 0);
  assert.equal(computeCosineSimilarity([], []), 0);
});

test('l2Normalize yields unit length vector and preserves zero vector', () => {
  const unit = l2Normalize([3, 4]);
  assert.ok(Math.abs(unit[0] - 0.6) < 1e-9);
  assert.ok(Math.abs(unit[1] - 0.8) < 1e-9);
  assert.deepEqual(l2Normalize([0, 0, 0]), [0, 0, 0]);
});

test('rankBySimilarity orders candidates descending and respects topK and minScore', () => {
  const query = [1, 0, 0];
  const candidates = [
    { item: { id: 'a' }, vector: [0.1, 0.99, 0] },
    { item: { id: 'b' }, vector: [0.95, 0.31, 0] },
    { item: { id: 'c' }, vector: [0.6, 0.8, 0] },
  ];

  const topTwo = rankBySimilarity(query, candidates, { topK: 2, minScore: 0.2 });
  assert.equal(topTwo.length, 2);
  assert.equal(topTwo[0].item.id, 'b');
  assert.equal(topTwo[1].item.id, 'c');
  assert.ok(topTwo[0].score > topTwo[1].score);
  assert.ok(topTwo[0].matchPercent >= 90);
});

test('normalizeRubricScore maps 1..N rubric scores into 0..100 percent', () => {
  assert.equal(normalizeRubricScore(1, 5), 0);
  assert.equal(normalizeRubricScore(3, 5), 50);
  assert.equal(normalizeRubricScore(5, 5), 100);
  assert.equal(normalizeRubricScore(99, 4), 100);
  assert.equal(normalizeRubricScore(1, 1), 0);
});

test('classifyDecisionConfidence classifies low, moderate, and high tiers accurately', () => {
  assert.equal(classifyDecisionConfidence(0.92), 'high');
  assert.equal(classifyDecisionConfidence(0.8), 'high');
  assert.equal(classifyDecisionConfidence(0.68), 'moderate');
  assert.equal(classifyDecisionConfidence(0.41), 'low');
  assert.equal(classifyDecisionConfidence(Number.NaN), 'low');
});
