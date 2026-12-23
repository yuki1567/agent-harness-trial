#!/bin/bash
set -euo pipefail

for file in "$@"; do
  [ -s "$file" ] || continue
  time=$(jq -r '
    last(.[] | select(.type == "rate_limit_event")).rate_limit_info | select(.status == "rejected")
    | if .resetsAt then .resetsAt + 9 * 3600 | strftime("%m月%d日 %H:%M（日本時間）に回復します。") else "回復する時刻は分かりません。" end
  ' "$file" 2>/dev/null) || continue
  [ -n "$time" ] || continue
  message="使用量の上限に達したため、止めました。${time}回復した後に、実行ログの画面で「Re-run jobs」の「Re-run failed jobs」を押すと、止まったジョブからやり直します。"
  echo "limit=$message" >> "$GITHUB_OUTPUT"
  echo "$message"
  break
done
