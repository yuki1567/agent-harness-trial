#!/bin/bash
set -euo pipefail

dir=$1
check=$dir/check.json
fix_schema='{"type":"object","properties":{"changes":{"type":"string","description":"直した内容（Markdown）"},"unverified":{"type":"string","description":"直せなかった不具合と、確認できなかったことだけ（Markdown）。なければ空文字"}},"required":["changes","unverified"]}'
check_schema='{"type":"object","properties":{"results":{"type":"string","description":"項目ごとの期待した結果と実際の結果、追加したテスト（Markdown）"},"defects":{"type":"array","description":"見つかった不具合。なければ空の配列","items":{"type":"object","properties":{"steps":{"type":"string","description":"再現手順"},"expected":{"type":"string","description":"期待した結果"},"actual":{"type":"string","description":"実際の結果"}},"required":["steps","expected","actual"]}},"unverified":{"type":"string","description":"確かめられなかった項目と、仕様から期待する結果が決まらなかった点だけ（Markdown）。実装の動きの説明は書かない。なければ空文字"}},"required":["results","defects","unverified"]}'

result() { jq -er "last(.[] | select(.type == \"result\")) | $2" "$1"; }
# --verbose を付けると、公式のActionと同じ形（メッセージの配列）になる
ask() {
  local file=$1; shift
  (cd "$GITHUB_WORKSPACE" && claude -p --strict-mcp-config --settings "$SETTINGS" --permission-mode dontAsk --output-format json --verbose "$@") > "$file.tmp"
  mv "$file.tmp" "$file"
}

session=$SESSION
for ((i = 1; i <= LIMIT; i++)); do
  defects=$(result "$check" '.structured_output.defects | arrays')
  [ "$defects" != '[]' ] || break
  model=opus
  [ "$i" != 1 ] || [ "$CHECK_FIXES" != 0 ] || model=sonnet
  ask "$dir/fix-$i.json" --model "$model" --json-schema "$fix_schema" <<<"次のIssueの実装を、別の担当が動作検証し、不具合を見つけました。原因を調べて直してください。

- 期待する結果は、IssueとIssueの設計書から決めたもの。テストの期待値を変えて合わせない。
- 期待する結果がIssueや設計書と合わないと考えたら、直さずに理由を報告する。
- 直したら、変更が影響する範囲のLint、型チェック、テストを実行し、コミットする。pushはしない。
- 共通ハーネス、\`.github/\`、Claudeへの指示や設定のファイル、\`.github/ai-protected-paths\` に書かれたファイルは変えない。
- 報告は短くまとめる。報告は公開されるPRにそのまま載る。秘密の値を書かない。

# Issue #${ISSUE}: ${TITLE}

${BODY}

# 見つかった不具合

${defects}"
  result "$dir/fix-$i.json" '.structured_output.changes | strings' >/dev/null
  # 直した後に確かめ直せなかったとき、直す前の結果で報告しないようにする
  rm -rf "$check" "$GITHUB_WORKSPACE/.ai-captures"
  ask "$check" --model sonnet --resume "$session" --json-schema "$check_schema" <<<'見つかった不具合を、別の担当が直してコミットしました。決めた項目をもう一度すべて確かめ、改めて報告してください。前に撮った画面は消したので、撮り直してください。進め方の決まりは前と同じです。'
  session=$(result "$check" '.session_id')
done
