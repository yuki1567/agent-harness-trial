#!/bin/bash
set -euo pipefail

domains=.github/ai-allowed-domains
[ -f "$domains" ] || domains=/dev/null

jq -Rnr --arg root "$GITHUB_WORKSPACE" '
  ["context7.com", (inputs | gsub("\\s"; "") | select(. != "" and (startswith("#") | not))) | "WebFetch(domain:\(.))"] as $web
  | {
      disableAllHooks: true,
      sandbox: {
        enabled: true,
        failIfUnavailable: true,
        allowUnsandboxedCommands: false,
        credentials: {envVars: (["CLAUDE_CODE_OAUTH_TOKEN", "GITHUB_TOKEN", "GH_TOKEN", "DEFAULT_WORKFLOW_TOKEN", "OVERRIDE_GITHUB_TOKEN", "GITHUB_STEP_SUMMARY", "ACTIONS_ID_TOKEN_REQUEST_TOKEN", "ACTIONS_ID_TOKEN_REQUEST_URL"]
          | map({name: ., mode: "deny"}))},
        network: {strictAllowlist: true}
      },
      permissions: {
        allow: ($web + ["Bash", "Edit(/\($root)/**)"]),
        deny: ["Edit(/\($root)/.github/**)"]
      }
    }
  | "settings=\(tojson)"
' "$domains" >> "$GITHUB_OUTPUT"
