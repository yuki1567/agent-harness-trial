# TypeScriptテンプレート

Node.js 26とpnpmで動くTypeScriptプロジェクトのひな形。フレームワークやDBは含まない。

## はじめ方

Node.js 26とpnpmを用意して `pnpm install` を実行する。プロジェクトを作ったら、`package.json` の `name` を変更する。

## コマンド

| コマンド         | 内容                                                                             |
| ---------------- | -------------------------------------------------------------------------------- |
| `pnpm dev`       | 変更を監視しながら実行                                                           |
| `pnpm lint`      | フォーマットとLintの検査                                                         |
| `pnpm lint:fix`  | 安全に直せるものを自動修正。`pnpm lint:fix src/main.ts` のようにファイルを絞れる |
| `pnpm typecheck` | 型チェック                                                                       |
| `pnpm test`      | 単体テスト                                                                       |
| `pnpm build`     | `dist/` へ出力                                                                   |
| `pnpm start`     | ビルド結果を実行                                                                 |

## 挨拶を作る画面

`node src/server.ts` で起動し、`http://127.0.0.1:3000/` を開く。ポートは環境変数 `PORT` で変えられる。

CIは、PRがDraftでないときとmainへの反映時に、lint・typecheck・test・buildを実行する。
