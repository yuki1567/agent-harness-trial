#!/bin/bash
# 検査の対象から外す書き方を見つける。例外が要るときは、ルートの biome.json に書く
set -euo pipefail

status=0
report() {
  [ -n "$2" ] || return 0
  printf '%s\n%s\n\n' "$1" "$2"
  status=1
}
search() { git -c core.quotePath=false "$@" || [ $? = 1 ]; }

files=$(git -c core.quotePath=false ls-files)
report 'ルート以外にBiomeの設定があります' "$(grep -iE '(^|/)\.?biome\.jsonc?$' <<<"$files" | grep -vx biome.json || true)"
report '検査の対象を減らすファイルがあります' "$(grep -E '(^|/)\.ignore$' <<<"$files" || true)"
report '.gitignore の対象なのにコミットされています' "$(git -c core.quotePath=false ls-files -ci --exclude-standard)"
report 'node_modules がコミットされています' "$(grep -E '(^|/)node_modules(/|$)' <<<"$files" || true)"
report '重要なLintの規則を止めています' "$(search grep -nE \
  'biome-ignore.*(lint([^/a-zA-Z]|$)|lint/style([^/a-zA-Z]|$)|lint/plugin|noProcessEnv)' -- apps packages)"
exit "$status"
