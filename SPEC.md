# SkillCompass 仕様書

エンジニアスキル可視化＆適正年収・職種チェッカー

- 版: 1.0（2026-12-06）
- 状態: Phase 7 まで実装済み（GitHub リポジトリ作成・公開は未実施）
- 対象読者: この仕様をもとに実装を進める開発者（Claude Code を含む）

---

## 1. 概要

### 1.1 目的

エンジニアが自分の技術スタック・実務経験・保有資格を登録し、次のことをできるようにする。

- レーダーチャートとスキルツリーでスキルを可視化する
- 想定年収レンジと、向いている職種（マッチ度つき）を確認する
- 「この資格・スキルを追加したら？」という What-If シミュレーションをする
- 職務経歴書用の Markdown を出力する

### 1.2 重視する領域

Webアプリ開発だけでなく、**インフラ・ネットワーク・社内IT（情シス）・セキュリティ**の実務スキルと資格を正当に評価できること。6領域は次のとおり。

| ID | 表示名 | 内容 |
|---|---|---|
| `infra_nw` | インフラ・NW | サーバー・ネットワークの設計、構築、運用 |
| `cloud` | クラウド | パブリッククラウドの設計、構築、運用 |
| `security` | セキュリティ | 防御設計、脆弱性対応、監視、インシデント対応 |
| `corp_it` | 社内IT・運用 | ID管理、端末管理、SaaS管理、ヘルプデスク、IT資産管理 |
| `dev_auto` | 開発・自動化 | プログラミング、スクリプト、IaC、CI/CD |
| `design_pm` | 設計・PM | 要件定義、基本設計、プロジェクト管理、ベンダー調整 |

### 1.3 方針

- **完全クライアントサイド**: バックエンドもDBも持たない静的PWA。個人データを外部へ送信しない（アクセス解析・外部APIも入れない）。
- **一般論で書く**: 職種・年収・資格のデータは一般的な公開情報の傾向をもとにした推定値とし、画面とデータの両方に「推定値」と明記する。特定の会社名や社内システムの情報は載せない。
- **マスタはJSONに外出し**: 職種・スキル・資格・スキルツリーはコードに書かず `public/data/*.json` に置く。

---

## 2. 技術スタックと制約

| 項目 | 採用 | 備考 |
|---|---|---|
| フレームワーク | React 19 | |
| 言語 | TypeScript 7（strict） | `noUncheckedIndexedAccess` も有効 |
| ビルド | Vite 8 | `base: './'`（サブパス配信対応） |
| スタイル | Tailwind CSS v4 | `@tailwindcss/vite` プラグイン、`src/index.css` で `@import "tailwindcss"` |
| テスト | Vitest 5 | `tests/**/*.test.ts`、environment は node |
| ルーティング | ハッシュルーティング | 外部ルーターは入れず自作（`#/`, `#/skills`, `#/tree`, `#/diagnosis`） |
| チャート | 自作SVG | グラフライブラリは入れない |
| 永続化 | localStorage / JSONファイル / URLクエリ | |
| ホスティング | GitHub Pages 等の静的ホスティング | |

追加の依存ライブラリは原則入れない。入れる場合は、軽量であること・クライアントで完結することを確認する（候補: URL圧縮用の `lz-string`、PWA化用の `vite-plugin-pwa`）。

---

## 3. ディレクトリ構成

`✅` は実装済み、`□` は未実装。

```
skillcompass/
├─ public/
│  └─ data/
│     ├─ roles.json            ✅ 職種・年収レンジ・補正係数
│     ├─ skills.json           ✅ 6領域の定義とスキル
│     ├─ certifications.json   ✅ 資格
│     ├─ skill-tree.json       ✅ スキルツリーのトラックとノード
│     ├─ sample-user.json      ✅ サンプルデータ
│  ├─ icons/                   ✅ PWA アイコン（SVG と PNG）
│  └─ manifest.webmanifest     ✅
├─ pwa/sw.template.js          ✅ Service Worker のひな形（ビルド時に dist/sw.js を生成）
├─ .github/workflows/deploy.yml ✅ GitHub Pages へのデプロイ
├─ src/
│  ├─ main.tsx                 ✅
│  ├─ App.tsx                  ✅ プロバイダーとルーティング
│  ├─ constants/labels.ts      ✅ 表示用ラベル・注記
│  ├─ index.css                ✅
│  ├─ types/skill.ts           ✅ アプリ全体の型定義
│  ├─ utils/
│  │  ├─ calculator.ts         ✅ 年収・マッチ度・ツリー状態の純粋関数
│  │  ├─ masterData.ts         ✅ マスタJSON・サンプルデータの読み込み
│  │  ├─ storage.ts            ✅ 検証・localStorage・JSON入出力・シェアURL
│  │  ├─ router.ts             ✅ ハッシュルーティング
│  │  ├─ formValidation.ts     ✅ フォーム入力の検証
│  │  ├─ sorters.ts            ✅ 資格・マイルストーンの並べ替え
│  │  ├─ id.ts                 ✅ ID生成
│  │  ├─ chartGeometry.ts      ✅ レーダーチャートの座標計算
│  │  ├─ timeline.ts           ✅ タイムラインの組み立て
│  │  ├─ treeLayout.ts         ✅ スキルツリーの配置・参照
│  │  ├─ whatIf.ts             ✅ What-If の候補と入力
│  │  ├─ clipboard.ts          ✅ クリップボードへのコピー
│  │  └─ markdownExport.ts     ✅ 職務経歴書用Markdown生成
│  ├─ state/                   ✅ 状態管理（userDataReducer・UserDataContext・MasterDataContext・useSampleData）
│  ├─ components/
│  │  ├─ RadarChart.tsx        ✅
│  │  ├─ CareerTimeline.tsx    ✅
│  │  ├─ SkillTreeSvg.tsx      ✅
│  │  ├─ WhatIfPanel.tsx       ✅
│  │  ├─ SkillFormModal.tsx    ✅
│  │  ├─ Layout.tsx            ✅ 共通レイアウト・ナビゲーション・通知
│  │  ├─ DataManagementPanel.tsx ✅ サンプル読込・JSON入出力・全削除
│  │  ├─ ProfileForm.tsx / SkillsSection.tsx / CertificationsSection.tsx / CertificationFormModal.tsx / MilestonesSection.tsx ✅
│  │  ├─ CategoryHeatmap.tsx   ✅ 領域別ヒートマップ（スコア／実務年数の切り替え）
│  │  └─ …                     ✅ Modal・FormField・PageHeading・ErrorBoundary・buttonStyles・formStyles
│  └─ pages/
│     ├─ DashboardPage.tsx     ✅ #/
│     ├─ SkillsPage.tsx        ✅ #/skills
│     ├─ TreePage.tsx          ✅ #/tree
│     └─ DiagnosisPage.tsx     ✅ #/diagnosis（閲覧モードを含む）
└─ tests/
   ├─ helpers.ts               ✅ マスタ読み込み・テスト用ユーザー生成
   ├─ calculator.test.ts       ✅
   ├─ masterData.test.ts       ✅ マスタの整合性チェック
   ├─ storage.test.ts          ✅
   ├─ userDataReducer.test.ts  ✅
   ├─ router.test.ts           ✅
   ├─ masterLoader.test.ts     ✅
   ├─ formValidation.test.ts   ✅
   ├─ sorters.test.ts          ✅
   ├─ chartGeometry.test.ts    ✅
   ├─ timeline.test.ts         ✅
   ├─ treeLayout.test.ts       ✅
   ├─ whatIf.test.ts           ✅
   ├─ share.test.ts            ✅ シェアURLの往復・破損・除外項目
   └─ markdownExport.test.ts   ✅
```

---

## 4. データ仕様

型の正本は `src/types/skill.ts`。ここでは要点だけを書く。

### 4.1 マスタデータ（`public/data/`）

すべてのファイルに `meta: { version, updatedAt, note }` を持つ。`note` には出典の考え方と「推定値」である旨を書く。

**skills.json**（`SkillsFile`）
- `categories`: 6領域の定義（`id`, `label`, `shortLabel`, `description`）
- `skills`: `id`, `name`, `category`, `description`, `weight`（領域スコアへの寄与の重み。標準1.0）, `tags`

**certifications.json**（`CertificationsFile`）
- `id`, `name`, `issuer`, `categories`, `difficulty`(1〜5)
- `scoreBoost`: 取得時に領域スコアへ足す点数（例: `{ "infra_nw": 8 }`）
- `salaryBonus`: 年収加算の目安（万円・推定）
- `requiresRenewal`: 更新制があるか

**roles.json**（`RolesFile`）
- `adjustments`
  - `area`: 勤務エリア別の係数（東京=1.0）
  - `english`: 英語力別の係数
  - `levelExperience`: 役割レベルごとの標準経験年数の幅
  - `experienceSpread`: 経験年数補正の振れ幅（0.06 → ±3%）
  - `certificationBonusCap`: 資格加算の上限（万円）
- `roles[]`: `id`, `name`, `description`, `requirements`（6領域の基準値0〜100。0の領域は評価しない）, `keySkills`, `keyCertifications`, `salaryByLevel`（役割レベル別の `{min, max}` 万円）

**skill-tree.json**（`SkillTreeFile`）
- `tracks`: `network` / `security` / `cloud` / `corporate`
- `nodes[]`: `id`, `track`, `kind`（`skill` | `certification`）, `refId`, `requiredLevel`, `prerequisites`（他トラックのノードも指定可）, `position: { col, row }`（トラック内の論理座標）

マスタを変更したら `tests/masterData.test.ts` が通ること（ID重複なし、参照切れなし、循環参照なし、年収レンジが min ≤ max かつ役割レベル順に単調増加）。

### 4.2 ユーザーデータ（`UserData`）

```ts
{
  schemaVersion: 1,
  profile: {
    displayName: string,          // シェアURLには含めない
    yearsOfExperience: number,
    roleLevel: 'junior' | 'middle' | 'senior' | 'lead' | 'manager',
    area: 'tokyo' | 'kanagawa' | 'osaka' | 'nagoya' | 'fukuoka' | 'remote' | 'other',
    english: 'none' | 'reading' | 'business' | 'fluent',
    targetRoleId: string | null,  // レーダーチャートに重ねる目標職種
  },
  skills: [{ skillId, level: 1-5, years, memo }],
  certifications: [{ certId, status: 'acquired' | 'studying' | 'planned', acquiredAt?: 'YYYY-MM', plannedAt?: 'YYYY-MM' }],
  milestones: [{ id, date: 'YYYY-MM', title, note }],
  treeOverrides: { [nodeId]: 'acquired' | 'learning' },
  updatedAt: string,              // ISO 8601
}
```

表示用ラベル（役割レベル・エリア・英語力の日本語名）は Phase 2 で `src/constants/labels.ts` などにまとめる。

---

## 5. 計算ロジック（`src/utils/calculator.ts`・実装済み）

すべて純粋関数。引数を書き換えない。係数のうちデータとして調整したいものはJSON、アルゴリズムの形を決める定数はファイル先頭の `export const` に置く。

### 5.1 領域スコア（`calcCategoryScores`）

1. スキル1件の点 = `Lv × 15 × 年数補正 × weight`
   - 年数補正 = 0年で0.7、5年以上で1.0（線形）
2. 領域ごとに点の高い順に並べ、1件目100%、2件目50%、3件目25%…と逓減して合計する
3. 取得済み資格の `scoreBoost` を足す（学習中・受験予定は足さない）
4. 0〜100 に収めて整数に丸める

マスタに存在しないIDは無視する。

### 5.2 職種マッチ度（`diagnoseRole`）

- **充足度**（`calcProfileFit`）: 基準値 `r` が0より大きい領域について `min(スコア / r, 1)` を `r` で重み付け平均。基準を超えた分は加点しない
- **キースキル保有率**: Lv.3以上で1、それ未満は `Lv / 3`、未保有は0 の平均
- **キー資格取得率**: 取得数 ÷ `min(2, キー資格数)`（最大1）
- **マッチ度** = `round((0.7 × 充足度 + 0.15 × キースキル + 0.15 × キー資格) × 100)`

### 5.3 想定年収（`estimateSalary`）

```
年収 = 役割レベル別レンジ
     × マッチ度係数（0%: 0.85 〜 100%: 1.0）
     × エリア係数
     × 英語係数
     × 経験年数係数（役割レベルの標準年数幅の中の位置で ±3%）
     + 資格加算
```

- 資格加算: キー資格は `salaryBonus` を全額、職種の主要領域（基準値50以上）に関係する資格は半額、それ以外は0。合計は `certificationBonusCap` まで
- min と max をそれぞれ10万円単位に丸める

### 5.4 診断（`diagnose`）

全職種を診断し、マッチ度の高い順（同率なら年収上限の高い順、次にID順）に並べる。結果には領域スコア、ランキング、ベストマッチ、登録スキル数、取得資格数を含む。各職種には不足領域（`gaps`、不足量の大きい順）、未保有キースキル、未取得キー資格を含む。

### 5.5 What-If（`applyWhatIf` / `diffDiagnosis`）

- `applyWhatIf(user, { addCertifications, addSkills })` は新しい `UserData` を返す
  - 資格: 取得済みとして追加。学習中・受験予定のものは取得済みに置き換え
  - スキル: 未保有なら追加、保有済みならレベル・年数の高い方を採用
- `diffDiagnosis(before, after)` はベストマッチの年収差、ベストマッチが変わったか、職種ごとの順位とマッチ度の変化、領域スコアの変化を返す

### 5.6 スキルツリーの状態（`calcTreeStatuses`）

優先順に判定する。

1. **acquired（習得済み）**: 手動で習得済み／スキルが `requiredLevel` 以上／資格取得済み
2. **learning（学習中）**: 手動で学習中／スキルはあるが `requiredLevel` 未満／資格が学習中・受験予定
3. **recommended（次に狙える）**: 前提ノードがすべて習得済み（前提なしを含む）
4. **locked（ロック中）**: 上記以外

---

## 6. 画面仕様

共通レイアウト: ヘッダーに4画面へのナビゲーションと保存状態（保存中／保存済み＋時刻／保存失敗）。スマホ幅（375px）でも崩れないこと。年収を表示する箇所には必ず「推定値」の注記を添える。

### 6.1 ダッシュボード（`#/`）

- サマリーカード4枚: 想定年収レンジ（ベストマッチ職種の値、万円）／ベストマッチ職種とマッチ度／登録スキル数／取得資格数
- 6軸レーダーチャート（`RadarChart.tsx`）
  - 自分の領域スコアを塗りつぶしで表示
  - プロフィールの `targetRoleId` があれば、その職種の基準値を破線で重ねる
  - 目標職種をその場で切り替えるセレクトを置く
- 資格・キャリアのタイムライン: 取得済み資格（取得年月）とマイルストーンを日付順に並べる。受験予定は未来側に別の色で表示
- データがないときは「サンプルデータを読み込む」「スキルを登録する」への導線を出す

### 6.2 マイスキル台帳（`#/skills`）

- プロフィール設定: 表示名、経験年数、役割レベル、勤務エリア、英語力、目標職種
- スキル一覧: 領域でグループ化。追加・編集・削除ができる
  - `SkillFormModal.tsx`: スキル選択（領域で絞り込み）、熟練度 Lv.1〜5（各Lvの目安文言つき）、実務年数、実務エピソードメモ
  - 登録済みのスキルを重複して追加できない
- 領域別の経験ヒートマップ: 6領域の横棒グラフ（領域スコア、または実務年数の合計）。自作SVGかdiv
- 資格管理: 資格を選んでステータス（取得済み＋取得年月／学習中／受験予定＋予定年月）を設定。削除もできる
- マイルストーン管理: 追加・編集・削除
- データ管理: 「サンプルデータ読込」（現在のデータがあれば確認してから上書き）、JSONエクスポート、JSONインポート、全データ削除（確認あり）

### 6.3 スキルツリー（`#/tree`）

- 4トラック（ネットワーク／セキュリティ・ゼロトラスト／クラウド・自動化／コーポレートIT）をタブまたは横並びで表示
- `SkillTreeSvg.tsx`: `position.col/row` から座標を計算してノードを配置し、前提関係を線（矢印）で結ぶ。他トラックの前提ノードは小さなバッジ等で示す
- ステータスごとの見た目（色とアイコンの両方で区別し、色覚に依存しない）
  - 習得済み: 塗りつぶし＋チェック
  - 学習中: 枠線強調＋進行中アイコン
  - 次に狙える: 強調色の点線枠＋「NEXT」
  - ロック中: グレー＋鍵
- ノードをクリックすると詳細パネルを表示: 名前、説明、前提ノード、関連する職種。ステータスを「習得済み／学習中／自動判定に戻す」で切り替えられる（`treeOverrides` を更新）
- 凡例を表示する。キーボードでもノードを選択できる
- 保存: ツリーの状態（手動ステータスを含む）は自動保存される旨を表示し、「画像（PNG）で保存」（全トラックを1枚に。`utils/treeImage.ts` で SVG を作り PNG に変換）と「バックアップ（JSON）」を置く
- 画像で共有: 「画像で共有」は端末の共有メニュー（Web Share API）で PNG を渡す。使えない環境では画像をクリップボードにコピーし、それも無理ならダウンロードする。表示名を画像に入れるかはチェックボックスで選べる。共有メニューは操作直後でないと開けない端末があるため、PNG は先に作っておく

### 6.4 適正年収・職種チェッカー＆What-If（`#/diagnosis`）

- 職種ランキング: TOP 5 を既定表示し、「すべて表示」で全件。各行にマッチ度（%とバー）、想定年収レンジ、内訳（充足度・キースキル・キー資格）、不足領域、未取得のキー資格
- `WhatIfPanel.tsx`
  - 候補: 未取得の資格と、未保有または Lv.3 未満のスキル。上位職種のキー資格・キースキルを先頭に並べる
  - チェックボックスで切り替えると即時に再計算する（資格は取得済み、スキルは Lv.3・1年として追加）
  - 変化を表示: ベストマッチの年収差（+◯万円）、順位変動（↑↓）、領域スコアの変化
  - What-If は保存データを変更しない。「この内容を台帳に反映」ボタンを置き、押したときだけ反映する
- 出力
  - 職務経歴書用 Markdown をクリップボードにコピー（`markdownExport.ts`）
  - 結果共有URLをクリップボードにコピー（`storage.ts`）

### 6.5 共有URLで開いたとき

- `#/diagnosis?d=<エンコード文字列>` のように、ハッシュの後ろのクエリにデータを持たせる
- 読み込んだデータは閲覧モードで表示し、localStorage の自分のデータを上書きしない
- 「自分のデータとして取り込む」ボタンで取り込める（確認あり）
- デコードに失敗したらエラーメッセージを出し、通常の画面を表示する

---

## 7. ユーティリティ仕様

### 7.1 `storage.ts`

- localStorage キー: `skillcompass:userData:v1`
- 自動保存: ユーザーデータが変わったら保存する（300ms程度のデバウンス）。起動時に復元する
- 復元・インポート時は検証する（`validateUserData`）: `schemaVersion`、型、Lv 1〜5、ステータス値、日付形式。不正な項目は捨てる。全体が不正ならエラーにする。マスタにないIDは残すが計算では無視する（マスタ更新に備える）
- JSONエクスポート: `skillcompass-YYYYMMDD.json` としてダウンロード
- JSONインポート: ファイル選択 → 検証 → 確認 → 置き換え
- シェアURL
  - `encodeShareData(user)` / `decodeShareData(str)`
  - `displayName` とメモ（スキルのエピソード、マイルストーンの note）は含めない
  - キー名を短縮した配列形式にしてから圧縮し、URLセーフな文字列にする（`lz-string` の `compressToEncodedURIComponent`、または `CompressionStream` + base64url）
  - 目安として URL 全体が 2,000 文字以内に収まるようにする
- 単体テスト: 往復でデータが一致すること（除外項目を除く）、壊れた文字列でエラーになること、検証で不正値が落ちること

### 7.2 `markdownExport.ts`

- `toResumeMarkdown(user, master, diagnosis)` → string
- 構成: 見出し、プロフィール（経験年数・役割レベル）、領域別スキル一覧（スキル名／Lv／実務年数／エピソード）、保有資格（取得年月順）、学習中の資格、キャリアのマイルストーン
- 想定年収は既定では含めない（オプションで含める）
- 単体テスト: 空データ、資格の並び順、Markdown の特殊文字のエスケープ

### 7.3 `router.ts`

- `useHashRoute()` で現在のパスとクエリを返す。`hashchange` を購読する
- 未知のパスはダッシュボードへ

### 7.4 `masterData.ts`

- `${import.meta.env.BASE_URL}data/*.json` を4本並列で取得し `MasterData` を返す
- 読み込み中・失敗時の表示を用意する

---

## 8. 非機能要件

- **プライバシー**: 外部へのネットワーク送信は自サイトのマスタJSON取得のみ
- **PWA**: manifest とアイコン、Service Worker でアプリシェルとマスタJSONをキャッシュし、オフラインでも動く
- **アクセシビリティ**: SVGチャートに `role="img"` と `aria-label`、数値は表やテキストでも読めるようにする。フォーム要素にラベル。コントラスト比 4.5:1 以上
- **パフォーマンス**: What-If の再計算はチェック操作から体感で即時（全職種で数ms程度）。初回JSバンドルは gzip で 150KB 以内を目安
- **品質**: `npm run typecheck`・`npm test`・`npm run build` がエラーゼロ。`any` を使わない

---

## 9. 開発フェーズと受け入れ条件

### Phase 1: マスタ・型・計算ロジック（完了）

- [x] `public/data/` の4ファイル
- [x] `src/types/skill.ts`
- [x] `src/utils/calculator.ts`
- [x] `tests/calculator.test.ts`、`tests/masterData.test.ts`（40件パス）

### Phase 2: 基盤（データ層・ルーティング・レイアウト）

- [x] `masterData.ts`、`storage.ts`（シェアURL以外）、`router.ts`
- [x] 状態管理（Context + useReducer）。操作: プロフィール更新、スキル追加・更新・削除、資格の追加・更新・削除、マイルストーンの追加・更新・削除、ツリー手動ステータス設定、全置換、全削除
- [x] `public/data/sample-user.json` とサンプル読込
- [x] 共通レイアウトと4画面の空ページ
- [x] `tests/storage.test.ts`（検証・localStorage の往復）
- [x] `tests/userDataReducer.test.ts`、`tests/router.test.ts`、`tests/masterLoader.test.ts`（全体で88件パス）

受け入れ条件: 4つのハッシュURLを直接開いても各画面が出る。サンプルを読み込んでリロードしてもデータが残る。壊れたJSONをインポートしてもアプリが落ちない。

### Phase 3: マイスキル台帳（`#/skills`）

- [x] プロフィール、スキル（`SkillFormModal`）、資格、マイルストーンのCRUD
- [x] 領域別ヒートマップ（領域スコア／実務年数の合計を切り替え。`calcCategoryYears` を追加）
- [x] JSONエクスポート／インポート、全データ削除
- [x] `tests/formValidation.test.ts`、`tests/sorters.test.ts`（全体で108件パス）

受け入れ条件: 空の状態から登録した内容がリロード後も残る。エクスポートしたJSONをインポートすると同じ状態に戻る。

### Phase 4: ダッシュボード（`#/`）

- [x] サマリーカード4枚
- [x] `RadarChart.tsx`（目標職種の重ね描画、切り替え。ホバーで値、表でも確認できる）
- [x] 資格・マイルストーンのタイムライン
- [x] `tests/chartGeometry.test.ts`、`tests/timeline.test.ts`

受け入れ条件: スキルを編集すると、ダッシュボードの数値とチャートが反映される。スコア0の領域でもチャートが崩れない。

### Phase 5: スキルツリー（`#/tree`）

- [x] `SkillTreeSvg.tsx`（4トラック、前提関係の線、4ステータスの表示）。線はSVG、ノードはキーボード操作できるボタン
- [x] ノード詳細とステータス切り替え、凡例
- [x] ツリーの保存（自動保存の表示、PNG 画像、JSON バックアップ）
- [x] ツリーを画像で共有（共有メニュー → クリップボード → ダウンロードの順に切り替え）
- [x] `tests/treeLayout.test.ts`、`tests/treeImage.test.ts`

受け入れ条件: 台帳でスキルのレベルを上げると、ツリーの状態（習得済み・次に狙える）が連動して変わる。手動ステータスを「自動判定に戻す」で解除できる。

### Phase 6: 診断・What-If・出力（`#/diagnosis`）

- [x] 職種ランキング（TOP 5 / 全件）と内訳
- [x] `WhatIfPanel.tsx`（即時再計算、差分表示、台帳への反映）
- [x] `markdownExport.ts` とクリップボードコピー
- [x] シェアURLの生成・閲覧モード・取り込み
- [x] `tests/markdownExport.test.ts`、`tests/share.test.ts`、`tests/whatIf.test.ts`（全体で148件パス）

受け入れ条件: What-If のチェックで年収と順位がその場で変わり、チェックを外すと元に戻る。シェアURLを別ブラウザ（シークレットウィンドウ）で開くと同じ診断結果が表示され、表示名とメモは含まれない。

### Phase 7: 仕上げ

- [x] PWA化（manifest、Service Worker、オフライン動作）。Service Worker は依存を増やさないよう自作し、ビルド時に事前キャッシュの一覧を埋め込む
- [x] アクセシビリティの確認、スマホ表示の調整
- [x] GitHub Pages へのデプロイ設定（`.github/workflows/deploy.yml`）
- [ ] リポジトリ作成と公開（事前に確認する）

受け入れ条件: Lighthouse で PWA としてインストール可能。オフラインで開ける。

---

## 10. 決めていないこと（実装中に判断してよい）

- 状態管理を Context + useReducer で足りなくなったら軽量ライブラリを検討するか
- ~~URL圧縮を `lz-string` にするか標準の `CompressionStream` にするか~~ → 依存を増やさないため `CompressionStream`（deflate-raw）+ base64url にした
- ~~ヒートマップの値を領域スコアにするか、実務年数の合計にするか~~ → 切り替え式にした（既定は領域スコア）
- 年収レンジ・係数の見直し（変更したらテストの期待値も確認する）
