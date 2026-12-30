# 環境変数

APIと画面の環境変数は、AWS SSM Parameter Storeで管理する。`.env` は作らず、`compose.yaml` にも書かない。どの環境でも同じ値はコードに、テスト用のダミー値はテストの設定に書く。

| 場面 | 値を渡すもの |
|---|---|
| 手元 | `scripts/env-provider.mts`（`docker compose up` が呼び、AWS CLIで取った値をコンテナに渡す） |
| AWSの値が要るCIのジョブ | `scripts/with-env.mts`（AWS CLIで取り、起動するコマンドにだけ渡す） |
| 本番 | ECSのタスク定義の `secrets` |
| テスト、自動実装のAI、通常のCI | 渡さない。AWSにつながずに動く |

SSMでの名前は `/<アプリ>/<環境>/<サービス>/<変数名>`。アプリは `package.json` の `name`、環境は `development`、`test`、`worktree`、`production`。秘密の値はSecureStringにする。

## 変数を足す

例：APIに `SESSION_SECRET` を足す。

1. `apps/api/src/env.ts` の `serverEnv` に、型と条件を足す。コードからは `process.env` ではなく、検証済みの `env` を使う。
2. `env.json` の `api` に `"SESSION_SECRET"` を足す。
3. 使う環境のSSMに登録する。`production` はAWSの画面で、ほかは手元からも登録できる。次のようにすると、値が画面にもコマンドの履歴にも残らない。

   ```sh
   printf '値: '; read -rs value; echo
   printf %s "$value" | aws ssm put-parameter --profile <アプリ>-dev --type SecureString \
     --name /<アプリ>/development/api/SESSION_SECRET --value file:///dev/stdin; unset value
   ```

   値を変えるときは `--overwrite` を付ける。消すときは `aws ssm delete-parameter --profile <アプリ>-dev --name <名前>` を使う。
4. 本番のタスク定義の `secrets` に足す。

SSMに値がなければ `docker compose up` が失敗する。不正な値なら、APIが変数名だけを表示して起動に失敗する。

`env.json` の `api` の値は `api` と `migrate` に、`web` の値は `web` にだけ渡る。**`web` には秘密の値を置かない。** Lintやテストを動かすコンテナでもあるため。

## 手元で使う

Docker Compose 5.6.0以降、Node.js 26、AWS CLIが必要。先に[AWSの準備](#awsの準備)をする。

```sh
aws sso login --profile <アプリ>-dev
docker compose up -d
```

- 一番上のフォルダで実行する。下のフォルダからだと、スクリプトが見つからずに止まる。
- AWSの認証情報はコンテナに渡らない。AWSへのログインが要るのは `up` のときだけで、`exec` や `restart` には要らない。
- プロファイルは `<アプリ>-dev` を使う。別の名前にするなら `AWS_PROFILE` で指定する。
- 値を変えたときも、同じコマンドで起動し直す。
- ワークツリーでは、SSMの `worktree` に登録した値を使い、画面のポートを変える。DBはフォルダごとに分かれる。

  ```sh
  APP_ENV=worktree WEB_PORT=5174 docker compose up -d
  ```

## AWSの準備

SSOの利用者 `Development` に、手元用の値だけを読み書きできる許可セット `<アプリ>-dev` を付ける。ひな形で次を実行し、表示されたコマンドをCloudShellに貼ると、許可セットの作成と割り当て、次の値の登録が済む。何度貼ってもよい。

```sh
node scripts/create-app.mts --aws <アプリ>
```

| 名前（`worktree` も同じ） | 値 |
|---|---|
| `/<アプリ>/development/api/DATABASE_URL` | `postgres://app@db:5432/app` |
| `/<アプリ>/development/web/API_URL` | `http://api:3000` |

パソコンのプロファイル `<アプリ>-dev` は、`create-app` が作る。別のパソコンやひな形自体では、`aws configure sso --profile <アプリ>-dev` で作る。

## 自動実装で使う

自動実装のAIは、AWSの権限を持たない。足すか変える環境変数を `.ai-env.json` に書き、PRを作った後に、別のジョブが `scripts/apply-env.mts` で `development` に反映する。結果はPRにコメントされる。反映すると、PRをマージする前に、次に手元で `docker compose up` したときから効く。

```json
[
  { "service": "api", "name": "SESSION_SECRET", "kind": "random" },
  { "service": "api", "name": "MAIL_FROM", "kind": "value", "value": "noreply@example.com" },
  { "service": "api", "name": "MAIL_API_KEY", "kind": "manual", "note": "メールサービスの管理画面で発行する" }
]
```

| `kind` | 使う場面 | 反映の動き |
|---|---|---|
| `value` | 秘密ではない値 | 追加するか、今の値を置き換える。値はPRにも載る |
| `random` | 自分で決めてよい秘密の値 | ランダムな値を作る。登録済みなら変えない |
| `manual` | 外部のサービスが発行する秘密の値 | 登録しない。`note` に取り方を書き、人が[手元から登録する](#変数を足す) |

- コードと `env.json` も、[変数を足す](#変数を足す)の1と2のとおりに変える。`env.json` に足したのに一覧に書き忘れると、反映のジョブが失敗する。
- `worktree` には反映されない。ワークツリーで動かす前に、足した変数を[手元から登録する](#変数を足す)。
- 前の値は、SSMの履歴に残る。AIは、値の削除と、`worktree` と本番の値の変更はできない。

準備は、GitHubにリポジトリを作った後に行う。

1. ひな形で次を実行し、表示されたコマンドをCloudShellに貼る。権限と `test` の値ができる。

   ```sh
   node scripts/create-app.mts --aws <アプリ> --repo <所有者>/<リポジトリ>
   ```

2. 最後に表示されるロールと、リージョンを、GitHubに登録する。

   ```sh
   gh secret set AI_AWS_ROLE
   gh variable set AI_AWS_REGION
   ```

## CIで使う

AWSの値が要るジョブにだけ、`id-token: write` と次の手順を足す。長期のアクセスキーは登録しない。

```yaml
- uses: aws-actions/configure-aws-credentials@<最新の安定版のSHA>
  with:
    role-to-assume: <testの値だけを読めるロール>
    aws-region: <リージョン>
- run: node scripts/with-env.mts test api -- <コマンド>
```

ロールの信頼ポリシーでは、`sub` をこのリポジトリと、GitHubのenvironmentかブランチに絞る。2026年7月15日より後に作ったリポジトリでは、`sub` にIDが入る（[GitHubの資料](https://docs.github.com/en/actions/reference/security/oidc#immutable-subject-claims)）。

外部からのPRで動くジョブには渡さない。デプロイのジョブにも、本番の値を読む権限は付けない。値を読むのはECSだけ。

## 本番

イメージは `Dockerfile` から作る。ビルドに秘密の値は要らない。

```sh
docker build --target spa .
```

| 形 | `--target` | 渡す環境変数 | 届けるURL |
|---|---|---|---|
| SPA | `spa` | `DATABASE_URL` とAPIの値 | すべて |

どれも3000番のポートで動く。JSの圧縮はしないので、CDNで行う。

秘密の値は、タスク定義の `secrets` で渡す。

```json
"secrets": [
  {
    "name": "SESSION_SECRET",
    "valueFrom": "arn:aws:ssm:<リージョン>:<アカウント>:parameter/<アプリ>/production/api/SESSION_SECRET"
  }
]
```

- 権限はタスク実行ロールに付ける。アプリが使うタスクロールには付けない。
- SSMの値を変えても、動いているコンテナには反映されない。`aws ecs update-service --cluster <名前> --service <名前> --force-new-deployment` で入れ替える。
- DBのマイグレーションは、同じイメージのコマンドを `node apps/api/src/db/migrate.ts` に変えたECSタスクで行う。`DATABASE_URL` だけを渡せばよい。
- 画面のファイルに入れた値は、誰でも見られる。公開してよい値だけを、ビルドに埋め込まず、`/config.json` のような配信時に差し替えるファイルで渡す。今は同じ場所の `/api` を使うため、設定はない。

## IAMの権限

手元の利用者には、`development`、`test`、`worktree` の値を読み書きする権限だけを付ける。

```json
{
  "Effect": "Allow",
  "Action": ["ssm:GetParameter", "ssm:GetParameters", "ssm:PutParameter", "ssm:DeleteParameter"],
  "Resource": [
    "arn:aws:ssm:<リージョン>:<アカウント>:parameter/<アプリ>/development/*",
    "arn:aws:ssm:<リージョン>:<アカウント>:parameter/<アプリ>/test/*",
    "arn:aws:ssm:<リージョン>:<アカウント>:parameter/<アプリ>/worktree/*"
  ]
}
```

CIと本番には、使う環境とサービスの `ssm:GetParameters` だけを付ける（例：`parameter/<アプリ>/production/api/*`）。

- `ssm:GetParametersByPath` は許可しない。上の階層を指定すると、その下をすべて読めるため。
- 暗号化に独自のKMSの鍵を使うなら、その鍵の `kms:Decrypt`（登録するなら `kms:Encrypt` も）が要る。
- **手元で使うSSOの利用者には、本番を読める権限セットを割り当てない。** AIエージェントは、手元の利用者と同じ権限で動く。プロファイルを分けるだけでは防げないため、本番のAWSアカウントを分けるのがよい。
- AIエージェントは、開発用の値を読み書きできる。同じ利用者に付けたほかのアプリの許可セットも、プロファイルを指定すれば使える。`development`、`test`、`worktree` には、漏れても作り直せる値だけを置く。
