const fields = {
  beforeMinutes: { max: 10_080 },
  afterMinutes: { max: 10_080 },
  monthlyCount: { max: 100_000, integer: true },
  hourlyRate: { max: 100_000 },
  monthlyAiCost: { max: 100_000_000 },
  monthlyOutsourcingSavings: { max: 100_000_000 },
};

function validateNumber(value, { max, integer = false }) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) {
    throw new RangeError('入力範囲を確認してください');
  }
  // Compare with the nearest hundredth represented as a Number.
  if (integer ? !Number.isSafeInteger(value) : value !== Math.round(value * 100) / 100) {
    throw new RangeError('入力の小数桁数を確認してください');
  }
  return value;
}

/**
 * 指定項目の生文字列を検証して数値を返す。項目名は calculateROI の入力と共通。
 * 半角十進数を最大32文字まで受け付ける。不正な項目名や入力は RangeError。
 */
export function parseROIInput(field, raw) {
  if (typeof field !== 'string' || !Object.hasOwn(fields, field)) {
    throw new RangeError('入力項目を確認してください');
  }
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 32) {
    throw new RangeError('入力形式は1〜32文字の半角数字で指定してください');
  }
  const rule = fields[field];
  const pattern = rule.integer ? /^[0-9]+$/ : /^[0-9]+(?:\.[0-9]{1,2})?$/;
  if (!pattern.test(raw) || /\s/u.test(raw)) {
    throw new RangeError('半角の10進数を入力してください');
  }
  return validateNumber(Number(raw), rule);
}

/**
 * 入力は6項目の数値を自身のデータプロパティに持つオブジェクト。
 * beforeMinutes、afterMinutes は分/件、monthlyCount は件/月、
 * hourlyRate は円/時、monthlyAiCost、monthlyOutsourcingSavings は円/月。
 * 結果は beforeMonthlyHours、afterMonthlyHours、savedMonthlyHours（時間/月）、
 * timeReductionPercent（%）、laborSavings、monthlyBenefit、netBenefit（円/月）、
 * monthlyRoiPercent（%）の8項目。割合は対応する分母が0の場合に null。
 * 結果は丸めず、負値も保持する。入力が不正または結果が非有限なら RangeError。
 * 外注費削減額には人件費換算効果と重複する費用を含めない。
 */
export function calculateROI(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new RangeError('計算に必要な入力項目を確認してください');
  }

  const values = {};
  for (const [field, rule] of Object.entries(fields)) {
    const property = Object.getOwnPropertyDescriptor(input, field);
    values[field] = validateNumber(property?.value, rule);
  }
  const { beforeMinutes, afterMinutes, monthlyCount, hourlyRate, monthlyAiCost,
    monthlyOutsourcingSavings } = values;

  const beforeMonthlyHours = beforeMinutes * monthlyCount / 60;
  const afterMonthlyHours = afterMinutes * monthlyCount / 60;
  const savedMonthlyHours = beforeMonthlyHours - afterMonthlyHours;
  const timeReductionPercent = beforeMonthlyHours === 0
    ? null : savedMonthlyHours / beforeMonthlyHours * 100;
  const laborSavings = savedMonthlyHours * hourlyRate;
  const monthlyBenefit = laborSavings + monthlyOutsourcingSavings;
  const netBenefit = monthlyBenefit - monthlyAiCost;
  const monthlyRoiPercent = monthlyAiCost === 0 ? null : netBenefit / monthlyAiCost * 100;
  const result = { beforeMonthlyHours, afterMonthlyHours, savedMonthlyHours,
    timeReductionPercent, laborSavings, monthlyBenefit, netBenefit, monthlyRoiPercent };

  if (Object.values(result).some(value => value !== null && !Number.isFinite(value))) {
    throw new RangeError('計算結果が有効な数値の範囲を超えています');
  }
  return result;
}
