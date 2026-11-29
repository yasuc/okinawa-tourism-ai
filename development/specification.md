# 開発仕様

## 完成条件

note マガジン「沖縄観光事業者のための実践AI活用講座」と連携する、沖縄観光事業者向けの無料 Web ツール集。トップ、6ツール、実務テンプレート配布ページの計8ページを完成させ、全機能の受入試験と公開承認を経て GitHub Pages で公開する。ROI のみでは完成条件を満たさない。

## 2.1 採用技術

HTML5 で構造を、CSS で共通デザインとスマートフォン対応を、Vanilla JavaScript で計算・診断・チェック・定型プロンプト組立・入力検証・表示を実装する。Node.js 標準テストランナーと Python 3 のローカル HTTP サーバーは開発時のみ使用する。Git / GitHub で履歴とレビューを管理し、GitHub Pages で静的公開する。ビルドおよび実行時・開発時の追加依存は不要。React、Next.js、Vite、DB、外部 CDN、API、認証は採用しない。

## 2.2 完成時の構成

ルートに `AGENTS.md`、`README.md`、`.gitignore`、`package.json`、`SECURITY.md` を置く。開発文書は `development/{specification,release-checklist,threat-model,security-review}.md`、テストは `tests/{roi,readiness,information-risk,translation,prompt-builder,typhoon,templates,site}.test.js` に置く。

| ページ・資産 | `docs/` からのパス | 同梱ファイル |
| --- | --- | --- |
| トップ | `index.html` | `.nojekyll`、`assets/css/style.css` |
| ROI計算 | `tools/roi-calculator/` | `index.html`、`roi.js`、`app.js` |
| AI導入準備度診断 | `tools/ai-readiness-check/` | `index.html`、`logic.js`、`app.js` |
| 情報管理リスク診断 | `tools/information-risk-check/` | 同上 |
| AI翻訳品質チェック | `tools/translation-quality-check/` | 同上 |
| プロンプト生成（無料骨格） | `tools/prompt-builder/` | 同上 |
| 台風対応チェックリスト | `tools/typhoon-response-check/` | 同上 |
| 実務テンプレート集 | `templates/` | `index.html`、`baseline.csv`、`ai-trial-30days.csv`、`final-evaluation.csv`、`information-register.csv`、`translation-review.csv`、`typhoon-checklist.csv` |

プロジェクトサイトのサブパスで解決できる相対リンクを使う。note の実 URL は人間が確認し、未確定なら記事名だけ表示できる。公開対象は承認済みの静的ファイルに限定する。公開リポジトリでは `docs/` 外の追跡ファイルや履歴も閲覧できるため、秘密や有料本文をリポジトリに含めない。

## 2.3 セキュリティと操作

公開情報と集計済み数値のみ扱う。個人情報・予約情報・決済情報・認証情報の処理、保存、受信機能は設けない。認証、DB、バックエンド、外部 API、広告、解析、外部 CDN、Service Worker は採用しない。入力と計算はブラウザ内で完結し、明示操作によるテキストコピーのみ許容する。全ページに入力の外部送信・永続保存を行わない旨と、通常の静的 HTTP アクセスやブラウザ・端末の挙動、各ツールの判断の限界を明記する。スマートフォン、キーボード、読み上げ、コントラストを確認する。

全 HTML のポリシーは [脅威モデルの付録 A.2 照合](threat-model.md#付録-a2-のポリシー)、公開条件は [公開チェックリスト](release-checklist.md) に従う。本作業では文書を照合し、サイト本体は未実装。ツール固有の計算式や判定仕様のうち教材抜粋で確認できないものは保留する。
