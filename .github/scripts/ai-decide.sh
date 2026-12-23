#!/bin/bash
set -euo pipefail

out() { printf '%s=%s\n' "$1" "$2" >> "$GITHUB_OUTPUT"; }
stop() { out next stop; out reason "$1"; echo "$1"; exit 0; }

[ "$REVIEW_OUTCOME" = success ] || stop 'レビューの結果を載せられなかったため、自動修正を止めました。'
findings=$(jq -ce '.structured_output.findings | arrays' "$1" 2>/dev/null) || stop 'レビューの結果がないため、自動修正を止めました。'
[ "$DEFECTS" = false ] || stop '動作検証の不具合が直らなかったため、自動修正を止めました。'
count() { jq "[.[] | select($1)] | length" <<<"$findings"; }
uncertain=$(count '.confidence == "未確定" and (.severity | IN("Critical", "High"))')
[ "$uncertain" = 0 ] || stop "未確定のCritical・Highの指摘が${uncertain}件あるため、自動修正を止めました。内容を確かめてください。"
fix=$(count '(.confidence | IN("確認済み", "可能性が高い")) and (.severity | IN("Critical", "High", "Medium"))')
if [ "$fix" = 0 ]; then
  out next ready
elif [ "$REVIEW_FIXES" -lt 2 ]; then
  out next fix
else
  stop "直す指摘が${fix}件残っていますが、レビューの指摘の修正が上限（2回）に達したため、自動修正を止めました。"
fi
