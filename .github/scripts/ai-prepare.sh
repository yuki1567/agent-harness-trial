#!/bin/bash
set -euo pipefail

stop() { echo "reason=$1" >> "$GITHUB_OUTPUT"; echo "$1" >&2; exit 1; }
api="repos/$GITHUB_REPOSITORY"

gh api -X DELETE "$api/issues/$ISSUE/labels/ai-blocked" --silent 2>/dev/null || true

blockers=$(gh api --paginate "$api/issues/$ISSUE/dependencies/blocked_by" --jq '.[] | select(.state == "open") | .html_url')
[ -z "$blockers" ] || stop "先に終わらせるIssueが残っています: ${blockers//$'\n'/ }"

refs=$(gh api --paginate "$api/git/matching-refs/heads/feature/$ISSUE" --jq '.[] | "\(.object.sha) \(.ref)"')
refs=$(grep -E "^[0-9a-f]+ refs/heads/feature/$ISSUE(-|$)" <<<"$refs" || true)
case $(grep -c . <<<"$refs" || true) in
  0)
    ! grep -qE '^## 設計書[[:space:]]*$' <<<"$BODY" || stop "設計書をpushした作業ブランチ（feature/$ISSUE-…）が見つかりません"
    branch=feature/$ISSUE
    base=$(git rev-parse HEAD)
    ;;
  1)
    branch=${refs#* refs/heads/}
    base=${refs%% *}
    ;;
  *) stop "作業ブランチ（feature/$ISSUE-…）が複数あります" ;;
esac

pr=$(gh pr list --repo "$GITHUB_REPOSITORY" --head "$branch" --state open --json url,isCrossRepository --jq '.[] | select(.isCrossRepository | not) | .url')
[ -z "$pr" ] || stop "このブランチのPRが既にあります: $pr"

printf 'branch=%s\nbase=%s\n' "$branch" "$base" >> "$GITHUB_OUTPUT"
