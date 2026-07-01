#!/usr/bin/env bash
# Interactive, idempotent setup + start for the DuploCloud Extension Dev Kit.
#
#   ./run.sh                       first run prompts for email/password/LLM provider, then starts everything;
#                                  later runs are silent (no prompts) and change nothing.
#   ./run.sh --reset               wipe the DB + all configured values and start fresh.
#   ./run.sh --email a@b.com --password 'pw' --model anthropic --anthropic-key sk-...   non-interactive.
#   ./run.sh --model bedrock --aws-access-key-id AKIA... --aws-secret-access-key ... [--aws-session-token ...] [--aws-region us-west-2]
#
# On completion it has: pulled+started the stack, minted a permanent admin API token into .env
# (DUPLO_ADMIN_TOKEN), and created a 'extension-dev' workspace (EXTENSION_DEV_WORKSPACE_ID). All values persist in .env.
set -euo pipefail
cd "$(dirname "$0")"
ENV=.env

# ── flags ────────────────────────────────────────────────────────────────────
RESET=0; NONINTERACTIVE=0
F_EMAIL=""; F_PASSWORD=""; F_MODEL=""; F_ANTHROPIC=""
F_AWS_KEY=""; F_AWS_SECRET=""; F_AWS_TOKEN=""; F_AWS_REGION=""
F_STUDIO_TAG=""; F_UI_TAG=""; F_AGENT_TAG=""
while [ $# -gt 0 ]; do
  case "$1" in
    --reset) RESET=1 ;;
    --non-interactive|-y) NONINTERACTIVE=1 ;;
    --email) F_EMAIL="$2"; shift ;;
    --password) F_PASSWORD="$2"; shift ;;
    --model) F_MODEL="$2"; shift ;;
    --anthropic-key) F_ANTHROPIC="$2"; shift ;;
    --aws-access-key-id) F_AWS_KEY="$2"; shift ;;
    --aws-secret-access-key) F_AWS_SECRET="$2"; shift ;;
    --aws-session-token) F_AWS_TOKEN="$2"; shift ;;
    --aws-region) F_AWS_REGION="$2"; shift ;;
    --studio-tag) F_STUDIO_TAG="$2"; shift ;;
    --ui-tag) F_UI_TAG="$2"; shift ;;
    --agent-tag) F_AGENT_TAG="$2"; shift ;;
    -h|--help) grep -E '^#( |!)' "$0" | sed 's/^#//'; exit 0 ;;
    *) echo "Unknown flag: $1" >&2; exit 1 ;;
  esac
  shift
done

# ── .env helpers (line-based; safe for tokens/keys with special chars) ────────
[ -f "$ENV" ] || { [ -f .env.example ] && cp .env.example "$ENV" || touch "$ENV"; }
getenv() { grep -E "^$1=" "$ENV" 2>/dev/null | head -1 | cut -d= -f2- || true; }
setenv() {
  python3 - "$ENV" "$1" "${2-}" <<'PY'
import sys
p,k,v=sys.argv[1],sys.argv[2],sys.argv[3]
lines=open(p).read().splitlines()
out=[];found=False
for ln in lines:
    if ln.startswith(k+"="): out.append(f"{k}={v}");found=True
    else: out.append(ln)
if not found: out.append(f"{k}={v}")
open(p,"w").write("\n".join(out)+"\n")
PY
}

# ── --reset: wipe DB + configured values ──────────────────────────────────────
if [ "$RESET" = 1 ]; then
  echo "==> --reset: tearing down stack + volumes (DB, extensions, file store)…"
  docker compose down -v 2>/dev/null || true
  for k in Authentication__LocalAdminEmail Authentication__LocalAdminPassword Authentication__SuperUsers \
           DEVKIT_MODEL ANTHROPIC_API_KEY AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN \
           Encryption__MasterKey Authentication__JwtSharedSecret DUPLO_ADMIN_TOKEN EXTENSION_DEV_WORKSPACE_ID \
           EXTENSION_DEV_PERMSET_ID EXTENSION_DEV_PERMSETGROUP_ID; do
    setenv "$k" ""
  done
  echo "    cleared configured values."
fi

# ── resolve a value: flag > .env > prompt ─────────────────────────────────────
resolve() { # flagval envkey prompt [secret]
  local cur="$1" envkey="$2" prompt="$3" secret="${4-}"
  [ -z "$cur" ] && cur="$(getenv "$envkey")"
  if [ -z "$cur" ]; then
    [ "$NONINTERACTIVE" = 1 ] && { echo "Missing $envkey — pass its flag (non-interactive)." >&2; exit 1; }
    if [ "$secret" = secret ]; then read -rs -p "$prompt: " cur; echo >&2; else read -r -p "$prompt: " cur; fi
  fi
  printf '%s' "$cur"
}

echo "==> Setup (prompts appear only for values not already set)…"
EMAIL="$(resolve "$F_EMAIL" Authentication__LocalAdminEmail 'Admin email')"
PASSWORD="$(resolve "$F_PASSWORD" Authentication__LocalAdminPassword 'Admin password' secret)"
MODEL="$F_MODEL"; [ -z "$MODEL" ] && MODEL="$(getenv DEVKIT_MODEL)"
if [ -z "$MODEL" ]; then
  [ "$NONINTERACTIVE" = 1 ] && { echo "Missing DEVKIT_MODEL — pass --model 1|2|anthropic|bedrock." >&2; exit 1; }
  printf 'Select LLM provider:\n  1) anthropic\n  2) bedrock\n' >&2
  read -r -p 'Enter 1 or 2: ' MODEL
fi
MODEL="$(printf '%s' "$MODEL" | tr '[:upper:]' '[:lower:]')"
case "$MODEL" in 1) MODEL=anthropic;; 2) MODEL=bedrock;; esac   # accept numeric from menu/--model/.env

setenv Authentication__LocalAdminEmail "$EMAIL"
setenv Authentication__LocalAdminPassword "$PASSWORD"
setenv Authentication__SuperUsers "$EMAIL"
setenv DEVKIT_MODEL "$MODEL"
setenv AIStudio__IsMasterDisabled true
[ -n "$(getenv Authentication__FrontendBaseUrl)" ] || setenv Authentication__FrontendBaseUrl "http://localhost:$(getenv UI_PORT 2>/dev/null || echo 4200)"
# Stable secrets: generate once; --reset already blanked them so they regenerate on a fresh DB.
[ -n "$(getenv Encryption__MasterKey)" ] || setenv Encryption__MasterKey "$(openssl rand -base64 96 | tr -d '\n')"
[ -n "$(getenv Authentication__JwtSharedSecret)" ] || setenv Authentication__JwtSharedSecret "$(openssl rand -hex 32)"

if [ "$MODEL" = anthropic ]; then
  KEY="$(resolve "$F_ANTHROPIC" ANTHROPIC_API_KEY 'Anthropic API key' secret)"
  setenv ANTHROPIC_API_KEY "$KEY"
  setenv CLAUDE_MODEL "claude-sonnet-4-6"
  for k in AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN; do setenv "$k" ""; done
  # The agent's title LLM is Bedrock-only; a valid region keeps its client from crash-looping on a
  # malformed endpoint. With no AWS creds the title call no-ops (caught) — titles simply aren't generated.
  setenv AWS_REGION "us-east-1"
elif [ "$MODEL" = bedrock ]; then
  AK="$(resolve "$F_AWS_KEY" AWS_ACCESS_KEY_ID 'AWS access key id')"
  SK="$(resolve "$F_AWS_SECRET" AWS_SECRET_ACCESS_KEY 'AWS secret access key' secret)"
  ST="$F_AWS_TOKEN"; [ -z "$ST" ] && ST="$(getenv AWS_SESSION_TOKEN)"
  RG="$F_AWS_REGION"; [ -z "$RG" ] && RG="$(getenv AWS_REGION)"; [ -z "$RG" ] && RG="us-west-2"
  setenv AWS_ACCESS_KEY_ID "$AK"; setenv AWS_SECRET_ACCESS_KEY "$SK"; setenv AWS_SESSION_TOKEN "$ST"; setenv AWS_REGION "$RG"
  setenv ANTHROPIC_API_KEY ""
  setenv CLAUDE_MODEL "us.anthropic.claude-sonnet-4-6"
else
  echo "Unknown model '$MODEL' (use anthropic or bedrock)." >&2; exit 1
fi

# Optional image-tag overrides
[ -n "$F_STUDIO_TAG" ] && setenv STUDIO_TAG "$F_STUDIO_TAG"
[ -n "$F_UI_TAG" ] && setenv UI_TAG "$F_UI_TAG"
[ -n "$F_AGENT_TAG" ] && setenv AGENT_TAG "$F_AGENT_TAG"
for v in STUDIO_TAG UI_TAG; do
  [ -n "$(getenv "$v")" ] || { echo "  .env: $v is not set (pass --${v%_TAG}-tag or set in .env)." >&2; exit 1; }
done

# ── start the stack ───────────────────────────────────────────────────────────
echo "==> Pulling images…"; docker compose pull
echo "==> Starting…"; docker compose up -d

STUDIO_PORT="$(getenv STUDIO_PORT)"; [ -z "$STUDIO_PORT" ] && STUDIO_PORT=60021
UI_PORT="$(getenv UI_PORT)"; [ -z "$UI_PORT" ] && UI_PORT=4200
API="http://localhost:$STUDIO_PORT"
echo -n "==> Waiting for studio at $API "
for _ in $(seq 1 90); do
  curl -fsS --max-time 4 "$API/v1/aiservicedesk/admin/extensions/sdk-version" >/dev/null 2>&1 && { echo " ready."; break; }
  echo -n "."; sleep 3
done

# ── permanent admin token (idempotent) ────────────────────────────────────────
token_ok() { curl -fsS -o /dev/null --max-time 6 "$API/v1/aiservicedesk/admin/extensions" -H "Authorization: Bearer $1" 2>/dev/null; }
TOK="$(getenv DUPLO_ADMIN_TOKEN)"
if [ -z "$TOK" ] || ! token_ok "$TOK"; then
  echo "==> Minting permanent admin API token…"
  JWT="$(curl -fsS --max-time 10 -X POST "$API/api/Account/PasswordLogin" -H "Content-Type: application/json" \
        --data "$(E="$EMAIL" P="$PASSWORD" python3 -c 'import json,os;print(json.dumps({"username":os.environ["E"],"password":os.environ["P"]}))')" \
        | python3 -c 'import sys,json;print(json.load(sys.stdin)["access_token"])' 2>/dev/null)"
  [ -n "$JWT" ] || { echo "Login failed for $EMAIL — check the admin email/password (./run.sh --reset to re-enter)." >&2; exit 1; }
  # The server caps active API tokens per user (10). Each mint whose plaintext is lost from .env (a
  # --reset, a fresh .env, a partial run) leaves a stale active token, so re-runs eventually hit the cap
  # and minting 400s. Revoke our own prior 'dev-kit-admin' tokens first so a fresh mint always has room.
  curl -fsS --max-time 10 "$API/v1/aiservicedesk/user/data/apitokens" -H "Authorization: Bearer $JWT" 2>/dev/null \
    | python3 -c 'import sys,json
for t in (json.load(sys.stdin) or []):
    if t.get("name")=="dev-kit-admin" and t.get("isActive"): print(t["id"])' 2>/dev/null \
    | while read -r tid; do
        [ -n "$tid" ] && curl -fsS -o /dev/null -X DELETE "$API/v1/aiservicedesk/user/data/apitokens/$tid" -H "Authorization: Bearer $JWT" 2>/dev/null || true
      done
  RESP="$(curl -sS --max-time 10 -X POST "$API/v1/aiservicedesk/user/data/apitokens" \
        -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
        --data '{"name":"dev-kit-admin","expiresAt":null}' 2>/dev/null)"
  PERM="$(printf '%s' "$RESP" | python3 -c 'import sys,json;print(json.load(sys.stdin).get("plainToken",""))' 2>/dev/null)"
  [ -n "$PERM" ] || { echo "Failed to mint API token. Server said: ${RESP:-<no response>}" >&2; exit 1; }
  setenv DUPLO_ADMIN_TOKEN "$PERM"; TOK="$PERM"
  echo "    stored DUPLO_ADMIN_TOKEN (never-expiring)."
else
  echo "==> Existing DUPLO_ADMIN_TOKEN is valid — keeping it."
fi

# ── extension-dev workspace (idempotent, never deleted) ──────────────────────────
WS="$(getenv EXTENSION_DEV_WORKSPACE_ID)"
ws_exists() { [ -n "$1" ] && curl -fsS -o /dev/null --max-time 6 "$API/v1/aiservicedesk/admin/data/workspaces/$1" -H "Authorization: Bearer $TOK" 2>/dev/null; }
if ! ws_exists "$WS"; then
  # find existing by name, else create
  WS="$(curl -fsS --max-time 8 "$API/v1/aiservicedesk/admin/data/workspaces" -H "Authorization: Bearer $TOK" 2>/dev/null \
      | python3 -c 'import sys,json
d=json.load(sys.stdin); items=d.get("data",{}); items=items.get("items",items) if isinstance(items,dict) else items
print(next((w["id"] for w in (items or []) if w.get("name")=="extension-dev"), ""))' 2>/dev/null || true)"
  if [ -z "$WS" ]; then
    echo "==> Creating 'extension-dev' workspace…"
    WS="$(curl -fsS --max-time 10 -X POST "$API/v1/aiservicedesk/admin/data/workspaces" \
        -H "Authorization: Bearer $TOK" -H "Content-Type: application/json" --data '{"name":"extension-dev"}' \
        | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"]["id"])')"
  fi
  setenv EXTENSION_DEV_WORKSPACE_ID "$WS"
fi
echo "    extension-dev workspace: $WS"

# ── UI workspace access (idempotent) ─────────────────────────────────────────
# The UI's accessible-tenants list is permission-set based (no SuperUser bypass), so the admin user
# needs an explicit permission set granting the workspace + a group assigning them to it. Without this
# the login lands on /app/auth/no-tenant-access even though the admin token can hit the APIs.
data_exists() { [ -n "$1" ] && curl -fsS -o /dev/null --max-time 6 "$API/v1/aiservicedesk/admin/data/$2/$1" -H "Authorization: Bearer $TOK" 2>/dev/null; }
# Name uniqueness is enforced on create, so if the .env id is stale but the DB still holds the record
# (e.g. .env hand-edited without --wipe) look it up by name before creating — mirrors the workspace block.
data_id_by_name() { # collection name
  curl -fsS --max-time 8 "$API/v1/aiservicedesk/admin/data/$1" -H "Authorization: Bearer $TOK" 2>/dev/null \
    | N="$2" python3 -c 'import sys,json,os
d=json.load(sys.stdin); items=d.get("data",{}); items=items.get("items",items) if isinstance(items,dict) else items
print(next((x["id"] for x in (items or []) if x.get("name")==os.environ["N"]), ""))' 2>/dev/null || true
}
PS="$(getenv EXTENSION_DEV_PERMSET_ID)"
if ! data_exists "$PS" permissionset; then
  PS="$(data_id_by_name permissionset extension-dev-access)"
  if [ -z "$PS" ]; then
    echo "==> Creating 'extension-dev-access' permission set…"
    PS="$(curl -fsS --max-time 10 -X POST "$API/v1/aiservicedesk/admin/data/permissionset" \
        -H "Authorization: Bearer $TOK" -H "Content-Type: application/json" \
        --data "$(W="$WS" python3 -c 'import json,os;print(json.dumps({"name":"extension-dev-access","allowedWorkspaces":[{"workspaceId":os.environ["W"]}]}))')" \
        | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"]["id"])')"
  fi
  [ -n "$PS" ] && setenv EXTENSION_DEV_PERMSET_ID "$PS"
fi
PSG="$(getenv EXTENSION_DEV_PERMSETGROUP_ID)"
if ! data_exists "$PSG" permissionsetgroup; then
  PSG="$(data_id_by_name permissionsetgroup extension-dev-group)"
  if [ -z "$PSG" ]; then
    echo "==> Assigning $EMAIL to the permission set…"
    PSG="$(curl -fsS --max-time 10 -X POST "$API/v1/aiservicedesk/admin/data/permissionsetgroup" \
        -H "Authorization: Bearer $TOK" -H "Content-Type: application/json" \
        --data "$(P="$PS" E="$EMAIL" python3 -c 'import json,os;print(json.dumps({"name":"extension-dev-group","permissionSets":[os.environ["P"]],"userStringHandle":[os.environ["E"]]}))')" \
        | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"]["id"])')"
  fi
  [ -n "$PSG" ] && setenv EXTENSION_DEV_PERMSETGROUP_ID "$PSG"
fi
echo "    UI access granted to $EMAIL (permission set $PS) — re-login if the workspace isn't listed yet (the assignment is cached)."

# ── register + attach the agent to the extension-dev workspace (idempotent) ──────
# Provisioning tickets are assigned from the workspace's agent list, so the workspace needs an agent.
echo "==> Registering + attaching agent to extension-dev workspace…"
./scripts/register-agent.sh "$WS" || echo "    (agent registration failed — run ./scripts/register-agent.sh $WS manually)"

cat <<EOF

✔ Platform ready (provider: $MODEL)
  UI        http://localhost:$UI_PORT     (login: $EMAIL)
  API       $API
  Workspace extension-dev  ($WS)  ·  agent registered + attached
  Token     DUPLO_ADMIN_TOKEN set in .env (permanent)

Build & deploy your extension (scripts read the target from .env — no DUPLO_BASE= prefix needed):
  ./scripts/build-extension.sh  extensions/<name>               # your extensions live in extensions/<name>/
  ./scripts/deploy-extension.sh extensions/<name>/dist/extension.zip
  # or build every extension:    ./scripts/build-all.sh
  # or build a bundled sample:   ./scripts/build-extension.sh samples/helloworld
  # re-attach the agent to another workspace: ./scripts/register-agent.sh <workspace-id>
EOF
