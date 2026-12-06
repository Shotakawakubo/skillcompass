# SkillCompass 開発ガイド

仕様は `SPEC.md` を正とする。作業前に該当フェーズ（9章）と関連する章を読むこと。

## コマンド

```bash
npm install
npm run dev         # 開発サーバー
npm run typecheck   # tsc --noEmit（tsconfig.app.json と tsconfig.node.json の両方）
npm test            # Vitest（tests/**/*.test.ts）
npm run build       # tsc -b && vite build
```

変更を終えるときは typecheck・test・build がすべてエラーゼロであることを確認する。

## ルール

- ユーザーへの説明・コメント・UI文言は日本語。
- バックエンド・外部API・アクセス解析を追加しない。個人データを外部へ送信しない。
- ルーティングはハッシュ形式（`#/`, `#/skills`, `#/tree`, `#/diagnosis`）。
- チャートは自作SVG。グラフライブラリを入れない。依存の追加は最小限にする。
- 職種・スキル・資格・ツリーはコードに書かず `public/data/*.json` に置く。マスタを変えたら `tests/masterData.test.ts` を通す。
- 年収や係数は一般的な公開情報の傾向をもとにした推定値とし、画面とデータに「推定値」と明記する。特定の会社名や社内情報を書かない。
- 計算ロジックは `src/utils/calculator.ts` の純粋関数に置き、コンポーネントに計算式を書かない。追加・変更したら Vitest のテストも追加・更新する。
- TypeScript は strict かつ `noUncheckedIndexedAccess`。`any` を使わない。型の正本は `src/types/skill.ts`。
- ファイルを出力・修正するときは省略（`// ... 既存のコード` など）をせず、そのまま動く完全なコードにする。
- GitHub リポジトリの作成、push、公開（デプロイ）の前には必ずユーザーに確認する。
