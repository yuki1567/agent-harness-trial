#!/bin/bash
set -euo pipefail

in=$1
stop() { echo "reason=$1" >> "$GITHUB_OUTPUT"; echo "$1" >&2; exit 1; }

git fetch --no-tags "$in/change.bundle" HEAD:refs/ai/result
git merge-base --is-ancestor "$BASE" refs/ai/result || stop '作業ブランチの続きではない変更のため公開しませんでした'

protected=$(git diff --name-only --no-renames "$BASE" refs/ai/result -- \
  ':(icase,glob)**/.claude/**' ':(icase,glob)**/CLAUDE.md' ':(icase,glob)**/CLAUDE.local.md' ':(icase,glob)**/.mcp.json' \
  ':(icase,glob).github/**' ':(icase,glob).githooks/**' ':(icase,glob).security/**')
if [ -n "$protected" ]; then
  echo "$protected" >&2
  stop '自動実装では変更できないファイルが含まれています。ファイル名は実行ログに表示しています'
fi

bash .github/scripts/ai-scan-text.sh "$in/pr.md" || stop '報告文が機密情報検査に合格しませんでした'
