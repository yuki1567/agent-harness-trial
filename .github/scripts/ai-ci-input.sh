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
for job in $(jq -r '.[].link // "" | capture("/job/(?<id>[0-9]+)").id // empty' <<<"$failed"); do
  log=$(gh run view --repo "$GITHUB_REPOSITORY" --job "$job" --log-failed 2>/dev/null | tail -n 200) || log=''
  if [ -z "$log" ]; then
    printf '\n# ログ（ジョブ %s）\n\n取得できませんでした。\n' "$job"
  elif bash .github/scripts/ai-scan-text.sh <<<"$log" >/dev/null 2>&1; then
    printf '\n# ログの末尾（ジョブ %s）\n\n```\n%s\n```\n' "$job" "$log"
  else
    printf '\n# ログ（ジョブ %s）\n\n機密情報検査に合格しなかったため、載せていません。\n' "$job"
  fi
done >> "$file"
{
  printf '\n# このPRの過去のCIの失敗と修正\n\n'
  gh api --paginate "$api/issues/${PR##*/}/comments" \
    --jq '.[] | select(.user.login == "github-actions[bot]" and (.body | startswith("## CIの失敗") or startswith("## AIによる修正（CIの失敗"))) | "\(.body)\n\n---\n"'
} >> "$file"
