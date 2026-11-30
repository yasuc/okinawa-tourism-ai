import { buildPrompt } from './logic.js';

const selections = ['industry', 'purpose', 'language', 'tone', 'format']
  .map((id) => document.getElementById(id));
const result = document.getElementById('result');
const copy = document.getElementById('copy');
const status = document.getElementById('copy-status');
const error = document.getElementById('input-error');
let revision = 0;

function clearResult() {
  revision += 1;
  result.value = '';
  copy.disabled = true;
  status.textContent = '';
  error.textContent = '';
}

function reset() {
  for (const selection of selections) {
    selection.value = '';
  }
  clearResult();
}

for (const selection of selections) {
  selection.addEventListener('input', clearResult);
  selection.addEventListener('change', clearResult);
}

document.getElementById('generate').addEventListener('click', () => {
  clearResult();
  try {
    result.value = buildPrompt(Object.fromEntries(selections.map(({ id, value }) => [id, value])));
  } catch {
    error.textContent = '5項目すべてで選択肢を選んでください。';
    return;
  }
  copy.disabled = false;
  status.textContent = 'プロンプトを生成しました。';
});

document.getElementById('reset').addEventListener('click', reset);
copy.addEventListener('click', async () => {
  if (copy.disabled || !result.value) return;
  const copyRevision = ++revision;
  status.textContent = '';
  let message;
  try {
    await navigator.clipboard.writeText(result.value);
    message = 'プロンプトをコピーしました。';
  } catch {
    message = 'コピーできませんでした。生成結果を選択して手動でコピーしてください。';
  }
  if (copyRevision === revision) status.textContent = message;
});

window.addEventListener('pageshow', reset);
reset();
document.getElementById('builder').hidden = false;
document.getElementById('startup').hidden = true;
