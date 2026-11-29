import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateROI, parseROIInput } from '../docs/tools/roi-calculator/roi.js';

const limits = {
  beforeMinutes: 10_080,
  afterMinutes: 10_080,
  monthlyCount: 100_000,
  hourlyRate: 100_000,
  monthlyAiCost: 100_000_000,
  monthlyOutsourcingSavings: 100_000_000,
};
const inputFields = Object.keys(limits);
const outputFields = [
  'beforeMonthlyHours', 'afterMonthlyHours', 'savedMonthlyHours', 'timeReductionPercent',
  'laborSavings', 'monthlyBenefit', 'netBenefit', 'monthlyRoiPercent',
];
const standard = [30, 12, 40, 1500, 3000, 0];
const makeInput = values => Object.fromEntries(inputFields.map((field, index) => [field, values[index]]));

const cases = [
  ['T01 標準', standard, [20, 8, 12, 60, 18000, 18000, 15000, 500]],
  ['T02 外注費あり', [30, 12, 40, 1500, 3000, 2000], [20, 8, 12, 60, 18000, 20000, 17000, 566.6666666666666]],
  ['T03 無料', [30, 12, 40, 1500, 0, 0], [20, 8, 12, 60, 18000, 18000, 18000, null]],
  ['T04 時短なし', [30, 30, 40, 1500, 3000, 0], [20, 20, 0, 0, 0, 0, -3000, -100]],
  ['T05 時間増加', [30, 45, 40, 1500, 3000, 0], [20, 30, -10, -50, -15000, -15000, -18000, -600]],
  ['T06 導入前0分', [0, 12, 40, 1500, 3000, 0], [0, 8, -8, null, -12000, -12000, -15000, -500]],
  ['T07 件数0件', [30, 12, 0, 1500, 3000, 0], [0, 0, 0, null, 0, 0, -3000, -100]],
  ['T08 小数入力', [1.5, 0.5, 60, 1000, 500, 0], [1.5, 0.5, 1, 66.66666666666667, 1000, 1000, 500, 100]],
];

for (const [name, inputs, expected] of cases) {
  test(name, () => {
    const parsed = inputs.map((value, index) => parseROIInput(inputFields[index], String(value)));
    const result = calculateROI(makeInput(parsed));
    assert.deepEqual(Object.keys(result).sort(), [...outputFields].sort());
    for (const [index, field] of outputFields.entries()) {
      if (expected[index] === null) {
        assert.equal(result[field], null);
      } else {
        assert.ok(Number.isFinite(result[field]), field);
        assert.ok(Math.abs(result[field] - expected[index]) < 1e-10, field);
      }
    }
  });
}

test('S02 生入力の不正な構文と型を拒否する', () => {
  const invalid = ['', ' ', ' 1', '1 ', '1\n', '1\r', '1\t', '1\u2028', '1\u00a0',
    '1 2', '-1', '-0', '+1', '1e2', '1E2', '0x10', '0b10', '0o10', '1,000',
    'NaN', 'Infinity', 'abc', '.5', '1.', '1..2', '１', '1．2', 1, NaN, Infinity,
    null, undefined, true, [], {}, 1n, Symbol()];
  for (const raw of invalid) {
    assert.throws(() => parseROIInput('beforeMinutes', raw), RangeError);
  }
  assert.throws(() => parseROIInput('beforeMinutes', '１２'), /半角/);
  assert.throws(() => parseROIInput('constructor', '1'), RangeError);
  assert.throws(() => parseROIInput(null, '1'), RangeError);
});

test('S03 各項目の上限と直上を両方の境界で確認する', () => {
  for (const [field, max] of Object.entries(limits)) {
    const above = max + (field === 'monthlyCount' ? 1 : 0.01);
    const input = makeInput(standard);
    assert.equal(parseROIInput(field, String(max)), max, field);
    assert.doesNotThrow(() => calculateROI({ ...input, [field]: max }), field);
    assert.throws(() => parseROIInput(field, String(above)), RangeError, field);
    assert.throws(() => calculateROI({ ...input, [field]: above }), RangeError, field);
  }
});

test('S03 32文字と小数2桁を許容し、33文字以上と精度超過を拒否する', () => {
  assert.equal(parseROIInput('beforeMinutes', `${'0'.repeat(28)}0.29`), 0.29);
  assert.equal(parseROIInput('monthlyCount', `${'0'.repeat(31)}1`), 1);
  assert.throws(() => parseROIInput('beforeMinutes', `${'0'.repeat(29)}0.29`), RangeError);
  assert.throws(() => parseROIInput('monthlyCount', '0'.repeat(33)), RangeError);
  assert.throws(() => parseROIInput('beforeMinutes', '1'.repeat(10_000)), RangeError);
  assert.throws(() => parseROIInput('beforeMinutes', '0.290'), RangeError);
  assert.throws(() => parseROIInput('monthlyCount', '1.5'), RangeError);
  assert.throws(() => parseROIInput('monthlyCount', '1.0'), RangeError);
  const input = makeInput(standard);
  assert.doesNotThrow(() => calculateROI({ ...input, beforeMinutes: 0.29, monthlyAiCost: 99_999_999.99 }));
  assert.throws(() => calculateROI({ ...input, beforeMinutes: 0.291 }), RangeError);
  assert.throws(() => calculateROI({ ...input, monthlyAiCost: 99_999_999.991 }), RangeError);
  assert.throws(() => calculateROI({ ...input, monthlyCount: 1.5 }), RangeError);
});

test('S04 注入形式を拒否し、エラーに生入力を含めない', () => {
  for (const raw of ['<img src=x onerror=alert(1)>', '\"><svg onload=alert(1)>', 'javascript:alert(1)']) {
    assert.throws(() => parseROIInput('beforeMinutes', raw), {
      name: 'RangeError', message: '半角の10進数を入力してください',
    });
    assert.throws(() => calculateROI({ ...makeInput(standard), beforeMinutes: raw }), {
      name: 'RangeError', message: '入力範囲を確認してください',
    });
  }
});

test('S02 公開計算関数は数値変換を行わず、欠損・継承・アクセサを拒否する', () => {
  const input = makeInput(standard);
  for (const value of ['30', '', ' ', null, undefined, true, {}, [], 30n, Symbol(), NaN, Infinity, -Infinity, -1]) {
    for (const field of inputFields) {
      assert.throws(() => calculateROI({ ...input, [field]: value }), RangeError, field);
    }
  }
  for (const invalid of [null, undefined, 0, '', [], {}, Object.create(input)]) {
    assert.throws(() => calculateROI(invalid), RangeError);
  }
  Object.defineProperty(input, 'beforeMinutes', { get: () => assert.fail('getter was called') });
  assert.throws(() => calculateROI(input), RangeError);
});

test('S11 オーバーフローを生じる範囲外の入力を計算前に拒否する', () => {
  assert.equal(Number.MAX_VALUE * 100_000, Infinity);
  assert.throws(() => calculateROI({ ...limits, beforeMinutes: Number.MAX_VALUE }), RangeError);
});

test('S11 許容範囲の極値と最小の正の分母で結果は有限になる', () => {
  const extremes = [
    limits,
    { ...limits, afterMinutes: 0, monthlyAiCost: 0.01 },
    { ...limits, beforeMinutes: 0.01, monthlyAiCost: 0.01, monthlyOutsourcingSavings: 0 },
    Object.fromEntries(inputFields.map(field => [field, 0])),
  ];
  for (const input of extremes) {
    const result = calculateROI(input);
    assert.equal(Object.values(result).length, 8);
    assert.ok(Object.values(result).every(value => value === null || Number.isFinite(value)));
  }
  const zero = calculateROI(extremes.at(-1));
  assert.equal(zero.timeReductionPercent, null);
  assert.equal(zero.monthlyRoiPercent, null);
});
