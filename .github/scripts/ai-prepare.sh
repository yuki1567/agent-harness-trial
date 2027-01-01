#!/bin/bash
set -euo pipefail

stop() { echo "reason=$1" >> "$GITHUB_OUTPUT"; echo "$1" >&2; exit 1; }
api="repos/$GITHUB_REPOSITORY"
reviews=${REVIEW_FIXES:-0}
checks=${CHECK_FIXES:-0}
REQUEST=${REQUEST:-}
asked=
[[ $reviews =~ ^[0-2]$ && $checks =~ ^[0-3]$ ]] || stop '修正の回数の指定が正しくありません'
if [ "$MODE" = review ]; then
  [ "$reviews" -lt 2 ] || stop 'レビューの指摘の修正は上限（2回）に達しています'
  reviews=$((reviews + 1))
  TITLE=$(gh api "$api/issues/$ISSUE" --jq .title)
  BODY=$(gh api "$api/issues/$ISSUE" --jq .body)
  if [ -n "$REQUEST" ]; then
    [[ $REQUEST =~ ^[0-9]+$ ]] || stop '依頼のコメントの指定が正しくありません'
    request=$(gh api "$api/issues/comments/$REQUEST" --jq .body)
    # 動作検証とレビューの担当にも、Issueの一部として読ませる
    BODY+=$'\n\n# 人からの依頼\n\nPRを見た人が、後から頼んだこと。\n\n'"${request#/ai-fix}"
    [ "$reviews" != 1 ] || asked=true
  fi
fi

gh api -X DELETE "$api/issues/$ISSUE/labels/ai-blocked" --silent 2>/dev/null || true

blockers=$(gh api --paginate "$api/issues/$ISSUE/dependencies/blocked_by" --jq '.[] | select(.state == "open") | .html_url')
[ -z "$blockers" ] || stop "先に終わらせるIssueが残っています: ${blockers//$'\n'/ }"

refs=$(gh api --paginate "$api/git/matching-refs/heads/feature/$ISSUE" --jq '.[] | "\(.object.sha) \(.ref)"')
refs=$(grep -E "^[0-9a-f]+ refs/heads/feature/$ISSUE(-|$)" <<<"$refs" || true)
case $(grep -c . <<<"$refs" || true) in
  0)
    [ "$MODE" = new ] || stop "作業ブランチ（feature/${ISSUE}…）が見つかりません"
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

pr=$(gh pr list --repo "$GITHUB_REPOSITORY" --head "$branch" --state open --json url,isDraft,isCrossRepository --jq '.[] | select(.isCrossRepository | not) | "\(.isDraft) \(.url)"')
if [ "$MODE" = new ]; then
  [ -z "$pr" ] || stop "このブランチのPRが既にあります: ${pr#* }"
else
  [ -n "$pr" ] || stop "このブランチのPRが見つかりません"
  [ "${pr%% *}" = true ] || stop "PRがReadyのため、自動では修正しません: ${pr#* }"
fi

end=$(openssl rand -hex 16)
{
  printf 'branch=%s\nbase=%s\npr=%s\nissue=%s\ntitle=%s\n' "$branch" "$base" "${pr#* }" "$ISSUE" "$TITLE"
  printf 'request=%s\nasked=%s\n' "$REQUEST" "$asked"
  printf 'mode=%s\nreview_fixes=%s\ncheck_fixes=%s\ncheck_fix_limit=%s\n' "$MODE" "$reviews" "$checks" "$((3 - checks))"
  printf 'body<<%s\n%s\n%s\n' "$end" "$BODY" "$end"
} >> "$GITHUB_OUTPUT"
