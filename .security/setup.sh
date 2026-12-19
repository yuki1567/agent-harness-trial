#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
test -e .git || { echo 'Gitリポジトリのルートで実行してください' >&2; exit 1; }

old=$(git config --get core.hooksPath || true)
if [ -n "$old" ] && [ "$old" != .githooks ]; then echo "既存のhooksPath（${old}）があるため停止しました" >&2; exit 1; fi
for f in "$(git rev-parse --git-common-dir)"/hooks/*; do
  case "$f" in *.sample) continue ;; esac
  if [ -f "$f" ] && [ -x "$f" ]; then echo "既存のGitフック（$(basename "$f")）があるため停止しました" >&2; exit 1; fi
done

chmod +x .githooks/pre-push
git config --local core.hooksPath .githooks
docker compose -f .security/compose.yaml pull secret-scan
echo 'push時の機密情報検査を有効にしました'
