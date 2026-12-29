#!/bin/bash
# 動作検証の結果と、撮った画面を、PRのArtifactsに載せる
set -euo pipefail

in=$1
dir=$(mktemp -d)
bash .github/scripts/ai-captures.sh "$in/captures" "$dir/captures"

attach=()
# $1: 見出し、$2以降: 撮影のファイル
section() {
  local title=$1 file name; shift
  [ "$#" -gt 0 ] || return 0
  printf '\n## %s\n' "$title"
  for file in "$@"; do
    name=${file##*/}
    printf '\n### %s\n\n![%s](captures/%s)\n' "${name%.*}" "${name%.*}" "$name"
  done
}
pc=() phone=()
shopt -s nullglob
for file in "$dir"/captures/*; do
  case ${file##*/} in *-スマホ.*) phone+=("$file") ;; *) pc+=("$file") ;; esac
  attach+=(--attach "$file")
done
{
  cat "$in/verification.md"
  section PC ${pc[@]+"${pc[@]}"}
  section スマホ ${phone[@]+"${phone[@]}"}
} > "$dir/report.md"

publish() {
  bash .github/scripts/ai-scan-text.sh < "$dir/report.md" &&
    gh extension install github/gh-pr-artifact --pin v0.5.1 &&
    gh pr-artifact publish "$PR" --name 動作検証 --body-file "$dir/report.md" ${attach[@]+"${attach[@]}"} > "$dir/result.tsv"
}
if publish; then
  gh pr comment "$PR" --body "動作検証の結果を、[Artifactsタブの「動作検証」]($PR/artifacts/$(cut -f 2 "$dir/result.tsv"))に載せました。"
else
  { printf '動作検証の結果をArtifactsに載せられなかったため、ここに載せます。撮った画面は載せていません。理由は実行ログにあります。\n\n'; cat "$in/verification.md"; } > "$dir/comment.md"
  gh pr comment "$PR" --body-file "$dir/comment.md"
fi
