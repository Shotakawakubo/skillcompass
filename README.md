# SkillCompass

エンジニアのスキル・実務経験・資格を登録し、可視化と診断ができる静的PWAです。

- レーダーチャートとスキルツリーでスキルを可視化
- 向いている職種（マッチ度つき）と想定年収レンジを確認
- 「この資格・スキルを追加したら？」の What-If シミュレーション
- 職務経歴書用 Markdown の出力、結果共有URL
- オフラインで動作（PWA）

データはブラウザ内（localStorage）にのみ保存され、外部へ送信されません。
職種・年収・資格のデータは一般的な公開情報の傾向をもとにした**推定値**です。

## 開発

```bash
npm install
npm run dev         # 開発サーバー
npm run typecheck
npm test
npm run build
```

仕様は [SPEC.md](SPEC.md) を参照してください。`main` に push すると GitHub Actions で GitHub Pages に公開されます。
