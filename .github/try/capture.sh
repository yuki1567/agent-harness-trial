#!/bin/bash
# サンドボックスの中で、撮影とContext7の検索ができるかを1つずつ試す
out=$PWD/.try-out
rm -rf "$out" && mkdir -p "$out"
export TMPDIR=${TMPDIR:-/tmp} CTX7_TELEMETRY_DISABLED=1
bin=$TOOLS/node_modules/.bin
url=http://127.0.0.1:8765/

try() {
  local name=$1; shift
  if timeout 60 "$@" > "$out/$name.log" 2>&1; then echo "OK $name"; else echo "NG $name（終了コード $?）"; tail -n 8 "$out/$name.log"; fi
}
python3 -I -m http.server 8765 --bind 127.0.0.1 --directory .github/try/site > /dev/null 2>&1 &
server=$!
trap 'kill $server' EXIT
sleep 1
try script node .github/try/capture.mjs "$url" "$out"
grep '^許可していないサイト' "$out/script.log"
try context7 "$bin/ctx7" docs /vitest-dev/vitest "vi.useFakeTimers"
ls -l "$out" | awk '{print $5, $9}'
