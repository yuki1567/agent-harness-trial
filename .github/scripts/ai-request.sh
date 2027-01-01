#!/bin/bash
# PRのコメントの依頼を受け付けるか決める。受け付けるときだけ、Issueの番号を出力する
set -euo pipefail

[[ $BODY =~ ^/ai-fix([[:space:]]|$) ]] || exit 0
# 公開リポジトリでは、誰でもコメントできる
permission=$(gh api "repos/$GH_REPO/collaborators/$AUTHOR/permission" --jq .permission)
[[ $permission =~ ^(admin|write)$ ]] || { echo "$AUTHOR には書き込みの権限がないため、何もしません"; exit 0; }

refuse() { gh pr comment "$PR" --body "$1"; exit 0; }
[[ ${BODY#/ai-fix} =~ [^[:space:]] ]] || refuse '直してほしいことを、`/ai-fix` に続けて同じコメントに書いてください。'
read -r state draft fork branch < <(gh pr view "$PR" --json state,isDraft,isCrossRepository,headRefName --jq '"\(.state) \(.isDraft) \(.isCrossRepository) \(.headRefName)"')
[[ $state = OPEN && $fork = false && $branch =~ ^feature/([0-9]+)(-|$) ]] || refuse '`/ai-fix` は、自動実装で作った、開いているPRだけで使えます。'
issue=${BASH_REMATCH[1]}
# 同時に動かすと、依頼が取り消されるか、直す前にReadyになる
running=$(gh run list --workflow ai-implementation.yml --limit 50 --json displayTitle,status --jq "[.[] | select(.displayTitle == \"AI implementation #$issue\" and .status != \"completed\")] | length")
[ "$running" = 0 ] || refuse 'このIssueの自動実装が動いているため、受け付けませんでした。終わってから、もう一度コメントしてください。'

printf 'issue=%s\ndraft=%s\n' "$issue" "$draft" >> "$GITHUB_OUTPUT"
