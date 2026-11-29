const categories = ['reservation', 'photo', 'review', 'sales', 'public'];
const safety = Object.freeze({
  I1: 'no', I2: 'no', I3: 'no', I4: 'yes', I5: 'yes', I6: 'yes', I7: 'yes',
});
const choices = [null, 'yes', 'no', 'unknown'];

export function assessInformationRisk(category, answers) {
  if (!categories.includes(category)) {
    throw new TypeError('不正な情報の種類です。');
  }
  if (answers === null || typeof answers !== 'object' ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(answers))) {
    throw new TypeError('不正な回答形式です。');
  }

  const applicable = Object.keys(safety).filter(id => id !== 'I3' || category === 'photo');
  if (Reflect.ownKeys(answers).length !== Object.keys(safety).length) {
    throw new TypeError('回答項目が一致しません。');
  }

  // 欠損と未回答を区別し、継承値とアクセサーを受け付けない。
  const verified = Object.create(null);
  for (const id of Object.keys(safety)) {
    const descriptor = Object.getOwnPropertyDescriptor(answers, id);
    const allowed = id === 'I3' && category !== 'photo' ? ['na'] : choices;
    if (!descriptor || !Object.hasOwn(descriptor, 'value') || !allowed.includes(descriptor.value)) {
      throw new TypeError('不正な回答項目または回答値です。');
    }
    verified[id] = descriptor.value;
  }

  const prohibited = applicable.filter(id => ['I1', 'I2', 'I3'].includes(id) && verified[id] === 'yes');
  if (category === 'reservation') prohibited.unshift('reservation');
  const unmet = applicable.filter(id => verified[id] !== safety[id] && !prohibited.includes(id));

  if (prohibited.length) return { level: 'prohibited', prohibited, unmet };
  if (unmet.length) return { level: 'conditional', decision: 'hold', unmet };
  if (category === 'public') return { level: 'candidate' };
  return { level: 'conditional', decision: 'review', unmet };
}
