#!/bin/bash
set -euo pipefail

in=$1
stop() { echo "reason=$1" >> "$GITHUB_OUTPUT"; echo "$1" >&2; exit 1; }

git fetch --no-tags "$in/change.bundle" refs/ai/result:refs/ai/result

list=.github/ai-protected-paths
lines=''
if [ -e "$list" ] || [ -L "$list" ]; then
  lines=$(tr -d '\r' < "$list") || stop "$list を読み込めませんでした"
fi
project=()
while read -r path; do
  case $path in '' | '#'*) continue ;; esac
  path=${path%/}
  # 意図より狭い範囲しか守れない書き方を、守れているつもりで見逃さないように止める
  case "/$path/" in
    *//* | */./* | */../* | *['][*?{}\":!']* | *' #'* | *[[:cntrl:]]* | *$'\xef\xbb\xbf'* | *'　'*)
      echo "$path" >&2
      stop "$list の書き方が正しくありません。該当する行は実行ログに表示しています" ;;
  esac
  project+=(":(icase,literal)$path")
done <<<"$lines"

protected=$(git diff --no-renames --name-only "$BASE" refs/ai/result -- ${project[@]+"${project[@]}"} \
  ':(icase,glob)**/.claude' ':(icase,glob)**/.claude/**' ':(icase,glob)**/.mcp.json' \
  ':(icase,glob)**/CLAUDE.md' ':(icase,glob)**/CLAUDE.local.md' ':(icase,glob)**/AGENTS.md' \
  ':(icase,glob).github/**' ':(icase,glob).githooks/**' ':(icase,glob).security/**')
if [ -n "$protected" ]; then
  echo "$protected" >&2
  stop '自動実装では変更できないファイルが含まれています。ファイル名は実行ログに表示しています'
fi

for file in pr.md verification.md; do
  bash .github/scripts/ai-scan-text.sh < "$in/$file" || stop '報告文が機密情報検査に合格しなかったか、検査を実行できませんでした'
done
