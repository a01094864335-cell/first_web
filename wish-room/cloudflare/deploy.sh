#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

wrangler() { npx --yes wrangler@4.170.0 "$@"; }
mkdir -p public
cp ../app/index.html public/index.html
cp ../app/ads.txt public/ads.txt
cp ../app/pages/* public/
mkdir -p public/assets
cp ../app/assets/* public/assets/

if [[ "${1:-}" == "--dry-run" ]]; then
  wrangler deploy --dry-run
  exit
fi
if [[ $# != 0 ]]; then
  echo 'Usage: bash deploy.sh [--dry-run]' >&2
  exit 2
fi

find_database() {
  wrangler d1 list --json | node -e '
    let source = "";
    process.stdin.setEncoding("utf8").on("data", data => source += data);
    process.stdin.on("end", () => {
      const rows = JSON.parse(source);
      const match = rows.find(row => row.name === "wish-room");
      if (match) process.stdout.write(match.uuid || match.id);
    });
  '
}

database_id="${WISH_D1_DATABASE_ID:-}"
if [[ -z "$database_id" ]]; then
  database_id="$(find_database)"
  if [[ -z "$database_id" ]]; then
    wrangler d1 create wish-room
    database_id="$(find_database)"
  fi
fi
if [[ ! "$database_id" =~ ^[[:xdigit:]]{8}-[[:xdigit:]]{4}-[[:xdigit:]]{4}-[[:xdigit:]]{4}-[[:xdigit:]]{12}$ || "$database_id" == '00000000-0000-0000-0000-000000000000' ]]; then
  echo 'A valid production D1 database ID is required.' >&2
  exit 1
fi

config="$(mktemp .wrangler-deploy.XXXXXX.toml)"
trap 'rm -f "$config"' EXIT
sed "s/00000000-0000-0000-0000-000000000000/${database_id}/" wrangler.toml > "$config"
wrangler d1 migrations apply wish-room --config "$config" --remote
wrangler deploy --config "$config"

