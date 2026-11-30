const labels = {
  industry: { lodging: '宿泊', restaurant: '飲食', experience: '体験', other: 'その他観光' },
  purpose: { faq: 'FAQの構成案', 'public-info': '公開案内文', social: 'SNS投稿案', manual: '一般手順の構成案' },
  language: { ja: '日本語', en: '英語', 'zh-Hant': '繁体字中国語', ko: '韓国語' },
  tone: { polite: '丁寧', plain: '平易', friendly: '親しみやすい' },
  format: { bullets: '箇条書き', draft: '下書き', table: '表形式' },
};

export function buildPrompt(options) {
  const fields = Object.entries(labels);
  if (options === null || typeof options !== 'object' || Array.isArray(options)
      || Reflect.ownKeys(options).length !== fields.length) {
    throw new TypeError('5項目の選択が必要です。');
  }

  const [industry, purpose, language, tone, format] = fields.map(([field, choices]) => {
    const selection = Object.getOwnPropertyDescriptor(options, field);
    if (!selection || typeof selection.value !== 'string' || !Object.hasOwn(choices, selection.value)) {
      throw new TypeError('選択項目に無効な値があります。');
    }
    return choices[selection.value];
  });

  return [
    `対象業種：【${industry}】`,
    `目的：【${purpose}】の案を作る。`,
    '参照情報：【公開済みの情報だけを利用者が記入】',
    `出力条件：【${language}】・【${tone}】・【${format}】`,
    '不明点は推測せず、確認が必要な事項として分ける。',
    '個人情報・予約情報・決済情報・機密情報を入力しない。',
    '作成物は担当者が正確性・権利・最新性を確認してから使用する。',
  ].join('\n');
}
