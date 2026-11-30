import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluateTranslation, getTranslationRequirements } from '../docs/tools/translation-quality-check/logic.js';

const common = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'];
const additional = {
  safety: ['SAF1', 'SAF2'],
  legal: ['LEG1', 'LEG2'],
  health: ['HLT1', 'HLT2'],
  emergency: ['EMG1', 'EMG2'],
  normal: ['NOR1'],
};
const responsibilities = {
  safety: '安全管理責任者',
  legal: '規定管理責任者',
  health: '調理／食品管理責任者',
  emergency: '安全管理責任者',
  normal: '施設の担当者',
};
const languageReviewer = '該当用途に必要な言語能力を持つ確認者';

function answers(categories, confirmed = [], revisions = []) {
  const { required } = getTranslationRequirements(categories);
  return Object.fromEntries(required.map((id) => [
    id, revisions.includes(id) ? 'revise' : confirmed.includes(id) ? 'confirmed' : 'unchecked',
  ]));
}

test('TRN01 通常案内は共通7項目とNOR1の確認で完了', () => {
  const result = evaluateTranslation(['normal'], answers(['normal'], [...common, 'NOR1']));
  assert.equal(result.state, 'complete');
  assert.equal(result.highRisk, false);
  assert.deepEqual(result.reviewers, [responsibilities.normal, languageReviewer]);
});

test('TRN02 安全用途で共通項目だけ確認すると保留', () => {
  const result = evaluateTranslation(['safety'], answers(['safety'], common));
  assert.equal(result.state, 'hold');
  assert.deepEqual(result.missing, ['C8', 'C9', 'SAF1', 'SAF2']);
});

test('TRN03 禁止表現の要修正は未確認より優先', () => {
  const result = evaluateTranslation(['safety'], answers(['safety'], common, ['SAF1']));
  assert.equal(result.state, 'revise');
  assert.deepEqual(result.revisions, ['SAF1']);
  assert.ok(result.missing.includes('SAF2'));
});

test('TRN04 法令に加え健康・食事・アレルギーも確認が必要', () => {
  const categories = ['legal', 'health'];
  const result = evaluateTranslation(categories, answers(categories, [...common, 'C8', 'C9', 'LEG1', 'LEG2']));
  assert.equal(result.state, 'hold');
  assert.deepEqual(result.missing, ['HLT1', 'HLT2']);
});

test('TRN05 緊急時に一次情報が未確認なら保留', () => {
  const categories = ['emergency'];
  const result = evaluateTranslation(categories, answers(categories, [...common, 'C8', 'C9', 'EMG2']));
  assert.equal(result.state, 'hold');
  assert.deepEqual(result.missing, ['EMG1']);
});

test('TRN06 通常案内を含めても安全用途の条件をすべて適用', () => {
  const result = evaluateTranslation(['normal', 'safety'], answers(['safety', 'normal'], [...common, 'NOR1']));
  assert.equal(result.highRisk, true);
  assert.deepEqual(result.missing, ['C8', 'C9', 'SAF1', 'SAF2']);
  assert.deepEqual(result.reviewers, [responsibilities.safety, responsibilities.normal, languageReviewer]);
});

test('TRN07 高リスクでもチェック完了は人間の公開判断と明示', () => {
  const categories = ['safety'];
  const result = evaluateTranslation(categories, answers(categories, [...common, 'C8', 'C9', 'SAF1', 'SAF2']));
  assert.equal(result.state, 'complete');
  assert.equal(result.highRisk, true);
  assert.match(readFileSync(new URL('../docs/tools/translation-quality-check/app.js', import.meta.url), 'utf8'),
    /チェック完了・最終公開判断は人間/);
});

test('TRN08 用途未選択は保留、不正な用途と回答は拒否', () => {
  assert.deepEqual(evaluateTranslation([], {}), {
    categories: [], highRisk: true, required: [], reviewers: [], missing: [], revisions: [], state: 'hold',
  });
  const extraCategoryKey = Object.assign(['normal'], { extra: true });
  for (const categories of [null, 'normal', [1], ['unknown'], ['constructor'], ['normal', 'normal'], Array(1), extraCategoryKey]) {
    assert.throws(() => evaluateTranslation(categories, {}), TypeError);
  }
  const categories = ['normal'];
  const valid = answers(categories);
  const { C1, ...missing } = valid;
  const getter = { ...valid, get C1() { assert.fail('アクセサーを呼び出してはいけない'); } };
  for (const checks of [null, [], missing, { ...missing, unexpected: C1 }, { ...valid, C1: true },
    { ...valid, C1: 'constructor' }, { ...valid, C1: '<img src=x onerror=alert(1)>' },
    { ...valid, C8: 'confirmed' }, { ...valid, [Symbol('extra')]: true }, Object.create(valid), getter]) {
    assert.throws(() => evaluateTranslation(categories, checks), TypeError);
  }
  assert.equal(evaluateTranslation(categories, Object.assign(Object.create(null), valid)).state, 'hold');
});

test('全32組合せで必須項目・確認者の和集合と要修正優先を検証', () => {
  const all = Object.keys(additional);
  for (let mask = 0; mask < 2 ** all.length; mask += 1) {
    const categories = all.filter((id, index) => mask & (1 << index));
    const highRisk = mask !== 16;
    const expected = categories.length ? [...common, ...(highRisk ? ['C8', 'C9'] : []),
      ...categories.flatMap((id) => additional[id])] : [];
    const reviewers = categories.length ? [...new Set(categories.map((id) => responsibilities[id])), languageReviewer] : [];
    const unchecked = evaluateTranslation([...categories].reverse(), answers(categories));
    assert.deepEqual(unchecked, {
      categories, highRisk, required: expected, reviewers, missing: expected, revisions: [], state: 'hold',
    }, `mask=${mask}`);
    if (!categories.length) continue;
    assert.equal(evaluateTranslation(categories, answers(categories, expected)).state, 'complete');
    for (const id of expected) {
      const others = expected.filter((question) => question !== id);
      assert.equal(evaluateTranslation(categories, answers(categories, others)).state, 'hold');
      assert.equal(evaluateTranslation(categories, answers(categories, others, [id])).state, 'revise');
    }
  }
});
