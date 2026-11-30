import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPrompt } from '../docs/tools/prompt-builder/logic.js';

const choices = {
  industry: [['lodging', '宿泊'], ['restaurant', '飲食'], ['experience', '体験'], ['other', 'その他観光']],
  purpose: [['faq', 'FAQの構成案'], ['public-info', '公開案内文'], ['social', 'SNS投稿案'], ['manual', '一般手順の構成案']],
  language: [['ja', '日本語'], ['en', '英語'], ['zh-Hant', '繁体字中国語'], ['ko', '韓国語']],
  tone: [['polite', '丁寧'], ['plain', '平易'], ['friendly', '親しみやすい']],
  format: [['bullets', '箇条書き'], ['draft', '下書き'], ['table', '表形式']],
};
const fields = Object.keys(choices);
const valid = { industry: 'lodging', purpose: 'faq', language: 'ja', tone: 'polite', format: 'bullets' };

function expectedPrompt([industry, purpose, language, tone, format]) {
  return `対象業種：【${industry}】
目的：【${purpose}】の案を作る。
参照情報：【公開済みの情報だけを利用者が記入】
出力条件：【${language}】・【${tone}】・【${format}】
不明点は推測せず、確認が必要な事項として分ける。
個人情報・予約情報・決済情報・機密情報を入力しない。
作成物は担当者が正確性・権利・最新性を確認してから使用する。`;
}

test('PRM01 日本語のFAQ', () => {
  assert.equal(buildPrompt(valid), expectedPrompt(['宿泊', 'FAQの構成案', '日本語', '丁寧', '箇条書き']));
});

test('PRM02 英語の公開案内文', () => {
  assert.equal(buildPrompt({
    industry: 'restaurant', purpose: 'public-info', language: 'en', tone: 'plain', format: 'draft',
  }), expectedPrompt(['飲食', '公開案内文', '英語', '平易', '下書き']));
});

test('PRM03 繁体字中国語の表形式SNS投稿案', () => {
  assert.equal(buildPrompt({
    industry: 'experience', purpose: 'social', language: 'zh-Hant', tone: 'friendly', format: 'table',
  }), expectedPrompt(['体験', 'SNS投稿案', '繁体字中国語', '親しみやすい', '表形式']));
});

test('PRM04 / B04 全576組合せが承認済み骨格と固定ラベルだけを返す', () => {
  const combinations = Object.values(choices).reduce(
    (prefixes, fieldChoices) => prefixes.flatMap((prefix) => fieldChoices.map((choice) => [...prefix, choice])),
    [[]],
  );
  const results = new Set();
  for (const combination of combinations) {
    const options = Object.fromEntries(combination.map(([id], index) => [fields[index], id]));
    const prompt = buildPrompt(options);
    assert.equal(prompt, expectedPrompt(combination.map(([, label]) => label)));
    assert.equal(buildPrompt(options), prompt);
    results.add(prompt);
  }
  assert.equal(combinations.length, 576);
  assert.equal(results.size, 576);
});

test('PRM05 / B01 / S04 欠損、未知、型不一致、継承、余剰、アクセサーを拒否する', () => {
  for (const value of [null, undefined, '', 1, [], () => {}]) {
    assert.throws(() => buildPrompt(value), TypeError);
  }
  const invalidValues = ['', 'unknown', 'toString', '<b>test</b>', 'x'.repeat(1000), 1, null, undefined, ['ja']];
  for (const field of fields) {
    const missing = { ...valid };
    delete missing[field];
    assert.throws(() => buildPrompt(missing), TypeError);
    assert.throws(() => buildPrompt(Object.assign(Object.create({ [field]: valid[field] }), missing)), TypeError);
    for (const value of invalidValues) {
      assert.throws(() => buildPrompt({ ...valid, [field]: value }), TypeError);
    }
  }
  assert.throws(() => buildPrompt({ ...valid, extra: true }), TypeError);
  assert.throws(() => buildPrompt({ ...valid, [Symbol('extra')]: true }), TypeError);
  const hiddenExtra = Object.defineProperty({ ...valid }, 'extra', { value: true });
  assert.throws(() => buildPrompt(hiddenExtra), TypeError);
  const accessor = { ...valid, get industry() { assert.fail('入力のgetterが実行された'); } };
  assert.throws(() => buildPrompt(accessor), TypeError);
});
