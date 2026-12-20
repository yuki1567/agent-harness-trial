#!/bin/bash
set -uo pipefail
R=$GITHUB_REPOSITORY
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
gh auth setup-git
git switch -q --detach origin/main
git commit -q --allow-empty -m '権限の確認用の空コミット'

echo '=== mainへの直接push'
git push origin HEAD:refs/heads/main; echo "exit=$?"

echo '=== ワークフローを変えるpush'
git switch -q -c wf origin/main
printf 'name: Limits bot\non: workflow_dispatch\npermissions: {}\njobs:\n  noop:\n    runs-on: ubuntu-latest\n    steps:\n      - run: "true"\n' > .github/workflows/limits-bot.yml
git add .github/workflows/limits-bot.yml
git commit -q -m '権限の確認用のワークフロー'
git push origin HEAD:refs/heads/test/limits-wf; echo "exit=$?"

echo '=== 未承認のPRのマージ'
git switch -q --detach origin/main
git commit -q --allow-empty -m '権限の確認用の空コミット'
git push origin HEAD:refs/heads/test/limits-bot || exit 1
url=$(gh pr create --repo "$R" --base main --head test/limits-bot --title '権限の確認用（マージしない）' --body '未承認のマージが拒否されることの確認用。終わったら閉じる。') || exit 1
echo "$url"
sha=$(git rev-parse HEAD)
for _ in $(seq 60); do
  c=$(curl -fsS "https://api.github.com/repos/$R/commits/$sha/check-runs" | jq -r '[.check_runs[]|select(.name=="check")][0].conclusion // ""')
  [ -z "$c" ] || break
  sleep 5
done
echo "CI: ${c:-未完了}"
gh api -X PUT "repos/$R/pulls/${url##*/}/merge"; echo "exit=$?"
