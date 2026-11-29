import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateReadiness } from '../docs/tools/ai-readiness-check/logic.js';

const ids = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10'];
const answers = (score, overrides = {}) =>
  ({ ...Object.fromEntries(ids.map((id) => [id, score])), ...overrides });

test('RDY01 満点では5分類とも4点で試行検討になる', () => {
  const result = evaluateReadiness(answers(2));
  assert.equal(result.total, 20);
  assert.deepEqual(Object.values(result.categoryScores), [4, 4, 4, 4, 4]);
  assert.equal(result.status, '公開情報だけで1業務の試行を検討');
  assert.deepEqual(result.improvements, []);
});

test('RDY02 全問0では重要ルールを優先する', () => {
  const result = evaluateReadiness(answers(0));
  assert.equal(result.total, 0);
  assert.equal(result.status, '重要ルールを整備してから試行');
  assert.deepEqual(result.improvements.map(({ id }) => id), ids);
});

for (const [id, overrides, total] of [
  ['RDY03', { R6: 1 }, 19],
  ['RDY04', { R8: 0 }, 18],
]) {
  test(id + ' 高得点でも重要ルールを優先する', () => {
    const result = evaluateReadiness(answers(2, overrides));
    assert.equal(result.total, total);
    assert.equal(result.status, '重要ルールを整備してから試行');
  });
}

for (const [id, score, total, status] of [
  ['RDY05', 0, 4, '情報整備を優先'],
  ['RDY06', 1, 12, '不足を改善してから小さく試す'],
]) {
  test(id + ' 重要ルールが整備済みなら合計で判定する', () => {
    const result = evaluateReadiness(answers(score, { R6: 2, R8: 2 }));
    assert.equal(result.total, total);
    assert.equal(result.status, status);
  });
}

test('RDY07 7/8点と14/15点の境界を区別する', () => {
  for (const [base, overrides, total, status] of [
    [0, { R1: 2, R2: 1 }, 7, '情報整備を優先'],
    [0, { R1: 2, R2: 2 }, 8, '不足を改善してから小さく試す'],
    [1, { R1: 2, R2: 2 }, 14, '不足を改善してから小さく試す'],
    [1, { R1: 2, R2: 2, R3: 2 }, 15, '公開情報だけで1業務の試行を検討'],
  ]) {
    const result = evaluateReadiness(answers(base, { ...overrides, R6: 2, R8: 2 }));
    assert.equal(result.total, total);
    assert.equal(result.status, status);
  }
});

test('RDY08 / B01 未回答は保留し、欠損や不正な回答は拒否する', () => {
  assert.deepEqual(evaluateReadiness(answers(0, { R2: null, R6: null })), {
    total: null, categoryScores: null, status: null, missing: ['R2', 'R6'], improvements: [],
  });

  const { R1, ...missing } = answers(2);
  const accessor = Object.defineProperty(answers(2), 'R1', {
    get() { assert.fail('アクセサを呼ばない'); },
  });
  for (const invalid of [
    missing, { ...missing, R11: R1 }, answers(2, { R11: 2 }), answers(2, { [Symbol()]: 2 }),
    answers(2, { R1: '2' }), answers(2, { R1: 3 }), answers(2, { R1: true }),
    answers(2, { R1: 1.5 }), answers(2, { R1: undefined }), answers(2, { R1: '<b>試験</b>' }),
    Object.create(answers(2)), accessor, null, [], ids.map((id) => [id, 2]),
  ]) {
    assert.throws(() => evaluateReadiness(invalid), TypeError);
  }
});

test('改善提案は0点、1点の順で並び、同点は設問順になる', () => {
  const { improvements } = evaluateReadiness(answers(2, { R1: 1, R2: 0, R3: 1, R10: 0 }));
  assert.deepEqual(improvements, [
    { id: 'R2', category: '料金・プラン', score: 0, advice: '更新日、責任者を決める' },
    { id: 'R10', category: 'FAQ・問い合わせ', score: 0, advice: '更新担当・頻度を決定' },
    { id: 'R1', category: '料金・プラン', score: 1, advice: '正式な料金表と適用条件を整理' },
    { id: 'R3', category: '施設・アクセス', score: 1, advice: '公開案内を一元化' },
  ]);
});
