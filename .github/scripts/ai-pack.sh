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

result=$(jq -c 'last(.[] | select(.type == "result")).structured_output' "$EXECUTION_FILE")
field() { jq -r ".$1" <<<"$result"; }

blocked=$(field blocked)
if [ -n "$blocked" ]; then
  scan <<<"$blocked"
  stop "$blocked"
fi

git fetch --no-tags "$GITHUB_WORKSPACE" HEAD:refs/ai/result
head=$(git rev-parse refs/ai/result)
[ "$head" != "$BASE" ] || stop '変更がありませんでした'

{
  printf '## 変更内容\n\n%s\n\n' "$(field changes)"
  printf '## 完了条件の確認結果\n\n%s\n\n' "$(field verification)"
  printf '## 確認できなかったこと\n\n%s\n' "$(field unverified)"
} > "$out/pr.md"
scan < "$out/pr.md"

echo "refs/heads/$BRANCH $head refs/heads/$BRANCH $BASE" | bash .githooks/pre-push origin '' ||
  stop '変更が機密情報検査に合格しなかったか、検査を実行できませんでした。詳しくは実行ログに表示しています'
git bundle create "$out/change.bundle" "$BASE..refs/ai/result"
