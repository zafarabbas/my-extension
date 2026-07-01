# DuploCloud Extension Developer Kit

## Overview

Run the DuploCloud AI Helpdesk platform locally **from published images** (no source code), then author, build,
and **hot-load** your own platform extensions against it — each extension becomes a first-class resource type
(its own backend, UI, and provisioning skill) with no host restart.

**Clone-and-own:** you make this repo your own. Your extensions live in **`extensions/<name>/`** (one dir each);
everything else is *framework* that stays refreshable to newer dev-kit versions. Only `extensions/` and `.env` are
yours — the upgrade step never touches them.

```
docker-compose.yml   Platform from published images (mongo, studio, agent, ui, xterm)
.env / .env.example  Image tags, auth, LLM creds, target (local|remote)
run.sh stop.sh logs.sh   Lifecycle
scripts/             init-project · build-extension · deploy-extension · remove-extension · register-agent · upgrade_dev_kit
samples/             Worked reference extensions (helloworld, parent-child, enrichment-pods, …)
.claude/             /duplo-extension authoring command + duplo-extension-dev skill & reference docs
extensions/<name>/   ← YOUR extension(s) (the one thing that's yours)
```

## Prerequisites

- **Docker** (Compose v2) with access to `quay.io/duplocloud/*` (run `docker login quay.io` if needed).
- **An LLM key for the agent** — an Anthropic API key is simplest; Azure Foundry or AWS Bedrock also work
  (precedence `ANTHROPIC_API_KEY → Azure → Bedrock`).
- **To build extensions** (not needed just to run the platform):
  - **.NET SDK 8.x** (`dotnet --version` ≥ 8.0) — the backend targets `net8.0`.
  - **Node.js ≥ 16.14** (18.x LTS recommended) + **npm ≥ 8.5** — the frontend is Angular 15.

> Ports default to **4210 UI / 60031 studio / 8010 agent / 27018 mongo / 6061 xterm** (offset so the dev-kit can
> run alongside a full local platform). Change the `*_PORT` values in `.env` if any collide.

## Using the dev kit

### 1. Clone and adopt it as your repo
```bash
git clone https://github.com/duplocloud/duplo-ai-extension-devkit my-extension && cd my-extension
./scripts/init-project.sh git@github.com:me/my-extension.git    # adopt + seed your first extension/<name>/
```
`init-project.sh` re-points the repo to your remote **and** seeds a starter extension. If you only want to take
ownership of the checkout (you've already cloned and don't want a starter), use:
```bash
./scripts/change_git_owner.sh git@github.com:me/my-extension.git   # just re-point origin to YOUR repo
```
Both start a fresh git history by default (`--keep-history` to keep the dev-kit's). Either way, later run
`./scripts/upgrade_dev_kit.sh` to pull newer framework versions without touching `extensions/`.

### 2. Start the platform
```bash
cp .env.example .env     # image tags are prefilled with released pins — no edit needed
./run.sh
```
On first run `./run.sh` prompts for an admin **email + password** (your UI login) and an **LLM provider**, then
pulls + starts the stack, mints a permanent admin token into `.env`, creates an **`extension-dev`** workspace, and
registers the agent. Re-running it is idempotent. Sign in at **http://localhost:4210**.

Non-interactive:
```bash
./run.sh --email admin@duplo.local --password 'pw' --model anthropic --anthropic-key sk-ant-...
```

### 3. Author your extension (guided)
In Claude Code (VS Code), run **`/duplo-extension`**. It works **plan-first**: it asks the name + requirement,
lists your platform's scopes, clarifies, then presents one plan you **approve once** and scaffolds + builds
`extensions/<name>/`. (Or author by hand: copy a `samples/*` into `extensions/<name>/` and adapt the backend,
frontend, skill, and `manifest.json`. Reference docs: `.claude/skills/duplo-extension-dev/reference/`.)

> **Target — local or remote.** The `DUPLO_TARGET` flag in `.env` decides where you build/deploy: `local`
> (default) uses this dev-kit stack; `remote` targets an existing DuploCloud platform — set `DUPLO_HOST` +
> `DUPLO_TOKEN` (an Administrator bearer token) in `.env`.

### 4. Build and deploy (hot-load, no restart)
```bash
./scripts/build-extension.sh  extensions/<name>
./scripts/deploy-extension.sh extensions/<name>/dist/extension.zip
./scripts/build-all.sh                            # or build every extensions/<name>/ at once
./scripts/remove-extension.sh <extension-id>      # unload + delete
```
The new resource type goes **live with no restart** — create one in the UI and a provisioning ticket fires.
Loaded extensions persist (Mongo + a named volume) and replay after `./stop.sh && ./run.sh`.

### 5. Manage the stack
```bash
./stop.sh            # stop, keep volumes (extensions + DB replay on next ./run.sh)
./stop.sh --wipe     # stop and remove volumes (fresh slate)
./run.sh --reset     # wipe volumes + blank configured .env values, then set up fresh
./logs.sh [service]  # tail all, or one of: duplo-ai-studio | claude-code-agent | duplo-ui | mongo | xterm
```

### 6. Commit, CI, and upgrades
It's your repo — commit `extensions/` and push (`dist/`, `node_modules/`, `backend/sdk-packages/` are git-ignored;
`.env` is never committed). CI (`.github/workflows/extension-ci.yml`) builds `extensions/` on push and can hot-load
it on a manual run (set repo secrets `DUPLO_HOST` + `DUPLO_TOKEN`). Pull a newer dev-kit anytime with
`./scripts/upgrade_dev_kit.sh --version <branch|tag>` — it refreshes the framework but leaves `extensions/` and
`.env` untouched.
