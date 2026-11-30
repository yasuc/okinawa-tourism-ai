export const QUESTIONS = Object.freeze({
  C1: '原文は承認済みである',
  C2: '固有名詞・数字・単位が原文と一致する',
  C3: '否定・禁止・条件が原文と一致する',
  C4: '意味の抜けや追加がない',
  C5: '用語集と一致する',
  C6: '自然で対象読者に分かりやすい',
  C7: '人間による最終確認が済んでいる',
  C8: '逆翻訳などの補助確認を行い、原文と照合した',
  C9: '該当分野の責任者と十分な言語能力を持つ確認者が承認した',
  SAF1: '禁止・義務・指示の強さ、対象者、適用範囲が原文と一致する',
  SAF2: '安全上の条件・危険箇所・例外が欠落していない',
  LEG1: '金額、適用期限、キャンセル条件・例外が正式規定と一致する',
  LEG2: '契約上の意味と対象範囲を規定管理責任者が確認した',
  HLT1: '原材料・アレルゲン情報が最新の正式資料と一致する',
  HLT2: '交差接触の可能性や不明点を省略せず、安全を断定していない',
  EMG1: '一次情報・更新時刻・対象地域を確認した',
  EMG2: '緊急時の指示・連絡先・避難情報を責任者が確認した',
  NOR1: '施設・営業時間・アクセス等が正式な最新案内と一致する',
});

export const CATEGORIES = Object.freeze({
  safety: '生命・身体の安全（遊泳禁止など）',
  legal: '法令・契約・キャンセル',
  health: '健康・食事・アレルギー',
  emergency: '災害・緊急時',
  normal: '通常案内',
});

export const ANSWERS = Object.freeze({
  unchecked: '未確認',
  confirmed: '確認済み',
  revise: '要修正',
});

const requirements = {
  safety: { questions: ['SAF1', 'SAF2'], reviewer: '安全管理責任者' },
  legal: { questions: ['LEG1', 'LEG2'], reviewer: '規定管理責任者' },
  health: { questions: ['HLT1', 'HLT2'], reviewer: '調理／食品管理責任者' },
  emergency: { questions: ['EMG1', 'EMG2'], reviewer: '安全管理責任者' },
  normal: { questions: ['NOR1'], reviewer: '施設の担当者' },
};
const common = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'];

export function getTranslationRequirements(categories) {
  if (!Array.isArray(categories) || categories.length > Object.keys(CATEGORIES).length ||
      Reflect.ownKeys(categories).length !== categories.length + 1) {
    throw new TypeError('用途は固定IDの配列で指定してください。');
  }

  const selected = new Set();
  for (let index = 0; index < categories.length; index += 1) {
    const entry = Object.getOwnPropertyDescriptor(categories, index);
    const id = entry?.value;
    if (typeof id !== 'string' || !Object.hasOwn(CATEGORIES, id) || selected.has(id)) {
      throw new TypeError('用途に不明なIDまたは重複があります。');
    }
    selected.add(id);
  }

  const ordered = Object.keys(CATEGORIES).filter((id) => selected.has(id));
  const highRisk = ordered.length !== 1 || !selected.has('normal');
  const required = ordered.length ? [...common] : [];
  const reviewers = new Set();
  if (ordered.length) {
    if (highRisk) required.push('C8', 'C9');
    for (const id of ordered) {
      required.push(...requirements[id].questions);
      reviewers.add(requirements[id].reviewer);
    }
    reviewers.add('該当用途に必要な言語能力を持つ確認者');
  }
  return { categories: ordered, highRisk, required, reviewers: [...reviewers] };
}

export function evaluateTranslation(categories, checks) {
  const plan = getTranslationRequirements(categories);
  if (checks === null || typeof checks !== 'object' ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(checks)) ||
      Reflect.ownKeys(checks).length !== plan.required.length) {
    throw new TypeError('必須項目の回答を過不足なく指定してください。');
  }

  const missing = [];
  const revisions = [];
  for (const id of plan.required) {
    const answer = Object.getOwnPropertyDescriptor(checks, id)?.value;
    if (typeof answer !== 'string' || !Object.hasOwn(ANSWERS, answer)) {
      throw new TypeError('必須項目に未指定または不明な回答があります。');
    }
    if (answer === 'unchecked') missing.push(id);
    if (answer === 'revise') revisions.push(id);
  }

  let state = 'complete';
  if (revisions.length) {
    state = 'revise';
  } else if (!plan.categories.length || missing.length) {
    state = 'hold';
  }
  return { ...plan, missing, revisions, state };
}
