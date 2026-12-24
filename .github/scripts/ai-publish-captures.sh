#!/bin/bash
set -euo pipefail

dir=$(mktemp -d)
bash .github/scripts/ai-captures.sh "$1" "$dir/captures"
[ -d "$dir/captures" ] || exit 0

attach=()
for file in "$dir"/captures/*; do
  name=${file##*/}
  printf '## %s\n\n![%s](captures/%s)\n\n' "${name%.*}" "${name%.*}" "$name" >> "$dir/report.md"
  attach+=(--attach "$file")
done

publish() {
  bash .github/scripts/ai-scan-text.sh < "$dir/report.md" &&
    gh extension install github/gh-pr-artifact --pin v0.5.1 &&
    gh pr-artifact publish "$PR" --name 動作検証 --body-file "$dir/report.md" "${attach[@]}" > "$dir/result.tsv"
}
if publish; then
  gh pr comment "$PR" --body "動作検証で撮った画面を、[Artifactsタブの「動作検証」]($PR/artifacts/$(cut -f 2 "$dir/result.tsv"))に載せました。"
else
  gh pr comment "$PR" --body '動作検証で撮った画面を載せられませんでした。理由は実行ログにあります。'
fi
