#!/bin/bash
# pushする差分と同じ検査に通すため、文章を新規ファイルの差分に変えて渡す
set -euo pipefail

BETTERLEAKS_CONFIG_TOML=$(cat .security/betterleaks.toml)
export BETTERLEAKS_CONFIG_TOML
diff=$(git diff --no-index --no-ext-diff --no-color --src-prefix=a/ --dst-prefix=b/ /dev/null "$1") || [ $? = 1 ]
docker compose -f .security/compose.yaml run --rm -T --no-deps --pull never secret-scan <<<"$diff" >/dev/null
