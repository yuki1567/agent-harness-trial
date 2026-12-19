#!/bin/bash
set -euo pipefail

out=$1
mkdir -p "$out"
stop() {
  end=$(openssl rand -hex 16)
  printf 'reason<<%s\n%s\n%s\n' "$end" "$1" "$end" >> "$GITHUB_OUTPUT"
  exit 1
}

result=$(jq -c 'last(.[] | select(.type == "result")).structured_output' "$EXECUTION_FILE")
field() { jq -r ".$1" <<<"$result"; }

{
  printf '## 変更内容\n\n%s\n\n' "$(field changes)"
  printf '## 完了条件の確認結果\n\n%s\n\n' "$(field verification)"
  printf '## 確認できなかったこと\n\n%s\n' "$(field unverified)"
  left=$(git -c core.quotePath=false status --porcelain)
  if [ -n "$left" ]; then printf '\nコミットされなかった変更があります。\n\n```text\n%s\n```\n' "$left"; fi
} > "$out/pr.md"
field blocked > "$out/blocked"

for file in "$out/pr.md" "$out/blocked"; do
  bash .github/scripts/ai-scan-text.sh "$file" || stop '報告文が機密情報検査に合格しませんでした'
done
blocked=$(cat "$out/blocked")
rm "$out/blocked"
[ -z "$blocked" ] || stop "$blocked"
[ "$(git rev-parse HEAD)" != "$BASE" ] || stop '変更がありませんでした'

echo "refs/heads/$BRANCH $(git rev-parse HEAD) refs/heads/$BRANCH $BASE" | bash .githooks/pre-push origin '' ||
  stop '変更が機密情報検査に合格しませんでした。場所は実行ログに表示しています'
git bundle create "$out/change.bundle" "$BASE..HEAD"
