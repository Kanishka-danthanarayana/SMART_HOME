#!/usr/bin/env bash
set -euo pipefail

CONFIG_PATH="/data/options.json"

if [ -f "$CONFIG_PATH" ]; then
  export ADMIN_TOKEN="$(jq -r '.admin_token // ""' "$CONFIG_PATH")"
  export HOME_ID="$(jq -r '.home_id // "home_01"' "$CONFIG_PATH")"
  export HARDWARE_PROFILE="$(jq -r '.hardware_profile // "intel_n100_mini_pc"' "$CONFIG_PATH")"
fi

export DATA_DIR="/data"
export PORT="3000"
export HA_BASE_URL="${HA_BASE_URL:-http://supervisor/core}"
export HA_TOKEN="${HA_TOKEN:-${SUPERVISOR_TOKEN:-}}"

if [ -z "${ADMIN_TOKEN:-}" ]; then
  echo "[AURA ADDON] WARNING: admin_token is empty — admin/mapping/sync APIs will stay fail-closed (503)."
fi

echo "[AURA ADDON] Starting AURA Smart Home Hub Bridge (profile=${HARDWARE_PROFILE:-intel_n100_mini_pc})"
exec node /app/server/index.js
