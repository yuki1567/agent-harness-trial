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
jq -nr --arg mode "$MODE" --argjson i "$implemented" --argjson c "$checked" --argjson f "$fixed" '
  def item: gsub("\n"; "\n  ");
  def text: map(select(. != null and . != "")) | join("\n\n");
  [
    ["変更概要", [$i.summary]],
    ["人間の判断が必要な事項", [$i.decisions, $c.decisions]],
    ["動作検証", ["完了条件\($c.conditions.total)件中\($c.conditions.verified)件を確認。詳細はArtifacts"]],
    ["変更内容", [$i.changes]],
    ["実装方針・判断理由", [$i.rationale]],
    ["仕様・設計書の不明点", [$c.unclear]],
    ["AIが独自に判断した事項", [$i.choices]],
    ["要件・設計との差異", [$i.gaps, $c.gaps]],
    ["影響範囲・注意事項", [$i.impact]],
    ["残存リスク", ($c.defects | map("- 直っていない不具合：\(.steps | item)\n\n  期待した結果：\(.expected | item)\n\n  実際の結果：\(.actual | item)"))
      + (if $c.defects == [] then [] else [$f[-1].unresolved] end) + [$c.risks]]
  ]
  | map([.[0], (.[1] | text)])
  # 修正のコメントでは、書くことがない項目を省く
  | map(select($mode == "new" or .[1] != "") | "## \(.[0])\n\n\(if .[1] == "" then "なし" else .[1] end)")
  | join("\n\n")
' > "$out/pr.md"
jq -nr --argjson c "$checked" --argjson f "$fixed" '
  "## 確かめた結果\n\n\($c.results)",
  if $f == [] then empty else "\n## 動作検証の後の修正\n\n\($f | map(.changes) | join("\n\n"))" end
' > "$out/verification.md"
# リンクをたどると、ほかのファイルを公開させられる
env=$GITHUB_WORKSPACE/.ai-env.json
if [ -f "$env" ] && [ ! -L "$env" ]; then
  jq -e . "$env" > "$out/env.json" 2>/dev/null || stop '`.ai-env.json` がJSONではありません'
  # JSONのままだと、記号の変換や、名前と値が離れていることで、検査が見逃す
  scan < <(jq -r '.. | strings, (objects | .name as $name | .[] | strings | "\($name) = \"\(.)\"")' "$out/env.json")
  printf '\n## 追加・更新する環境変数\n\n```json\n%s\n```\n' "$(cat "$out/env.json")" >> "$out/pr.md"
fi
scan < "$out/pr.md"
scan < "$out/verification.md"

echo "refs/heads/$BRANCH $head refs/heads/$BRANCH $BASE" | bash .githooks/pre-push origin '' ||
  stop '変更が機密情報検査に合格しなかったか、検査を実行できませんでした。詳しくは実行ログに表示しています'
bash .github/scripts/ai-captures.sh "$GITHUB_WORKSPACE/.ai-captures" "$out/captures"
git bundle create "$out/change.bundle" "$BASE..refs/ai/result"
