#!/bin/bash
# DockerのないGitHub Actionsで、PostgreSQLを動かしている間だけコマンドを実行する。
# サンドボックスはコマンドごとにネットワークが分かれるため、DBも同じコマンドの中で起動する
set -euo pipefail
cd "$(dirname "$0")/.."

bin=$(printf '%s\n' /usr/lib/postgresql/*/bin | sort -V | tail -n 1)
data=$PWD/node_modules/.postgres
log=$data.log

# 同時に動かしても、同じデータを2つのDBが開かないようにする
exec 9> "$data.lock"
flock 9
# 前のコマンドが途中で止められると残り、起動を妨げる
rm -f "$data/postmaster.pid"

started() { "$@" >> "$log" 2>&1 || { tail -n 20 "$log" >&2; exit 1; }; }
[ -f "$data/PG_VERSION" ] || started "$bin/initdb" -D "$data" -U app -A trust -E UTF8 --no-locale
started "$bin/pg_ctl" -D "$data" -w start -o "-c listen_addresses=127.0.0.1 -c unix_socket_directories=''"
trap '"$bin/pg_ctl" -D "$data" -m fast stop >> "$log" 2>&1' EXIT

export PGHOST=127.0.0.1 PGUSER=app PGDATABASE=app
psql -d postgres -Atc "select 1 from pg_database where datname = 'app'" | grep -q 1 || createdb app
export DATABASE_URL=postgres://app@127.0.0.1:5432/app
export TEST_DATABASE_URL=postgres://app@127.0.0.1:5432/postgres
"$@"
