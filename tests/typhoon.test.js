import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { evaluateTyphoon, NOTICE, PHASES, STATUSES } from '../docs/tools/typhoon-response-check/logic.js';

test('TYP01 固定フェーズと項目順、重要項目、初期状態', () => {
  const phases = {
    before: ['T1', 'T2', 'T3', 'T4', 'T5'],
    during: ['T6', 'T7', 'T8', 'T9', 'T10'],
    after: ['T11', 'T12', 'T13', 'T14'],
  };
  for (const [phase, ids] of Object.entries(phases)) {
    const result = evaluateTyphoon(phase, {});
    assert.deepEqual(result.items.map(({ id }) => id), ids);
    assert.deepEqual(result.items.map(({ status }) => status), ids.map(() => 'unchecked'));
    assert.equal(result.completedCount, 0);
    assert.deepEqual(result.criticalIncomplete.map(({ id }) => id),
      ids.filter((id) => !['T4', 'T5', 'T14'].includes(id)));
  }
});

test('TYP02 回答を混在させても重要な要対応と未確認を区別する', () => {
  const result = evaluateTyphoon('before', { T1: 'action', T3: 'confirmed', T4: 'confirmed' });
  assert.equal(result.completedCount, 2);
  assert.deepEqual(result.criticalIncomplete.map(({ id, status }) => [id, status]), [
    ['T1', 'action'], ['T2', 'unchecked'],
  ]);
});

test('TYP03 ほかがすべて確認済みでも、すべての重要項目の未完了が警告対象になる', () => {
  for (const phase of ['before', 'during', 'after']) {
    const { items } = evaluateTyphoon(phase, {});
    for (const target of items.filter(({ critical }) => critical)) {
      for (const pending of ['unchecked', 'action']) {
        const checks = Object.fromEntries(items.map(({ id }) => [
          id, id === target.id ? pending : 'confirmed',
        ]));
        const result = evaluateTyphoon(phase, checks);
        assert.equal(result.completedCount, items.length - 1);
        assert.deepEqual(result.criticalIncomplete.map(({ id }) => id), [target.id]);
      }
    }
  }
});

test('TYP04 全確認済みは点検の集計結果のみを返す', () => {
  const result = evaluateTyphoon('after', {
    T11: 'confirmed', T12: 'confirmed', T13: 'confirmed', T14: 'confirmed',
  });
  assert.equal(result.completedCount, 4);
  assert.deepEqual(result.criticalIncomplete, []);
  assert.deepEqual(Object.keys(result).sort(), ['completedCount', 'criticalIncomplete', 'items', 'phase']);
});

test('TYP05 未知・余剰・別フェーズの項目、不正型、不正状態を拒否する', () => {
  for (const phase of ['', 'constructor', 'Before', [], null, undefined]) {
    assert.throws(() => evaluateTyphoon(phase, {}), TypeError);
  }
  for (const checks of [
    undefined, null, 1, [], new Map(), Object.create({ T1: 'confirmed' }),
    { T6: 'confirmed' }, { T1: 'confirmed', extra: 'confirmed' },
    { T1: '' }, { T1: 'constructor' }, { T1: '<b>確認済み</b>' },
    { T1: ['confirmed'] }, { T1: undefined }, { T1: 1 }, { [Symbol()]: 'confirmed' },
    { get T1() { assert.fail('不信頼な getter が呼び出された'); } },
  ]) {
    assert.throws(() => evaluateTyphoon('before', checks), TypeError);
  }
});

test('TYP06 段階ごとの未回答とリセット評価は過去の回答から独立する', () => {
  const answers = { T1: 'confirmed' };
  const previous = evaluateTyphoon('before', answers);
  assert.equal(evaluateTyphoon('during', {}).completedCount, 0);
  assert.equal(evaluateTyphoon('before', {}).completedCount, 0);
  assert.equal(previous.completedCount, 1);
  assert.deepEqual(answers, { T1: 'confirmed' });
});

test('TYP06 UIは段階切替・リセット・不正値で古い結果を破棄する', async () => {
  const { get, change, setAnswers } = startApp(async () => {});
  assert.match(get('critical-warning').textContent, /重要項目が未完了/);
  setAnswers('confirmed');
  assert.match(get('result-summary').textContent, /点検記録が完了しました/);
  assert.equal(get('critical-warning').textContent, '');
  await change(get('phase'), 'during');
  assert.equal(get('result-summary').textContent, '確認済み 0 / 5 件');
  setAnswers('confirmed');
  await get('reset').events.click();
  assert.equal(get('result-summary').textContent, '確認済み 0 / 5 件');
  setAnswers('invalid');
  assert.equal(get('result').hidden, true);
  assert.equal(get('result-summary').textContent, '');
  assert.equal(get('result-items').children.length, 0);
  assert.equal(get('copy').disabled, true);
});

test('TYP07 明示コピーの内容、書き込み成功・拒否、操作中の古い通知を確認する', async () => {
  const copies = [];
  const { get, change } = startApp(async (text) => { copies.push(text); });
  const copy = get('copy').events.click;
  assert.equal(copies.length, 0);
  await copy();
  const lines = copies[0].split('\n');
  assert.equal(lines[0], '台風接近前');
  assert.deepEqual(lines.slice(1, -1), get('result-items').children.map(({ textContent }) => textContent));
  assert.equal(lines.at(-1), NOTICE);
  assert.equal(get('status').textContent, '点検記録をコピーしました。');

  const denied = startApp(async () => { throw new Error('denied'); });
  await denied.get('copy').events.click();
  assert.equal(denied.get('status').textContent, 'コピーできませんでした。');

  const pending = copy();
  await change(get('phase'), 'after');
  await pending;
  assert.match(get('status').textContent, /段階を切り替え/);
});

test('S01・S08・B03・B07 HTMLのポリシー、固定リンク、JS失敗時の初期状態', () => {
  const html = readPageFile('index.html');
  const policy = readFileSync(new URL('../development/threat-model.md', import.meta.url), 'utf8')
    .match(/<meta http-equiv="Content-Security-Policy"[^>]+>/)[0];
  assert.ok(html.includes(`<meta charset="utf-8">\n  ${policy}\n  <meta name="referrer" content="no-referrer">`));
  assert.ok(html.indexOf(policy) < html.indexOf('<link'));
  assert.ok(html.includes('<section id="checklist" class="roi-panel" aria-labelledby="checklist-title" hidden>'));
  assert.ok(html.includes('<p id="startup-message">'));
  assert.doesNotMatch(html, /<(?:form|input|textarea|style)\b|\son\w+=|\sstyle=/i);
  assert.deepEqual([...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((match) => match[1]), [
    '../../assets/css/style.css', './app.js', '../../index.html',
  ]);
  for (const match of html.matchAll(/<button\b[^>]*>/g)) assert.match(match[0], /type="button"/);
});

function readPageFile(name) {
  return readFileSync(new URL(`../docs/tools/typhoon-response-check/${name}`, import.meta.url), 'utf8');
}

function startApp(writeText) {
  class Element {
    children = [];
    events = {};
    textContent = '';
    value = '';

    addEventListener(name, callback) {
      this.events[name] = callback;
    }

    append(...children) {
      if (!this.children.length && children[0]?.tag === 'option') this.value = children[0].value;
      this.children.push(...children);
    }

    replaceChildren(...children) {
      this.children = children;
    }
  }

  const nodes = new Map();
  function get(id) {
    if (!nodes.has(id)) nodes.set(id, new Element());
    return nodes.get(id);
  }
  function change(element, value) {
    element.value = value;
    return element.events.change();
  }

  const source = readPageFile('app.js').replace(/^import [^\n]+\n/, '');
  runInNewContext(source, {
    evaluateTyphoon: (phase, checks) => evaluateTyphoon(phase, structuredClone(checks)),
    NOTICE, PHASES, STATUSES,
    document: {
      querySelector: (selector) => get(selector.slice(1)),
      createElement: (tag) => Object.assign(new Element(), { tag }),
    },
    navigator: { clipboard: { writeText } },
  });
  return {
    get,
    change,
    setAnswers(value) {
      for (const field of get('questions').children) change(field.children[1], value);
    },
  };
}
