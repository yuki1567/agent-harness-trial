# agent-harness-trial

メモを追加して一覧に表示する機能が、画面からDBまで見本として入っている。

| 場所 | 内容 |
|---|---|
| apps/web | 画面（React、TanStack Start）。SPAとSSRを切り替えられる |
| apps/api | API（Hono）とDB（Drizzle、PostgreSQL） |
| packages/shared | 画面とAPIの両方で使う、入力の検査と型（Zod） |
| e2e | ブラウザで動かす通しのテスト（Playwright） |
| docs/api、docs/database | APIとDBの資料。対象ごと、テーブルごとに1ファイルで、コードから自動で作られる |
| lint | 足したLintの規則 |
| Dockerfile | 手元用（`dev`）と本番用（`spa`）のイメージ |
| scripts、env.json | 環境変数をAWSから取って渡す仕組み |
| .github/checks | CIだけで動かす検査 |
| .github/ai-compose.yaml | 自動実装のAIがコマンドを動かすコンテナと、そのDB |
| .github/ai-protected-paths | 共通ハーネスの自動実装に変えさせないファイルの一覧 |

## 開発

アプリ、pnpm、ブラウザ、DBはコンテナの中で動く。環境変数は、起動のたびにAWSのSSMから自動で取る。最初に[手元の準備](docs/environment.md#手元で使う)をし、このフォルダで起動する。

```sh
docker compose up -d
```

依存パッケージのインストールとDBの準備も自動で行われ、http://127.0.0.1:5173 で画面が開く。コードを変えた後や `git pull` の後は、`docker compose restart api web` で反映する（Macでの変更は、コンテナに自動では伝わらないことがある）。止めるときは `docker compose down`。

コマンドは、起動した `web` コンテナの中で動かす。`node_modules` にはLinux用のプログラムが入るので、パソコン側で `pnpm` を直接動かさない。

```sh
docker compose exec web pnpm test
```

| コマンド | 内容 |
|---|---|
| `pnpm lint`、`pnpm lint:fix` | Lintと書式の検査、修正 |
| `pnpm typecheck` | 型チェック |
| `pnpm test` | 部品とAPIのテスト |
| `pnpm test:e2e` | ブラウザの通しのテスト。専用のDB `e2e` を自動で作って使う。[本番用のイメージ](#画面をspaかssrで動かす)に対しても動かせる |
| `pnpm build` | 画面のビルド |
| `pnpm db:generate` | `apps/api/src/db/schema.ts` の変更からマイグレーションを作る |
| `pnpm docs:update` | APIとDBの資料を作り直す |

- 動いている様子は `docker compose logs -f api web` で見る。
- 通しのテストが失敗したときの記録は、`docker compose cp web:/tmp/test-results .` で取り出す。
- DBの中身は `docker compose exec db psql -U app` で見る。
- 依存パッケージは `docker compose exec web pnpm --filter web add <名前>` のように足す。足した後や、ほかの人の変更を取り込んだ後は、起動コマンドをもう一度実行すると、依存パッケージとDBが最新になる。
- マイグレーションを作った後も、起動コマンドをもう一度実行するとDBに当たる。
- 同時に2つ動かすときは、`WEB_PORT=5174` を付けて画面のポートを変える。
- Node.jsの版を上げるときは、`Dockerfile` と `package.json` の `engines` を同じ版にする。違っているとインストールが止まる。
- CIでは、同じ `pnpm` のコマンドをコンテナを使わずに動かす。別のジョブで本番用のイメージも作り、起動して通しのテストを動かす。マージに必須の `check` は、すべてのジョブが合格したときだけ合格になる。
- `// biome-ignore` で重要な規則（`lint/plugin`、`noProcessEnv`）を止めると、CIが失敗する。例外が要るときは `biome.json` に書く。
- パッケージを増やしたときや、`.github/ai-protected-paths` に書かれたファイルの名前を変えたときは、一覧も直す。古い名前のままだと守られない。
- 見本のメモ機能は、最初の機能を作ったら消す。`e2e/render.spec.ts` もメモを使っているので、手元で自分の機能に合わせて直す。

画面のページは `apps/web/src/routes/` にファイルを置いて増やす。`routeTree.gen.ts` は起動中かビルド時に自動で作られるので、手で直さずにコミットする。

テストは、開発用と同じPostgreSQLに一時的なデータベースを作って動く。開発用のデータには触れない。APIかDBを変えて資料を更新し忘れると、`pnpm test` が失敗する。

## 自動実装

共通ハーネスの自動実装で、AIが動かすコマンドと、人が気を付けること。

- 手元と同じイメージのコンテナ（`.github/ai-compose.yaml` の `box`）の中で、同じ `pnpm` のコマンドをそのまま動かす。依存パッケージは入れてあり、DBも起動している。`pnpm test` も `pnpm test:e2e` も、準備なしで動く。
- 環境変数を足すか、開発用の値を変えるときは、`.ai-env.json` に書き、`pnpm env:check` で確かめる（[書き方](docs/environment.md#自動実装で使う)）。

## 画面をSPAかSSRで動かす

SPAで動かす。本番のコンテナは `spa` の1つで、APIが画面のファイルも返す。SSRに変えるときは、ひな形の `create-app` に `ssr` を指定して別のアプリを作り、見比べて直す。

`pnpm test:e2e` は、CIと同じく、本番用のイメージと空のDBに対して動かす。起動している間は、http://127.0.0.1:8080 で画面も開ける。

```sh
docker compose -f e2e/compose.spa.yaml up --build -d --wait
docker compose exec -e E2E_URL=http://host.docker.internal:8080 web pnpm test:e2e --project=spa
docker compose -f e2e/compose.spa.yaml down
```

SSRに切り替えても動くように、SPAのうちから次を守る。

- **`window` や `localStorage` は、`useEffect` か操作への反応の中で使う。** 部品の本体と `loader` は、サーバーでも動く。
- **APIは `apps/web/src/api.ts` を通して呼ぶ。** サーバーとブラウザで接続先が違うため。
- **ファイルの一番外側に、書き換えられる値を置かない。** サーバーでは全員のアクセスで共有される。APIも同じ。Lintが検出するが、関数の呼び出しで作った値などは見逃す。
- **フォームは、Reactが動き出すまで無効にする**（見本の `useHydrated`）。

### ログイン情報は画面用サーバーに渡さない

他人の情報が混ざらないように、`apps/web/src/server.ts` がCookieなどを捨てる。SSRで作るのは誰が見ても同じ内容だけで、個人の内容はブラウザがAPIから直接読む。

- ログイン後のページは、親のルートに `ssr: false` を書いてまとめる。子のルートに引き継がれる。
- URLに個人用の鍵を入れない。この仕組みをすり抜ける。
- 個人の内容を最初のHTMLに入れる必要があるアプリでは、設計のときにこの既定を見直す。

### 日時

保存とAPIの受け渡しは、UTCのように時点が一意に決まる形にする。表示は、実行環境の設定に任せず、日時の意味で決めたタイムゾーンを書く。

| 日時の意味 | 使うタイムゾーン |
|---|---|
| 国内向けの日時（既定） | `Asia/Tokyo` |
| 店舗の予約など、場所に結び付く日時 | その場所 |
| 海外の利用者もいるサービスの日時 | 利用者の設定。なければブラウザの時間を、ブラウザだけで表示する |
| 誕生日など、時刻のない日付 | 変換しない |

「今日」や締め切りの判定、日別の集計は、APIが業務のタイムゾーンで行う。
