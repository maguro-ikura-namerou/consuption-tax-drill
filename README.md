# 消費税法 5問ドリル

## アプリの目的

税理士試験「消費税法」（2027年度・令和9年度受験予定者向け）の重要論点を、1日1〜3分・5問ずつ反復するためのスマートフォン向けミニドリルです。

- 間違えた問題を翌日に再出題し、正解が続いた問題は出題間隔を延ばします。
- 市販教材の代わりではなく、忘却防止の補助教材です。
- 問題は税務大学校講本「消費税法（基礎編）令和8年度版」（令和8年1月1日現在の法令・通達）を根拠に独自に作成しています。
- **2027年度試験の適用法令基準日は未公表のため、全問を「暫定（provisional_2027）」として扱っています。**

## ファイル構成

| ファイル | 内容 |
|---|---|
| `index.html` | 画面（ホーム・問題・結果） |
| `style.css` | スタイル（スマートフォン優先、ダークモード対応） |
| `app.js` | 出題・採点・復習日計算・学習履歴の保存・バックアップ／復元 |
| `questions.json` | 問題データ（学習履歴とは別管理） |
| `README.md` | このファイル |

レビュー用ファイル（`source_manifest.csv`・`question_review.csv`・`excluded_questions.csv` ほか）は別フォルダ `03_review/` にあります。公開リポジトリに含める必要はありません。

外部API・データベース・外部ライブラリ・CDN・外部フォント・Cookie・アクセス解析は使用していません。

## ローカルでの確認方法

`questions.json` を `fetch` で読み込むため、`index.html` をダブルクリックで開く（file://）と問題を読み込めません。このフォルダを任意の静的Webサーバーで配信して確認してください。

例（いずれか1つ）：

- VS Code の拡張機能「Live Server」でこのフォルダを開き、`index.html` を「Open with Live Server」
- Python がある環境なら、このフォルダで `python -m http.server 8000` を実行し、ブラウザで `http://localhost:8000/` を開く（確認用の一時的なサーバーで、アプリ自体は Python を使いません）

スマートフォン幅の確認は、ブラウザの開発者ツールで幅375pxに設定して行います。

## GitHub Pagesへの公開手順（mainブランチのルートから公開）

1. GitHubで新しいリポジトリを作成します（例：`consumption-tax-drill`）。
2. このフォルダの5ファイル（`index.html`・`style.css`・`app.js`・`questions.json`・`README.md`）を、リポジトリの**ルート**に置いて `main` ブランチにコミット・プッシュします。
3. リポジトリの **Settings → Pages** を開きます。
4. **Build and deployment** の Source を「Deploy from a branch」にし、Branch を `main`、フォルダを `/ (root)` にして **Save** します。
5. 数分後に表示されるURL（`https://<ユーザー名>.github.io/<リポジトリ名>/`）をスマートフォンで開きます。ホーム画面に追加しておくと毎日開きやすくなります。

注意：公開リポジトリにすると問題データは誰でも閲覧できます。学習履歴はブラウザ内（localStorage）にのみ保存され、GitHubには送信されません。

## questions.jsonへの問題追加方法

配列の末尾に、次の形式でオブジェクトを追加します。

```json
{
  "id": "CT-02-006",
  "status": "active",
  "examYear": 2027,
  "examYearStatus": "provisional_2027",
  "effectiveFrom": null,
  "effectiveTo": null,
  "sourceReferenceDate": "2026-01-01",
  "revisionImpact": "low",
  "category": "課税対象",
  "subCategory": "国内取引",
  "topic": "論点名（結果画面に表示）",
  "questionType": "multiple_choice",
  "question": "独自に作成した短い問題文",
  "choices": ["選択肢1", "選択肢2", "選択肢3", "選択肢4"],
  "answerIndex": 0,
  "explanation": "100〜180字程度の解説",
  "difficulty": 1,
  "importance": "A",
  "sourceId": "SRC-001",
  "sourceTitle": "資料名",
  "sourceLocation": "章・節・ページ",
  "legalBasis": ["消費税法○条○項"],
  "verified": false,
  "verificationNote": "",
  "version": 1
}
```

- `questionType`：`multiple_choice`（4択）・`binary_choice`（2択）・`true_false`（○×。`choices` は必ず `["○", "×"]`）
- `answerIndex`：正解の選択肢の番号（0始まり）。4択は表示時に並べ替えるため、データ上の位置はどこでも構いません。2択・○×は表示順が固定のため、正解が片方に偏らないようにしてください。
- `status`：`active`（出題する）・`retired`（出題しない）
- `examYearStatus`：`verified_2027`・`provisional_2027`・`needs_update`・`excluded`（`excluded` は出題しない）
- `revisionImpact`：法改正の影響の可能性（`low`・`possible`）
- 根拠資料で確認できない内容は追加しないでください。

追加後は、`03_review/question_review.csv` にも同じ問題を追記してください。

## 問題IDの採番規則

`CT-分類コード-連番`（例：`CT-04-003`）

- `CT`：Consumption Tax
- 分類コード（2桁）：01 消費税の基本構造、02 課税対象、03 国内取引と内外判定、04 非課税取引、05 輸出免税、06 納税義務、07 課税期間、08 資産の譲渡等の時期、09 課税標準、10 税率・軽減税率、11 売上税額、12 課税仕入れ、13 仕入税額控除、14 課税売上割合、15 個別対応方式、16 一括比例配分方式、17 調整対象固定資産、18 居住用賃貸建物、19 簡易課税、20 インボイス制度、21 売上げ・仕入れの返還、22 貸倒れ、23 申告・納付・還付、24 国・地方公共団体・公益法人、25 国外事業者・電気通信利用役務、26 経過措置、27 法改正
- 連番（3桁）：分類ごとに001から。**一度使ったIDは再利用しません。**
- 学習履歴はIDで管理しているため、IDを変えると履歴が引き継がれません。

## 法改正時の更新方法

1. 改正内容と施行日を公式資料で確認し、`03_review/source_manifest.csv` に資料を追加します。
2. 影響を受ける問題を `question_review.csv` で洗い出します。
3. 内容を修正する問題：**IDは変えずに** `version` を1増やし、`explanation`・`sourceLocation`・`legalBasis` 等を更新します。
4. 改正で成り立たなくなった問題：削除せず `status` を `retired` にし、`effectiveTo` に適用終了日を入れます。改正後の内容は新しいIDで作成します。
5. 2027年度試験での適用が未確定な問題は `examYearStatus` を `provisional_2027`（確認が必要なら `needs_update`）にします。

## 学習履歴のバックアップと復元方法

- **バックアップ**：ホームの「学習履歴をバックアップ」を押すと、`consumption-tax-drill-backup-YYYYMMDD.json` がダウンロードされます。
- **復元**：「学習履歴を復元」を押してバックアップファイルを選ぶと、確認のうえ現在の履歴を置き換えます。このアプリ以外のファイルは復元しません。
- 機種変更やブラウザ変更の前には必ずバックアップしてください。

## localStorageを消去した場合の注意

学習履歴は、そのブラウザ・そのURLのlocalStorage（キー：`ctd_history_v1`）にだけ保存されます。

- ブラウザの「サイトデータの削除」「履歴の消去」、プライベートブラウズ、別ブラウザ・別端末では履歴は引き継がれません。
- 公開URL（ユーザー名・リポジトリ名）が変わると、別のサイトとして扱われ履歴が見えなくなります。
- 消えた履歴は元に戻せません。定期的にバックアップしてください。
- 「学習履歴を初期化」は確認のうえ全履歴を削除します。

## 公開前の確認項目

- [ ] `index.html`・`style.css`・`app.js`・`questions.json` がリポジトリのルートにある
- [ ] `questions.json` が正しいJSONである（読み込みエラー画面が出ない）
- [ ] IDが重複していない
- [ ] 全問に `sourceId`・`sourceLocation`・`legalBasis`・解説がある
- [ ] 5問出題され、正誤判定と解説が表示される
- [ ] 回答後に次回復習日が結果画面に表示される
- [ ] 再読み込み後も履歴が残る
- [ ] バックアップ→初期化→復元で履歴が戻る
- [ ] スマートフォン（幅375px程度）で横スクロールせずに操作できる
- [ ] 人によるレビュー済みの問題は `verified` を `true` にしている

## 2027年度資料公表後の更新手順

1. 2027年度（令和9年度）税理士試験の受験案内を入手し、適用法令の基準日を確認します。
2. 基準日時点の公式資料（税務大学校講本の新年度版、国税庁の改正資料など）を `01_sources/` に追加し、`source_manifest.csv` に登録します。
3. `excluded_questions.csv` の各論点（2割特例／3割特例、7・5・3割控除、暗号資産等の非課税化など）が基準日時点で施行済みかを確認し、根拠が揃ったものから問題化します。
4. 既存30問を1問ずつ新資料と照合し、変更がなければ `examYearStatus` を `verified_2027` に、内容が変わるものは `version` を上げて修正（又は `retired` にして新規作成）します。
5. 特に、税率・経過措置・インボイス・国外事業者・輸出免税・簡易課税・各種特例に関係する問題（`revisionImpact` が `possible` の問題）を重点的に確認します。
