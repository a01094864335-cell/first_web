#!/usr/bin/env bash
set -euo pipefail
exec bash "$(dirname "$0")/wish-room/cloudflare/deploy.sh" "$@"
