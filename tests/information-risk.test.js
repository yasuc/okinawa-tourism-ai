import assert from 'node:assert/strict';
import test from 'node:test';
import { assessInformationRisk } from '../docs/tools/information-risk-check/logic.js';

const safe = { I1: 'no', I2: 'no', I3: 'na', I4: 'yes', I5: 'yes', I6: 'yes', I7: 'yes' };

test('INF01–04: 各禁止条件で入力禁止', () => {
  for (const [category, changes, reason] of [
    ['reservation', {}, 'reservation'],
    ['public', { I1: 'yes' }, 'I1'],
    ['sales', { I2: 'yes' }, 'I2'],
    ['photo', { I3: 'yes' }, 'I3'],
  ]) {
    assert.deepEqual(assessInformationRisk(category, { ...safe, ...changes }), {
      level: 'prohibited', prohibited: [reason], unmet: [],
    });
  }
});

test('INF05: 不明・未確認のサービス条件を表示して入力保留', () => {
  for (const I5 of ['unknown', 'no']) {
    assert.deepEqual(assessInformationRisk('public', { ...safe, I5 }), {
      level: 'conditional', decision: 'hold', unmet: ['I5'],
    });
  }
});

test('INF06: 全条件を確認済みの公開情報は入力可能の候補', () => {
  assert.deepEqual(assessInformationRisk('public', safe), { level: 'candidate' });
});

test('INF07: 条件を満たしても口コミ・写真・内部情報は責任者判断', () => {
  for (const category of ['review', 'photo', 'sales']) {
    assert.deepEqual(assessInformationRisk(category, {
      ...safe, I3: category === 'photo' ? 'no' : 'na',
    }), { level: 'conditional', decision: 'review', unmet: [] });
  }
});

test('INF08: 未回答・全問不明・写真の再回答待ちは入力保留', () => {
  for (const answer of [null, 'unknown']) {
    const answers = Object.fromEntries(Object.keys(safe).map(id => [id, answer]));
    assert.deepEqual(assessInformationRisk('photo', answers), {
      level: 'conditional', decision: 'hold', unmet: Object.keys(safe),
    });
  }
  assert.deepEqual(assessInformationRisk('photo', { ...safe, I3: null }), {
    level: 'conditional', decision: 'hold', unmet: ['I3'],
  });
});

test('INF08 / B01: 未知・欠損・型不一致・余剰・継承・アクセサーを拒否', () => {
  for (const category of [null, ['public'], 'constructor', 'other', 'public,photo']) {
    assert.throws(() => assessInformationRisk(category, safe), TypeError);
  }
  const { I1, ...missing } = safe;
  for (const answers of [
    undefined, null, 'answer', [], missing, { ...missing, i1: I1 },
    { ...safe, extra: 'no' }, { ...safe, [Symbol('extra')]: 'no' },
    { ...safe, I1: undefined }, { ...safe, I1: false }, { ...safe, I1: ['yes', 'no'] },
    { ...safe, I1: '<b>yes</b>' }, { ...safe, I3: 'no' },
    Object.create(safe),
    { ...safe, get I1() { assert.fail('アクセサーを実行してはいけない'); } },
  ]) {
    assert.throws(() => assessInformationRisk('public', answers), TypeError);
  }
  assert.throws(() => assessInformationRisk('photo', safe), TypeError);
  assert.throws(() => assessInformationRisk('reservation', { ...safe, I7: 1 }), TypeError);
});

test('INF09 / B02: 各カテゴリの全回答組合せで禁止・保留が優先', () => {
  const choices = [null, 'yes', 'no', 'unknown'];
  for (const category of ['reservation', 'photo', 'review', 'sales', 'public']) {
    const ids = Object.keys(safe).filter(id => id !== 'I3' || category === 'photo');
    for (let index = 0; index < choices.length ** ids.length; index++) {
      const answers = { ...safe };
      ids.forEach((id, position) => {
        answers[id] = choices[Math.floor(index / choices.length ** position) % choices.length];
      });

      const prohibited = [answers.I1, answers.I2, answers.I3].includes('yes') ||
        category === 'reservation';
      const allSafe = answers.I1 === 'no' && answers.I2 === 'no' &&
        (category !== 'photo' || answers.I3 === 'no') &&
        [answers.I4, answers.I5, answers.I6, answers.I7].every(answer => answer === 'yes');
      const outcome = assessInformationRisk(category, answers);
      if (prohibited) assert.equal(outcome.level, 'prohibited');
      else if (!allSafe) assert.equal(outcome.decision, 'hold');
      else if (category === 'public') assert.equal(outcome.level, 'candidate');
      else assert.equal(outcome.decision, 'review');
    }
  }
});
