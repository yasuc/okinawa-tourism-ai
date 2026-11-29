import { evaluateReadiness, questionIds } from './logic.js';

const answersField = document.getElementById('answers');
const controls = [...answersField.querySelectorAll('select')];
const scores = new Map([['', null], ['0', 0], ['1', 1], ['2', 2]]);
const feedback = document.getElementById('feedback');
const results = document.getElementById('results');
const judgment = document.getElementById('judgment');
const categories = document.getElementById('category-scores');
const improvements = document.getElementById('improvements');
const noImprovements = document.getElementById('no-improvements');

function clearResults() {
  results.hidden = true;
  judgment.textContent = '';
  categories.replaceChildren();
  improvements.replaceChildren();
  noImprovements.hidden = true;
  feedback.textContent = '';
  for (const control of controls) {
    control.removeAttribute('aria-invalid');
    control.removeAttribute('aria-describedby');
  }
}

function readAnswers() {
  const answers = Object.create(null);
  for (const { name, value } of controls) {
    if (!questionIds.includes(name) || Object.hasOwn(answers, name) || !scores.has(value)) {
      throw new TypeError('回答の形式が正しくありません。');
    }
    answers[name] = scores.get(value);
  }
  return answers;
}

function appendItem(list, text) {
  const item = document.createElement('li');
  item.textContent = text;
  list.append(item);
}

document.getElementById('calculate').addEventListener('click', () => {
  clearResults();
  let result;
  try {
    result = evaluateReadiness(readAnswers());
  } catch {
    feedback.textContent = '回答を確認できません。ページを再読み込みして選び直してください。';
    return;
  }

  if (result.missing.length > 0) {
    feedback.textContent = '総合判定は保留です。未回答の設問は ' + result.missing.join('、') + ' です。';
    const unanswered = controls.filter(({ name }) => result.missing.includes(name));
    for (const control of unanswered) {
      control.setAttribute('aria-invalid', 'true');
      control.setAttribute('aria-describedby', 'feedback');
    }
    unanswered[0].focus();
    return;
  }

  judgment.textContent = '総合得点 ' + result.total + ' / 20点。' + result.status + '。';
  for (const [category, score] of Object.entries(result.categoryScores)) {
    appendItem(categories, category + ' ' + score + ' / 4点');
  }
  for (const { id, category, score, advice } of result.improvements) {
    appendItem(improvements, id + ' ' + category + '（' + score + '点） ' + advice);
  }
  noImprovements.hidden = result.improvements.length !== 0;
  results.hidden = false;
  document.getElementById('results-heading').focus();
  feedback.textContent = judgment.textContent;
});

answersField.addEventListener('change', clearResults);
document.getElementById('reset').addEventListener('click', () => {
  for (const control of controls) {
    control.value = '';
  }
  clearResults();
  feedback.textContent = '全10問を未回答に戻しました。';
  controls[0].focus();
});

for (const control of controls) {
  control.value = '';
}
answersField.disabled = false;
document.getElementById('availability').hidden = true;
