import { calculateROI, parseROIInput } from './roi.js';

const byId = id => document.getElementById(id);
const inputs = [...byId('inputs').querySelectorAll('input')];
const results = byId('results');
const errors = byId('input-errors');
const copy = byId('copy');
const reset = byId('reset');
const copyStatus = byId('copy-status');
const manualCopy = byId('manual-copy');
const copyText = byId('copy-text');
const number = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2 });
const metrics = [
  ['beforeMonthlyHours', '時間'],
  ['afterMonthlyHours', '時間'],
  ['savedMonthlyHours', '時間', '作業時間が増加'],
  ['timeReductionPercent', '%', '作業時間が増加', '導入前の月間作業時間が0時間'],
  ['laborSavings', '円', '人件費換算で負担が増加'],
  ['monthlyBenefit', '円', '合計の効果額がマイナス'],
  ['netBenefit', '円', '費用が効果額を上回る'],
  ['monthlyRoiPercent', '%', '費用が効果額を上回る', '月間AI運用費用が0円'],
].map(([id, unit, negative, unavailable]) => ({
  id, unit, negative, unavailable, output: byId(id), label: byId(id + '-label'),
}));

let revision = 0;
let summary = '';

function render() {
  revision += 1;
  summary = '';
  copyStatus.textContent = '';
  manualCopy.hidden = true;
  copyText.value = '';
  copy.disabled = true;
  results.hidden = true;

  const values = {};
  const messages = [];
  for (const input of inputs) {
    const description = input.getAttribute('aria-describedby').replace(' input-errors', '');
    try {
      values[input.id] = parseROIInput(input.id, input.value);
      input.removeAttribute('aria-invalid');
      input.setAttribute('aria-describedby', description);
    } catch (error) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', description + ' input-errors');
      messages.push(input.labels[0].textContent + '：' + error.message + '。');
    }
  }
  errors.textContent = messages.join('\n');
  if (messages.length) {
    for (const { output } of metrics) output.textContent = '';
    byId('beforeMonthlyHours-bar').value = 0;
    byId('afterMonthlyHours-bar').value = 0;
    return;
  }

  const result = calculateROI(values);
  const lines = [];
  for (const { id, unit, negative, unavailable, output, label } of metrics) {
    const value = result[id];
    const formatted = value === null
      ? '算出不可（' + unavailable + 'のため）'
      : number.format(value) + unit + (value < 0 ? '（' + negative + '）' : '');
    output.textContent = formatted;
    lines.push(label.textContent + '：' + formatted);
  }

  const maxHours = Math.max(result.beforeMonthlyHours, result.afterMonthlyHours);
  for (const id of ['beforeMonthlyHours', 'afterMonthlyHours']) {
    const bar = byId(id + '-bar');
    bar.value = maxHours === 0 ? 0 : result[id] / maxHours * 100;
    bar.setAttribute('aria-valuetext', byId(id).textContent);
  }
  summary = lines.join('\n');
  results.hidden = false;
  copy.disabled = false;
}

copy.addEventListener('click', async () => {
  if (!summary) return;
  const request = ++revision;
  const text = summary;
  copyStatus.textContent = '';
  manualCopy.hidden = true;
  copyText.value = '';
  try {
    await navigator.clipboard.writeText(text);
    if (request === revision) copyStatus.textContent = '計算結果をコピーしました。';
  } catch {
    if (request !== revision) return;
    copyText.value = text;
    manualCopy.hidden = false;
    copyStatus.textContent = '自動でコピーできませんでした。下の結果を選択してコピーしてください。';
  }
});

reset.addEventListener('click', () => {
  for (const input of inputs) input.value = input.defaultValue;
  render();
});

for (const input of inputs) input.addEventListener('input', render);
window.addEventListener('pageshow', event => {
  if (event.persisted) reset.click();
});
render();
byId('inputs').disabled = false;
reset.disabled = false;
byId('startup').hidden = true;
