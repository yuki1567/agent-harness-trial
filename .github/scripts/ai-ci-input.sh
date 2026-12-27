#!/bin/bash
set -euo pipefail

file=$1
api=repos/$GITHUB_REPOSITORY
failed=$(gh pr checks "$PR" --required --json name,bucket,link 2>/dev/null | jq -c '[.[] | select(.bucket | IN("fail", "cancel"))]' || echo '[]')
{
  echo '# 失敗したチェック'
  echo
  jq -r '.[] | "- \(.name)"' <<<"$failed"
} > "$file"
# 必須のチェックがほかのジョブの結果をまとめるだけの場合に備え、同じ実行で失敗したジョブをすべて渡す
jobs=$(for run in $(jq -r '[.[].link // "" | capture("/runs/(?<id>[0-9]+)/").id] | unique[]' <<<"$failed"); do
  gh run view "$run" --repo "$GITHUB_REPOSITORY" --json jobs \
    --jq '.jobs[] | select(.conclusion | IN("failure", "cancelled", "timed_out")) | "\(.databaseId) \(.name)"' 2>/dev/null ||
    jq -r --arg run "$run" '.[] | .name as $name | .link // "" | capture("/runs/\($run)/job/(?<id>[0-9]+)") | "\(.id) \($name)"' <<<"$failed"
done)
while read -r job name; do
  [ -n "$job" ] || continue
  log=$(gh run view --repo "$GITHUB_REPOSITORY" --job "$job" --log-failed 2>/dev/null </dev/null | tail -n 200) || log=''
  if [ -z "$log" ]; then
    printf '\n# ログ（%s）\n\n取得できませんでした。\n' "$name"
  elif bash .github/scripts/ai-scan-text.sh <<<"$log" >/dev/null 2>&1; then
    printf '\n# ログの末尾（%s）\n\n```\n%s\n```\n' "$name" "$log"
  else
    printf '\n# ログ（%s）\n\n機密情報検査に合格しなかったため、載せていません。\n' "$name"
  fi
done <<<"$jobs" >> "$file"
{
  printf '\n# このPRの過去のCIの失敗と修正\n\n'
  gh api --paginate "$api/issues/${PR##*/}/comments" \
    --jq '.[] | select(.user.login == "github-actions[bot]" and (.body | startswith("## CIの失敗") or startswith("## AIによる修正（CIの失敗"))) | "\(.body)\n\n---\n"'
} >> "$file"
