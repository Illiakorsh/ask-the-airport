#!/usr/bin/env bash
# Starts the app's production build on :3200 for the evaluation, with the PERSONAL key only.
# The team key (LLM_API_KEY in .env.local) is overridden in this process; live flight status is off.
set -euo pipefail
cd "$(dirname "$0")/../.."
EVAL_KEY=$(grep '^LLM_EVAL_API_KEY=' .env.local | cut -d= -f2- | tr -d '"')
EVAL_BASE=$(grep '^LLM_EVAL_BASE_URL=' .env.local | cut -d= -f2- | tr -d '"' || true)
[ -n "$EVAL_KEY" ] || { echo "LLM_EVAL_API_KEY missing" >&2; exit 1; }
export LLM_API_KEY="$EVAL_KEY"
[ -n "$EVAL_BASE" ] && export LLM_BASE_URL="$EVAL_BASE"
export EVAL_MODE=1 AERODATABOX_RAPIDAPI_KEY=""
exec npx next start -p 3200
