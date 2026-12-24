#!/bin/bash
# 撮った画像と動画だけを、別の場所に写す
set -euo pipefail

from=$1
to=$2
n=0
# リンクをたどると、ほかのファイルを公開させられるため、普通のファイルだけにする
while IFS= read -r -d '' file; do
  name=${file##*/}
  case $(head -c 4 "$file" | od -An -tx1 | tr -d ' \n') in
    89504e47) type=png ;;
    1a45dfa3) type=webm ;;
    *) type= ;;
  esac
  if [ -z "$type" ] || [ "$(wc -c < "$file")" -gt 10000000 ] || [ "$n" -ge 50 ] || ! jq -en --arg n "$name" --arg t "$type" '$n | test("^[\\p{L}\\p{M}\\p{N}_-]+\\.\($t)$")' >/dev/null; then
    echo '::warning::載せられない撮影のファイルがありました（形式、名前、大きさ、件数のどれか）'
    continue
  fi
  mkdir -p "$to"
  cp "$file" "$to/$name"
  n=$((n + 1))
done < <([ ! -e "$from" ] || find "$from" -maxdepth 1 -type f -print0 | sort -z)
