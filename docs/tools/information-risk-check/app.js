import { assessInformationRisk } from './logic.js';

const byId = id => document.getElementById(id);
const category = byId('category');
const questions = ['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7'].map(byId);
const photo = byId('I3');
const result = byId('result');
const title = byId('result-title');
const details = byId('risk-details');
const error = byId('input-errors');
const status = byId('status');

const conditions = Object.freeze({
  reservation: 'この試行ルールでは、宿泊者名簿・実予約・決済・カード・認証情報の入力は禁止です。',
  I1: '個人・予約・スタッフを特定できる情報や、認証・決済情報の有無',
  I2: '機密・非公開情報や、第三者の秘密の有無',
  I3: '写真・動画の顔・位置・EXIFなどによる個人特定の可能性',
  I4: '利用目的、公開・利用権限、必要な許諾',
  I5: 'AIサービスの契約、学習利用、保存・削除、委託先、権限管理',
  I6: '必要な匿名化・集計・メタデータ除去と再特定リスクの確認',
  I7: '責任者の承認と人による出力の確認',
});

function clearResult() {
  const hadResult = !result.hidden;
  result.hidden = true;
  title.textContent = '';
  byId('result-message').textContent = '';
  details.replaceChildren();
  error.textContent = '';
  category.removeAttribute('aria-invalid');
  status.textContent = hadResult ? '判定結果を消去しました。' : '';
}

function syncPhoto() {
  const applicable = category.value === 'photo';
  photo.value = '';
  photo.disabled = !applicable;
  byId('photo-question').hidden = !applicable;
  byId('photo-na').hidden = applicable;
}

function showResult(outcome) {
  let heading;
  let message;
  if (outcome.level === 'prohibited') {
    heading = '入力禁止';
    message = '次の禁止条件に該当します。元データを外部生成AIに入力しないでください。';
  } else if (outcome.level === 'candidate') {
    heading = '入力可能の候補';
    message = '確認済みの非機密情報に限ります。利用目的やサービスの条件が変わったら、改めて確認してください。';
  } else if (outcome.decision === 'hold') {
    heading = '条件付き・現時点では入力しない';
    message = '次の項目が未回答、不明、または未確認です。確認が済むまで入力を保留してください。';
  } else {
    heading = '条件付き・責任者が利用可否を判断';
    message = '確認済みの利用目的、加工後の情報、利用権限、サービス条件を責任者に示し、利用可否の判断を受けてください。';
  }

  for (const id of outcome.prohibited ?? []) {
    const item = document.createElement('li');
    item.textContent = id === 'reservation' ? conditions[id] : `該当あり — ${conditions[id]}`;
    details.append(item);
  }
  for (const id of outcome.unmet ?? []) {
    const item = document.createElement('li');
    item.textContent = `要確認 — ${conditions[id]}`;
    details.append(item);
  }

  title.textContent = heading;
  byId('result-message').textContent = message;
  details.hidden = details.childElementCount === 0;
  byId('alternatives').hidden = outcome.level === 'candidate';
  status.textContent = '';
  result.hidden = false;
  title.focus();
}

function resetInputs() {
  category.value = '';
  for (const question of questions) question.value = '';
  syncPhoto();
  clearResult();
}

category.addEventListener('change', () => {
  syncPhoto();
  clearResult();
});
for (const question of questions) question.addEventListener('change', clearResult);

byId('assess').addEventListener('click', () => {
  clearResult();
  if (category.value === '') {
    category.setAttribute('aria-invalid', 'true');
    error.textContent = '情報の種類を選んでください。';
    category.focus();
    return;
  }

  const answers = Object.fromEntries(questions.map(question => [
    question.id,
    question === photo && category.value !== 'photo' ? 'na' : question.value === '' ? null : question.value,
  ]));
  let outcome;
  try {
    outcome = assessInformationRisk(category.value, answers);
  } catch (inputError) {
    if (!(inputError instanceof TypeError)) throw inputError;
    error.textContent = '回答を確認できませんでした。リセットして選び直してください。';
    return;
  }
  showResult(outcome);
});

byId('reset').addEventListener('click', () => {
  resetInputs();
  status.textContent = '回答と判定結果をリセットしました。';
  category.focus();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) resetInputs();
});

resetInputs();
byId('startup-message').hidden = true;
byId('diagnosis').hidden = false;
