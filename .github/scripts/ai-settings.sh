#!/bin/bash
set -euo pipefail

domains=.github/ai-allowed-domains
[ -f "$domains" ] || domains=/dev/null

jq -Rnr --arg root "$GITHUB_WORKSPACE" '
  [inputs | gsub("\\s"; "") | select(. != "" and (startswith("#") | not)) | "WebFetch(domain:\(.))"] as $web
  | {
      enabled: true,
      failIfUnavailable: true,
      allowUnsandboxedCommands: false,
      network: {strictAllowlist: true}
    } as $sandbox
  | {disableAllHooks: true, sandbox: $sandbox, permissions: {allow: ($web + ["Skill(implementation)"])}} as $plan
  | ($plan
      | .permissions.allow += ["Bash", "Edit(/\($root)/**)"]
      | .permissions.deny = ["Edit(/\($root)/.github/**)"]) as $implement
  | "plan=\($plan | tojson)", "implement=\($implement | tojson)"
' "$domains" >> "$GITHUB_OUTPUT"
