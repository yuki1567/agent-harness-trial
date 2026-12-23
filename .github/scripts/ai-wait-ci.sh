#!/bin/bash
set -euo pipefail

out() { printf '%s=%s\n' "$1" "$2" >> "$GITHUB_OUTPUT"; }
# Draftの間に飛ばされたチェックが残っているため、Readyにした後に始まったものだけで判定する
ready=$(gh api --paginate "repos/$GITHUB_REPOSITORY/issues/${PR##*/}/timeline" --jq '.[] | select(.event == "ready_for_review") | .created_at' | tail -n 1)
[ -n "$ready" ]
while :; do
  checks=$(gh pr checks "$PR" --required --json name,bucket,startedAt 2>/dev/null || true)
  jq -e --arg t "$ready" 'length > 0 and all(.bucket != "pending" and .startedAt >= $t)' <<<"${checks:-[]}" >/dev/null 2>&1 && break
  sleep "${INTERVAL:-15}"
done
failed=$(jq -r '[.[] | select(.bucket | IN("fail", "cancel")) | .name] | join("、")' <<<"$checks")
if [ -z "$failed" ]; then
  out next done
elif [ "$CI_FIXES" -lt 2 ]; then
  out next fix
  out failed "$failed"
else
  out next stop
  out reason "CIの失敗（${failed}）が直らず、CIの失敗の修正が上限（2回）に達したため、自動修正を止めました。"
fi
