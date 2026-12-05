export const PHASES = Object.freeze({
  before: '台風接近前',
  during: '台風接近中',
  after: '台風通過後',
});

export const STATUSES = Object.freeze({
  unchecked: '未確認',
  confirmed: '確認済み',
  action: '要対応',
});

export const NOTICE = '気象庁・自治体・交通機関などの最新の公式情報と、事業者の責任者の判断を常に優先してください。避難、運航、営業再開、返金は、公式情報と事業者の対応手順に沿って責任者が判断します。';

const checklist = {
  before: {
    T1: '気象庁・自治体の最新発表と対象地域の確認',
    T2: '施設の避難手順と連絡体制の確認',
    T3: '交通機関の運航情報とお客様への案内方針の確認',
    T4: '屋外設備・備品の固定や屋内への移動の確認',
    T5: '非常用備品と代替連絡手段の確認',
  },
  during: {
    T6: '気象警報や自治体の避難情報の更新確認',
    T7: 'お客様とスタッフの安全状況の確認',
    T8: '施設内の危険箇所と安全確保手順の確認',
    T9: '交通機関の最新の運航情報と案内内容の確認',
    T10: '責任者への報告とお客様への連絡状況の確認',
  },
  after: {
    T11: '施設・設備と周辺の安全点検の確認',
    T12: '交通機関と自治体の最新情報の確認',
    T13: '営業再開条件と責任者の判断の確認',
    T14: '予約変更・返金の案内手順と対応記録の確認',
  },
};

const nonCritical = new Set(['T4', 'T5', 'T14']);

export function evaluateTyphoon(phase, checks) {
  if (typeof phase !== 'string' || !Object.hasOwn(PHASES, phase)) {
    throw new TypeError('フェーズを選び直してください。');
  }

  const questions = checklist[phase];
  if (checks === null || typeof checks !== 'object' ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(checks))) {
    throw new TypeError('回答の形式を確認してください。');
  }

  const answers = new Map();
  for (const id of Reflect.ownKeys(checks)) {
    const status = Object.getOwnPropertyDescriptor(checks, id)?.value;
    if (!Object.hasOwn(questions, id) || typeof status !== 'string' ||
        !Object.hasOwn(STATUSES, status)) {
      throw new TypeError('選択できない項目または状態が含まれています。');
    }
    answers.set(id, status);
  }

  const items = Object.entries(questions).map(([id, name]) => ({
    id,
    name,
    critical: !nonCritical.has(id),
    status: answers.get(id) ?? 'unchecked',
  }));
  return {
    phase,
    items,
    completedCount: items.filter(({ status }) => status === 'confirmed').length,
    criticalIncomplete: items.filter(({ critical, status }) => critical && status !== 'confirmed'),
  };
}
