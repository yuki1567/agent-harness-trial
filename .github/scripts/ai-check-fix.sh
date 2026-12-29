#!/bin/bash
set -euo pipefail

dir=$1
check=$dir/check.json
fix_schema='{"type":"object","properties":{"changes":{"type":"string","description":"直した内容（Markdown）"},"unresolved":{"type":"string","description":"直さなかった不具合と、その理由だけ。なければ空文字"}},"required":["changes","unresolved"]}'
check_schema='{"type":"object","properties":{"results":{"type":"string","description":"項目ごとの期待した結果と実際の結果、実行したコマンド、追加したテスト、仕様で決まっていない細かな点（Markdown）。PRとは別のページに載る"},"conditions":{"type":"object","description":"Issueの完了条件の数と、そのうち期待どおりに動くことを確かめた数","properties":{"total":{"type":"integer"},"verified":{"type":"integer"}},"required":["total","verified"]},"defects":{"type":"array","description":"見つかった不具合。なければ空の配列","items":{"type":"object","properties":{"steps":{"type":"string","description":"再現手順"},"expected":{"type":"string","description":"期待した結果"},"actual":{"type":"string","description":"実際の結果"}},"required":["steps","expected","actual"]}},"decisions":{"type":"string","description":"マージの前に人間の答えが要る問いだけ。詳しい内容は、ほかの項目を指す。なければ空文字"},"unclear":{"type":"string","description":"仕様や設計書で決まっておらず、期待する結果を決められなかった点のうち、普通に使っていて利用者が出会うものだけ。実際にどう動いたかも書く。資料の矛盾と、読めなかった資料も書く。なければ空文字"},"gaps":{"type":"string","description":"決まっているのに、その通りでない点。満たしていない完了条件、範囲の外の変更と理由。なければ空文字"},"risks":{"type":"string","description":"確かめられなかった項目と、残る技術的負債。defects に書いた不具合と、後でCIが確かめることは書かない。なければ空文字"}},"required":["results","conditions","defects","decisions","unclear","gaps","risks"]}'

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
- テストは、確かめたい動きが壊れたら失敗するように書く。期待値は、実装の関数で計算せず、値で書く。今日の日付で結果が変わるテストは、時計を固定する。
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
