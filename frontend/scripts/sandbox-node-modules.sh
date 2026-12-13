#!/usr/bin/env bash
# Sandbox only (think.md F-7). The repo sits on a Windows mount where symlinks are not
# allowed, and npm needs them for node_modules/.bin. This bind-mounts a folder on the
# sandbox's Linux disk over frontend/node_modules. Run it again after every sandbox restart.
# It also keeps Linux native binaries (esbuild, oxlint) apart from a Windows install.
set -euo pipefail

frontend_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
target="$frontend_dir/node_modules"
store="${SANDBOX_NODE_MODULES:-$HOME/.cache/event-ticket-frontend/node_modules}"

if ! command -v mount >/dev/null 2>&1; then
  sudo apt-get update -qq
  sudo apt-get install -y -qq mount
fi

mkdir -p "$store" "$target"

if mountpoint -q "$target"; then
  echo "Already mounted: $target"
else
  sudo mount --bind "$store" "$target"
  echo "Mounted $store on $target"
fi

if [ ! -f "$target/.package-lock.json" ]; then
  (cd "$frontend_dir" && npm ci)
fi
