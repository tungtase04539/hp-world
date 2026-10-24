#!/bin/sh
# Run from repository root after installing Docker Engine + Compose and staging secrets outside the checkout.
set -eu
: "${HP_RUNTIME_ENV:?}" "${HP_GAME_DB_FILE:?}" "${HP_DB_CA_FILE:?}" "${HP_SUPABASE_CONFIG_FILE:?}" "${HP_STORAGE_KEY_FILE:?}" "${HP_TUNNEL_TOKEN_FILE:?}"
for hp_file in "$HP_RUNTIME_ENV" "$HP_GAME_DB_FILE" "$HP_DB_CA_FILE" "$HP_SUPABASE_CONFIG_FILE" "$HP_STORAGE_KEY_FILE" "$HP_TUNNEL_TOKEN_FILE"; do
  test -r "$hp_file" || { echo 'A required configuration file is unreadable' >&2; exit 1; }
done
# Fail if the checked-in protection is accidentally removed.
grep -Fq 'TRUST_PROXY: cloudflare' server/docker-compose.supabase.yml
grep -Fq "TUNNEL_TOKEN: ''" server/docker-compose.supabase.yml
grep -Fq 'init: true' server/docker-compose.supabase.yml
# validate quietly: rendered compose includes secrets from env_file.
docker compose -f server/docker-compose.supabase.yml config --quiet
docker compose -f server/docker-compose.supabase.yml build game
docker compose -f server/docker-compose.supabase.yml up -d --wait
