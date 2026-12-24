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

report() { jq -ce 'last(.[] | select(.type == "result")).structured_output' "$1"; }

implemented=$(report "$IMPLEMENT_FILE")
blocked=$(jq -r .blocked <<<"$implemented")
if [ -n "$blocked" ]; then
  scan <<<"$blocked"
  stop "$blocked"
fi

git fetch --no-tags "$GITHUB_WORKSPACE" HEAD:refs/ai/result
head=$(git rev-parse refs/ai/result)
if [ "$head" = "$BASE" ]; then
  changes=$(jq -r .changes <<<"$implemented")
  scan <<<"$changes"
  stop "$(printf '変更がありませんでした。\n\n%s' "$changes")"
fi

checked=$(report "$CHECK_FILE")
shopt -s nullglob
fixed=$(for file in "$FIX_DIR"/fix-*.json; do report "$file"; done | jq -sc .)
{
  echo "defects=$(jq '.defects != []' <<<"$checked")"
  echo "check_fixes=$((CHECK_FIXES + $(jq length <<<"$fixed")))"
} >> "$GITHUB_OUTPUT"
jq -nr --argjson i "$implemented" --argjson c "$checked" --argjson f "$fixed" '
  def item: gsub("\n"; "\n  ");
  def text: map(select(. != "")) | if . == [] then "なし" else join("\n\n") end;
  "## 変更内容\n\n\($i.changes)\n",
  if $f == [] then empty else "## 動作検証の後の修正\n\n\($f | map(.changes) | join("\n\n"))\n" end,
  "## 見つかった不具合\n\n\($c.defects | map("- 再現手順：\(.steps | item)\n\n  期待した結果：\(.expected | item)\n\n  実際の結果：\(.actual | item)") | text)\n",
  "## 動作検証の結果\n\n\($c.results)\n",
  "## 確認できなかったこと\n\n\([$i.unverified, $c.unverified] + ($f | map(.unverified)) | text)"
' > "$out/pr.md"
scan < "$out/pr.md"

echo "refs/heads/$BRANCH $head refs/heads/$BRANCH $BASE" | bash .githooks/pre-push origin '' ||
  stop '変更が機密情報検査に合格しなかったか、検査を実行できませんでした。詳しくは実行ログに表示しています'
bash .github/scripts/ai-captures.sh "$GITHUB_WORKSPACE/.ai-captures" "$out/captures"
git bundle create "$out/change.bundle" "$BASE..refs/ai/result"
