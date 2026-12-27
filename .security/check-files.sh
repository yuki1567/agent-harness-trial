#!/bin/bash
# 共通ハーネスのファイルが配布されたままかを、一覧と照合する
#   引数なし   作業フォルダ
#   コミット   そのコミットの中身
#   hook       Claude Codeのフックの入力にある作業フォルダ
set -euo pipefail
export LC_ALL=C
list=.security/harness-files

# git ls-tree と同じ形で出す
folder_files() {
  local mode path parent paths=() modes=()
  local file_mode
  file_mode=$(git config --type=bool core.fileMode || echo true)
  while IFS=$'\t' read -r mode path; do
    parent=$path
    while [ ! -L "$parent" ] && [[ $parent == */* ]]; do parent=${parent%/*}; done
    [ ! -L "$parent" ] && [ -f "$path" ] || continue
    if [ "$file_mode" = false ]; then mode=${mode%% *}; elif [ -x "$path" ]; then mode=100755; else mode=100644; fi
    paths+=("$path")
    modes+=("$mode")
  done <<<"$1"
  [ ${#paths[@]} -gt 0 ] || return 0
  local i=0 hash hashes
  # 改行の変換があっても、コミットされる中身で比べる
  hashes=$(printf '%s\n' "${paths[@]}" | git hash-object --stdin-paths)
  while read -r hash; do
    printf '%s blob %s\t%s\n' "${modes[i]}" "$hash" "${paths[i]}"
    i=$((i + 1))
  done <<<"$hashes"
}

report() {
  echo "共通ハーネスのファイルが、配布されたものと違います（$1）" >&2
  sed 's/^/  /' <<<"$2" >&2
  echo '変えたのなら、git restore --staged --worktree -- <ファイル> で戻してください。コミット済みなら --source=<変える前のコミット> も付けます。ハーネスの更新なら、管理元の template/ をまとめてコピーし直してください。心当たりがなければ、変えずにユーザーに知らせてください' >&2
  return 1
}

compare() {
  local changed
  # 空にされた一覧を合格にしない
  grep -q $'\t\\.githooks/pre-push$' <<<"$2" || { report "$1" "$list"; return; }
  changed=$(comm -3 <(sort <<<"$2") <(sort <<<"$3") | sed $'s/^\t//' | cut -f 2 | sort -u)
  [ -z "$changed" ] || report "$1" "$changed"
}

# 導入前なら対象にせず、導入した後に一覧を消していれば知らせる
missing_list() {
  [ -z "$(git log -1 --full-history --format=%h "$2" -- "$list" 2>/dev/null)" ] || report "$1" "$list"
}

check_commit() {
  local expected actual
  git cat-file -e "$1:$list" 2>/dev/null || { missing_list "コミット ${1:0:7}" "$1"; return; }
  expected=$(git cat-file blob "$1:$list")
  actual=$(cut -f 2 <<<"$expected" | tr '\n' '\0' | xargs -0 git --literal-pathspecs ls-tree -r --full-tree "$1" --)
  compare "コミット ${1:0:7}" "$expected" "$actual"
}

check_folder() {
  local expected actual
  cd "$(git -C "$1" rev-parse --show-toplevel)"
  [ -f "$list" ] || { missing_list "$PWD" HEAD; return; }
  expected=$(tr -d '\r' < "$list")
  actual=$(folder_files "$expected")
  compare "$PWD" "$expected" "$actual"
}

case ${1:-} in
  '') check_folder . ;;
  hook)
    cwd=$(jq -r '.cwd // empty')
    status=0
    while IFS= read -r top; do
      [ -z "$top" ] || (check_folder "$top") || status=1
    done < <(for dir in "$CLAUDE_PROJECT_DIR" "$cwd"; do git -C "${dir:-.}" rev-parse --show-toplevel 2>/dev/null || true; done | sort -u)
    exit "$status" ;;
  *) check_commit "$1" ;;
esac
