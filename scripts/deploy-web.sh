#!/usr/bin/env bash
# Builds the web version (guest play, local saves) and publishes it to https://play.galaxies.dev.
# Run on the web server. Caddy serves /var/www/play.galaxies.dev (config: deploy/Caddyfile).
set -euo pipefail
cd "$(dirname "$0")/.."

WEB_ROOT=/var/www/play.galaxies.dev

rm -rf dist
# --clear: app.json values (extra.router …) are baked into the bundle and Metro caches them.
npx expo export -p web --clear
sudo mkdir -p "$WEB_ROOT"
sudo rsync -a --delete dist/ "$WEB_ROOT/"
sudo chmod -R a+rX "$WEB_ROOT"

if ! sudo cmp -s deploy/Caddyfile /etc/caddy/Caddyfile; then
  sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
  sudo systemctl reload caddy
fi
echo "Deployed to https://play.galaxies.dev"
