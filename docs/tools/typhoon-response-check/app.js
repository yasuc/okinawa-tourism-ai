import { evaluateTyphoon, NOTICE, PHASES, STATUSES } from './logic.js';

const phaseControl = document.querySelector('#phase');
const questions = document.querySelector('#questions');
const warning = document.querySelector('#critical-warning');
const errors = document.querySelector('#input-errors');
const resultPanel = document.querySelector('#result');
const summary = document.querySelector('#result-summary');
const resultItems = document.querySelector('#result-items');
const copyButton = document.querySelector('#copy');
const status = document.querySelector('#status');
const controls = new Map();
let currentResult;

function addOptions(select, choices) {
  for (const [value, label] of Object.entries(choices)) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    select.append(option);
  }
}

function render(result) {
  currentResult = result;
  errors.textContent = '';
  const incomplete = result.criticalIncomplete.map(({ name }) => name);
  warning.textContent = incomplete.length ? `警告：重要項目が未完了です。${incomplete.join('、')}` : '';
  const { items, completedCount } = result;
  const count = `確認済み ${completedCount} / ${items.length} 件`;
  summary.textContent = completedCount === items.length ? `${count}。点検記録が完了しました。` : count;
  resultItems.replaceChildren(...items.map(({ name, status }) => {
    const item = document.createElement('li');
    item.textContent = `${name}：${STATUSES[status]}`;
    return item;
  }));
  resultPanel.hidden = false;
  copyButton.disabled = false;
}

function clearResult() {
  currentResult = undefined;
  warning.textContent = '';
  summary.textContent = '';
  resultItems.replaceChildren();
  resultPanel.hidden = true;
  copyButton.disabled = true;
}

function update(rebuild = false) {
  status.textContent = '';
  try {
    const checks = rebuild ? {} : Object.fromEntries(
      Array.from(controls, ([id, select]) => [id, select.value]),
    );
    const result = evaluateTyphoon(phaseControl.value, checks);
    if (rebuild) {
      controls.clear();
      questions.replaceChildren();
      for (const { id, name, critical } of result.items) {
        const field = document.createElement('div');
        const label = document.createElement('label');
        const select = document.createElement('select');
        select.id = `check-${id}`;
        label.htmlFor = select.id;
        label.textContent = critical ? `重要：${name}` : name;
        addOptions(select, STATUSES);
        select.addEventListener('change', () => update());
        controls.set(id, select);
        field.append(label, select);
        questions.append(field);
      }
    }
    render(result);
    return true;
  } catch {
    clearResult();
    errors.textContent = '点検結果を表示できません。段階と項目の状態を選び直してください。';
    return false;
  }
}

phaseControl.addEventListener('change', () => {
  if (update(true)) status.textContent = '段階を切り替え、回答を未確認に戻しました。';
});
document.querySelector('#reset').addEventListener('click', () => {
  if (update(true)) status.textContent = '回答を未確認に戻しました。';
});
copyButton.addEventListener('click', async () => {
  const result = currentResult;
  if (!result) return;
  const text = [
    PHASES[result.phase],
    ...result.items.map(({ name, status }) => `${name}：${STATUSES[status]}`),
    NOTICE,
  ].join('\n');
  status.textContent = '';
  try {
    await navigator.clipboard.writeText(text);
    if (result === currentResult) status.textContent = '点検記録をコピーしました。';
  } catch {
    if (result === currentResult) status.textContent = 'コピーできませんでした。';
  }
});

addOptions(phaseControl, PHASES);
if (update(true)) {
  document.querySelector('#checklist').hidden = false;
  document.querySelector('#startup-message').hidden = true;
}
