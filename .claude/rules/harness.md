# 共通ルール

- 仕様と基本設計は人間が決める。決まるたびに `docs/` の文書を更新する。
- 作業中に仕様の矛盾や曖昧な点に気づいたら、推測で決めずに確認する。Issueの実装で止まる基準は、Skill `implementation` に従う。
- 機密情報検査で止まったら、自分が追加した値だけを直す。元からあった値や人間が書いた値は、値を表示せずに報告する。
- 共通ハーネスのファイル（`.githooks/`、`.security/`、`.claude/settings.json`、`.claude/skills/` の `design`・`create-issue`・`implementation`、`.github/` の `ai-*.yml` と `ai-*.sh`、このファイル）は変更しない。固有のルールは `.claude/rules/project-*.md` に書く。
