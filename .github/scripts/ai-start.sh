#!/bin/bash
# AIのコマンドを動かすコンテナを起動し、Claude本体の通信先を絞る。
# AIが変えたDockerの設定をホストで動かさないように、mainの複製で実行する
set -euo pipefail

stop() { echo "reason=$1" >> "$GITHUB_OUTPUT"; echo "$1" >&2; exit 1; }
project=.github/ai-compose.yaml
[ -f "$project" ] || stop "$project がありません。共通ハーネスのREADMEの「自動実装」に従って作ってください"

list=.github/ai-allowed-domains
domains=$([ ! -f "$list" ] || sed -E 's/[[:space:]]//g; /^(#|$)/d; s/^\*\././' "$list")
! grep -qvE '^\.?[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$' <<<"${domains:-none.invalid}" || stop "$list に、ドメインでない行があります"
AI_DOMAINS=$(tr '\n' ' ' <<<"${domains:-none.invalid}")
AI_USER="$(id -u):$(id -g)"
# 導入先が用意した処理で、テスト用の値を取る。認証情報のファイルは、この処理にだけ渡して消す
AI_TEST_ENV=
if [ -f .github/ai-test-env.sh ]; then
  AI_TEST_ENV=$(bash .github/ai-test-env.sh "${LOGIN_FILE:-}") || stop 'テスト用の環境変数を取得できませんでした。実行ログで理由を確かめてください'
fi
[ -z "${LOGIN_FILE:-}" ] || rm "$LOGIN_FILE"
export AI_DOMAINS AI_USER AI_TEST_ENV

files=(-f "$project" -f .github/scripts/ai-box.yaml)
[ ! -f compose.yaml ] || files=(-f compose.yaml "${files[@]}")
compose=(docker compose -p ai --project-directory "$PWD" "${files[@]}")
"${compose[@]}" up -d --quiet-pull ai-egress ai-claude-egress
"${compose[@]}" up -d --quiet-pull --quiet-build box || { "${compose[@]}" logs --tail 40; stop '作業用のコンテナを起動できませんでした'; }

docker exec ai-box sh -c 'command -v git bash timeout' >/dev/null || stop '作業用のコンテナに、git、bash、timeoutのどれかがありません'
# 導入先の設定で別のネットワークにつながると、通信を絞れない
for network in $(docker inspect ai-box --format '{{range $name, $_ := .NetworkSettings.Networks}}{{$name}} {{end}}'); do
  [ "$(docker network inspect "$network" --format '{{.Internal}} {{index .Options "com.docker.network.bridge.gateway_mode_ipv4"}}')" = 'true isolated' ] ||
    stop '作業用のコンテナが、隔離されていないネットワークにつながっています'
done

# このグループで動かしたプログラムは、中継のほかにつながらない
sudo groupadd ai-claude
for command in iptables ip6tables; do
  sudo "$command" -I OUTPUT -m owner --gid-owner ai-claude -j REJECT
done
sudo iptables -I OUTPUT -o lo -p tcp -d 127.0.0.1 --dport 3128 -m owner --gid-owner ai-claude -j ACCEPT
