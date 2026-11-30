import { ANSWERS, CATEGORIES, QUESTIONS, evaluateTranslation, getTranslationRequirements } from './logic.js';

const checklist = document.getElementById('checklist');
const purposes = document.getElementById('purposes');
const questions = document.getElementById('questions');
const questionPanel = document.getElementById('question-panel');
const reviewerPanel = document.getElementById('reviewer-panel');
const reviewers = document.getElementById('reviewers');
const riskLevel = document.getElementById('risk-level');
const result = document.getElementById('result');
const resultTitle = document.getElementById('result-title');
const resultMessage = document.getElementById('result-message');
const resultItems = document.getElementById('result-items');
const errors = document.getElementById('input-errors');
const status = document.getElementById('status');

const categoryInputs = [];
const questionInputs = new Map();
const outcomes = {
  complete: ['チェック完了・最終公開判断は人間', '必要な確認者と確認内容を見直し、人間が公開の可否を判断してください。'],
  hold: ['確認保留', '未確認の項目を確認し、必要な確認者の判断がそろうまで公開を保留してください。'],
  revise: ['修正・再確認', '要修正の項目を見直し、修正後に原文との照合と必要な確認者による確認を行ってください。'],
};

function listItem(label) {
  const item = document.createElement('li');
  item.textContent = label;
  return item;
}

function selectedCategories() {
  return categoryInputs.filter((input) => input.checked).map((input) => input.value);
}

function clearResult() {
  result.hidden = true;
  resultTitle.textContent = '';
  resultMessage.textContent = '';
  resultItems.replaceChildren();
  errors.textContent = '';
  status.textContent = '';
}

function updateChecklist() {
  clearResult();
  questions.replaceChildren();
  reviewers.replaceChildren();
  questionInputs.clear();
  questionPanel.hidden = true;
  reviewerPanel.hidden = true;
  riskLevel.textContent = '';

  const plan = getTranslationRequirements(selectedCategories());
  riskLevel.textContent = plan.categories.length
    ? (plan.highRisk ? '高リスク用途の確認が必要です。' : '通常案内の確認が必要です。')
    : '用途未選択・不明のため、高リスクとして確認を保留します。';

  for (const id of plan.required) {
    const row = document.createElement('p');
    const label = document.createElement('label');
    const select = document.createElement('select');
    select.id = id;
    select.autocomplete = 'off';
    label.htmlFor = id;
    label.textContent = QUESTIONS[id];
    for (const [value, text] of Object.entries(ANSWERS)) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      select.append(option);
    }
    row.append(label, document.createElement('br'), select);
    questionInputs.set(id, select);
    questions.append(row);
  }
  reviewers.replaceChildren(...plan.reviewers.map(listItem));
  reviewerPanel.hidden = plan.reviewers.length === 0;
  questionPanel.hidden = plan.required.length === 0;
}

function reportError() {
  errors.textContent = '用途または回答を確認できません。リセットして選び直してください。';
}

for (const [id, text] of Object.entries(CATEGORIES)) {
  const row = document.createElement('div');
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.value = id;
  input.autocomplete = 'off';
  label.append(input, ` ${text}`);
  row.append(label);
  purposes.append(row);
  categoryInputs.push(input);
}

purposes.addEventListener('change', () => {
  try {
    updateChecklist();
    status.textContent = `用途を変更し、回答を初期化しました。${riskLevel.textContent}`;
  } catch {
    reportError();
  }
});
questions.addEventListener('change', clearResult);

document.getElementById('assess').addEventListener('click', () => {
  clearResult();
  try {
    const checks = Object.fromEntries([...questionInputs].map(([id, input]) => [id, input.value]));
    const evaluation = evaluateTranslation(selectedCategories(), checks);
    const [title, message] = outcomes[evaluation.state];
    resultTitle.textContent = title;
    resultMessage.textContent = evaluation.categories.length ? message : riskLevel.textContent;
    resultItems.replaceChildren(
      ...evaluation.revisions.map((id) => listItem(`要修正　${QUESTIONS[id]}`)),
      ...evaluation.missing.map((id) => listItem(`未確認　${QUESTIONS[id]}`)),
    );
    resultItems.hidden = resultItems.childElementCount === 0;
    result.hidden = false;
    resultTitle.focus();
  } catch {
    reportError();
  }
});

document.getElementById('reset').addEventListener('click', () => {
  for (const input of categoryInputs) input.checked = false;
  updateChecklist();
  status.textContent = '用途・回答・確認結果をリセットしました。';
  categoryInputs[0].focus();
});

updateChecklist();
checklist.hidden = false;
document.getElementById('startup-message').hidden = true;
