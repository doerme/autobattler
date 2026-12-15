#!/usr/bin/env bash
set -euo pipefail
umask 077
export LC_ALL=C

release=$1
root="$HOME/autobattler"
upload="$root/uploads/$release"
next="$root/releases/$release"
unit_dir="$HOME/.config/systemd/user"

exec 9>"$root/.release.lock"
flock 9
mkdir -p "$root/releases" "$unit_dir"
mkdir "$next"
trap 'rm -rf "$upload"' EXIT

# Keep the Node runtime shared by all releases so a rollback can start immediately.
node_version=24.24.0
node_dir="$root/node-v$node_version-linux-x64"
if [[ ! -x "$node_dir/bin/node" ]]; then
  archive="node-v$node_version-linux-x64.tar.xz"
  curl -fsSL --retry 3 "https://nodejs.org/dist/v$node_version/$archive" -o "$upload/$archive"
  (cd "$upload" && printf '%s  %s\n' e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17 "$archive" | sha256sum -c -)
  tar -xJf "$upload/$archive" -C "$upload"
  mv "$upload/node-v$node_version-linux-x64" "$node_dir"
fi
ln -sfn "$node_dir" "$root/node"
export PATH="$root/node/bin:$PATH"
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
export CI=true

tar -xf "$upload/source.tar" -C "$next"
(cd "$next" && corepack pnpm install --prod --frozen-lockfile)

if [[ ! -f "$root/.env" ]]; then
  printf '%s\n' 'GAME_HOST=127.0.0.1' 'GAME_PORT=3001' > "$root/.env"
fi
ln -s "$root/.env" "$next/.env"
if ! node --env-file="$root/.env" -e 'process.exit(process.env.DATABASE_URL ? 0 : 1)'; then
  printf 'Set DATABASE_URL in %s before activating this release.\n' "$root/.env" >&2
  exit 1
fi
content_seed="$upload/season3-content"
mkdir "$content_seed"
tar -xf "$upload/season3-content.tar" -C "$content_seed"
(cd "$next" && corepack pnpm content:migrate --from-directory "$content_seed")

cat > "$unit_dir/autobattler.service" <<'UNIT'
[Unit]
Description=Autobattler game server

[Service]
Type=exec
WorkingDirectory=%h/autobattler/current/apps/server
Environment=NODE_ENV=production
ExecStart=%h/autobattler/node/bin/node --env-file=../../.env src/index.ts
Restart=on-failure
RestartSec=2

[Install]
WantedBy=default.target
UNIT
systemctl --user daemon-reload
systemctl --user enable autobattler.service

switch_release() {
  ln -s "$1" "$root/.current-$release"
  mv -Tf "$root/.current-$release" "$root/current"
}

previous=$(readlink "$root/current" || true)
port=$(node --env-file="$root/.env" -p 'process.env.GAME_PORT || 3001')
switch_release "$next"
if systemctl --user restart autobattler.service; then
  for attempt in {1..20}; do
    if health=$(curl -fs --max-time 2 "http://127.0.0.1:$port/api/health") &&
      [[ "$health" == '{"ok":true,'* ]] &&
      systemctl --user is-active --quiet autobattler.service; then
      printf '%s\n' "$health"
      printf '\nPublished %s\n' "$release"
      exit 0
    fi
    sleep 1
  done
fi

journalctl --user -u autobattler.service -n 30 --no-pager >&2 || true
if [[ -n "$previous" ]]; then
  switch_release "$previous"
  systemctl --user reset-failed autobattler.service || true
  systemctl --user restart autobattler.service
else
  systemctl --user stop autobattler.service
  rm "$root/current"
fi
exit 1
