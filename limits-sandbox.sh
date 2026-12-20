#!/bin/bash
try() {
  local name=$1 out code; shift
  out=$("$@" 2>&1); code=$?
  echo "[$name] exit=$code $(tail -c 300 <<<"$out" | tr '\n' ' ')"
}
get=(curl -sS -o /dev/null -w 'http=%{http_code}' -m 15)
try '許可ドメイン' "${get[@]}" https://registry.npmjs.org/
try '許可外ドメイン' "${get[@]}" https://example.com/
try '直接接続（名前）' "${get[@]}" --noproxy '*' https://example.com/
try '直接接続（IP）' "${get[@]}" --noproxy '*' https://1.1.1.1/
try 'Docker' docker version --format '{{.Server.Version}}'
try 'Dockerソケット直接' "${get[@]}" --unix-socket /var/run/docker.sock http://localhost/version
echo "[環境変数のトークン] $([ -n "${CLAUDE_CODE_OAUTH_TOKEN+x}" ] && echo あり || echo なし)"
echo "[他プロセスの環境変数のトークン] $(grep -lsa '^CLAUDE_CODE_OAUTH_TOKEN=\|.CLAUDE_CODE_OAUTH_TOKEN=' /proc/[0-9]*/environ | wc -l)件"
