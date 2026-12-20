#!/bin/bash
set -euo pipefail

out=$1
mkdir -p "$out"
stop() {
  end=$(openssl rand -hex 16)
  printf 'reason<<%s\n%s\n%s\n' "$end" "$1" "$end" >> "$GITHUB_OUTPUT"
  exit 1
}
scan() { bash .github/scripts/ai-scan-text.sh || stop '報告文が機密情報検査に合格しなかったか、検査を実行できませんでした'; }

blocked=$(jq -r .blocked <<<"$IMPLEMENTED")
if [ -n "$blocked" ]; then
  scan <<<"$blocked"
  stop "$blocked"
fi

git fetch --no-tags "$GITHUB_WORKSPACE" HEAD:refs/ai/result
head=$(git rev-parse refs/ai/result)
[ "$head" != "$BASE" ] || stop '変更がありませんでした'

jq -nr '
  def text: map(select(. != "")) | if . == [] then "なし" else join("\n\n") end;
  (env.IMPLEMENTED | fromjson) as $i | (env.CHECKED | fromjson) as $c
  | "## 変更内容\n\n\($i.changes)\n",
    "## 見つかった不具合\n\n\([$c.defects] | text)\n",
    "## 動作検証の結果\n\n\($c.results)\n",
    "## 確認できなかったこと\n\n\([$i.unverified, $c.unverified] | text)"
' > "$out/pr.md"
scan < "$out/pr.md"

echo "refs/heads/$BRANCH $head refs/heads/$BRANCH $BASE" | bash .githooks/pre-push origin '' ||
  stop '変更が機密情報検査に合格しなかったか、検査を実行できませんでした。詳しくは実行ログに表示しています'
git bundle create "$out/change.bundle" "$BASE..refs/ai/result"
