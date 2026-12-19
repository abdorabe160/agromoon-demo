#!/usr/bin/env bash
# نشر بيئة staging وقياسها. التوكن بييجي من ملف 0600 (tools vault write-file) ومش بيتطبع.
set -euo pipefail
TOKEN_FILE="${1:?usage: staging.sh /path/to/password-file}"
cd "$(dirname "$0")/../.."
export CLOUDFLARE_API_TOKEN="$(cat "$TOKEN_FILE")"
ACC=$(curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  https://api.cloudflare.com/client/v4/accounts | python3 -c 'import sys,json;d=json.load(sys.stdin);print((d.get("result") or [{}])[0].get("id",""))')
if [ -z "$ACC" ]; then echo "account_id_not_found"; exit 2; fi
export CLOUDFLARE_ACCOUNT_ID="$ACC"
cd worker
npx --yes wrangler@3 deploy --env staging 2>&1 | tee /tmp/wrangler-staging.log
grep -oE 'https://[a-z0-9.-]+\.workers\.dev' /tmp/wrangler-staging.log | head -1
