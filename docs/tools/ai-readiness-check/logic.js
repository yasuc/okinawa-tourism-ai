const questions = [
  { id: 'R1', category: '料金・プラン', advice: '正式な料金表と適用条件を整理' },
  { id: 'R2', category: '料金・プラン', advice: '更新日、責任者を決める' },
  { id: 'R3', category: '施設・アクセス', advice: '公開案内を一元化' },
  { id: 'R4', category: '施設・アクセス', advice: '定期確認と更新担当を設定' },
  { id: 'R5', category: '予約・キャンセル', advice: '規定を文書化し承認を得る' },
  { id: 'R6', category: '予約・キャンセル', advice: '重要回答の承認フローを作る' },
  { id: 'R7', category: '業務マニュアル', advice: '1業務を選び手順化' },
  { id: 'R8', category: '業務マニュアル', advice: '情報分類と入力禁止ルールを作る' },
  { id: 'R9', category: 'FAQ・問い合わせ', advice: '個別履歴を転記せず一般的な質問を抽出' },
  { id: 'R10', category: 'FAQ・問い合わせ', advice: '更新担当・頻度を決定' },
];

export const questionIds = Object.freeze(questions.map(({ id }) => id));

// 10個のIDが必須。未回答は null で明示する。
export function evaluateReadiness(answers) {
  if (answers === null || typeof answers !== 'object'
      || ![Object.prototype, null].includes(Object.getPrototypeOf(answers))
      || Reflect.ownKeys(answers).length !== questionIds.length) {
    throw new TypeError('回答の形式が正しくありません。');
  }

  const missing = [];
  const categoryScores = {};
  const improvements = [];
  let total = 0;
  for (const { id, category, advice } of questions) {
    const entry = Object.getOwnPropertyDescriptor(answers, id);
    if (!entry || !Object.hasOwn(entry, 'value')
        || ![null, 0, 1, 2].includes(entry.value)) {
      throw new TypeError('回答の形式が正しくありません。');
    }

    const score = entry.value;
    if (score === null) {
      missing.push(id);
      continue;
    }

    total += score;
    categoryScores[category] = (categoryScores[category] ?? 0) + score;
    if (score < 2) {
      improvements.push({ id, category, score, advice });
    }
  }

  if (missing.length > 0) {
    return { total: null, categoryScores: null, status: null, missing, improvements: [] };
  }

  let status;
  if (answers.R6 < 2 || answers.R8 < 2) {
    status = '重要ルールを整備してから試行';
  } else if (total <= 7) {
    status = '情報整備を優先';
  } else if (total <= 14) {
    status = '不足を改善してから小さく試す';
  } else {
    status = '公開情報だけで1業務の試行を検討';
  }

  improvements.sort((first, second) => first.score - second.score);
  return { total, categoryScores, status, missing, improvements };
}
