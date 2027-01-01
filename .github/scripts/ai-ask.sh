#!/bin/bash
# 使い方: ai-ask.sh <結果のファイル> [claudeの引数…] < 指示
# Claude本体はホストで動き、コマンドは作業用のコンテナの中だけで動かせる
set -euo pipefail

out=$1; shift
settings=$(jq -nc --arg root "$GITHUB_WORKSPACE" '{permissions: {
  allow: ["Edit(/\($root)/**)", "mcp__box", "mcp__context7"],
  deny: ["Edit(/\($root)/.github/**)"]
}}')
# 道具には、Claudeの環境変数を渡さない
mcp=$(jq -nc --arg path "$PATH" --arg file "$PWD/.github/scripts/ai-box.mjs" '{mcpServers: {
  box: {command: "env", args: ["-i", "PATH=\($path)", "node", $file]},
  context7: {type: "http", url: "https://mcp.context7.com/mcp"}
}}')
common='- 最初に、`CLAUDE.md` と `.claude/rules/` があれば読んで従う。
- コマンドは `mcp__box__run` で動かす。Readなどで開きたいファイルは、`/tmp` ではなく作業フォルダに置く。
- 環境変数の追加や、開発用の値の変更が要るときは、プロジェクトの決まりに従って `.ai-env.json` に書く。後の処理が反映するので、自分では反映しない。このファイルはGitに入れないのが正しい。コミットされていないことと、まだ反映されていないことは、不具合ではない。秘密の値は、どこにも書かない。
- 報告に、`decisions` のような結果の項目名を書かない。ほかの項目を指すときは、PRでの見出しで書く（choices：AIが独自に判断した事項、unclear：仕様・設計書の不明点、gaps：要件・設計との差異、defects・risks：残存リスク）。'

export HTTPS_PROXY=http://127.0.0.1:3128 HTTP_PROXY=http://127.0.0.1:3128 DISABLE_AUTOUPDATER=1
# Claude本体がホストで動かすgitに、AIが書き換えられる .git を読ませない
export GIT_DIR=/dev/null CLAUDE_CODE_DISABLE_GIT_INSTRUCTIONS=1
# 前の担当が動かしたままのサーバーで、確かめさせない
docker restart -t 0 ai-box >/dev/null
cd "$GITHUB_WORKSPACE"
status=0
# --verbose を付けると、メッセージの配列になる
sudo --preserve-env=CLAUDE_CODE_OAUTH_TOKEN,HOME,HTTPS_PROXY,HTTP_PROXY,DISABLE_AUTOUPDATER,GIT_DIR,CLAUDE_CODE_DISABLE_GIT_INSTRUCTIONS \
  setpriv --reuid "$(id -u)" --regid ai-claude --init-groups env PATH="$PATH" \
  claude -p --strict-mcp-config --mcp-config "$mcp" --restricted --tools Read,Grep,Glob,Edit,Write --settings "$settings" \
  --permission-mode dontAsk --append-system-prompt "$common" --output-format json --verbose "$@" > "$out.tmp" || status=$?
jq -c 'last(.[] | select(.type == "result")) | {subtype, is_error, num_turns, duration_ms, total_cost_usd}' "$out.tmp" || true
[ "$status" = 0 ]
jq -e 'last(.[] | select(.type == "result")).is_error == false' "$out.tmp" >/dev/null
mv "$out.tmp" "$out"
