#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 ]]; then
  echo "Usage: $0 user@host path/to/ssh-key" >&2
  exit 2
fi

target=$1
key=$2
if [[ $key != /* ]]; then
  key="$PWD/$key"
fi
ssh_options=(-o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -i "$key")
cd "$(dirname "$0")/../.."

corepack pnpm install --frozen-lockfile
corepack pnpm --filter '@autobattler/server...' -r typecheck
corepack pnpm --filter '@autobattler/server...' -r test

release="$(git rev-parse --short HEAD)-$(date -u +%Y%m%dT%H%M%SZ)-$$"
bundle=$(mktemp -d)
trap 'rm -rf "$bundle"' EXIT

# Match the historical inputs used by content:migrate in a Git checkout.
git -c core.autocrlf=false -c core.eol=lf archive --format=tar --output="$bundle/season3-content.tar" \
  8819cf3fa0975e89f140d6961980c73555887103:packages/content/src \
  season3-heroes.json season3-non-shop.json season3-recruits.json

git ls-files -z --cached --others --exclude-standard -- package.json pnpm-lock.yaml pnpm-workspace.yaml apps/server packages | \
  while IFS= read -r -d '' path; do
    if [[ -f "$path" ]]; then printf '%s\0' "$path"; fi
  done | \
  LC_ALL=C COPYFILE_DISABLE=1 tar --no-xattrs -cf "$bundle/source.tar" --null -T -
ssh "${ssh_options[@]}" "$target" "umask 077; mkdir -p ~/autobattler/uploads; mkdir ~/autobattler/uploads/$release"
if ! scp "${ssh_options[@]}" "$bundle/source.tar" "$bundle/season3-content.tar" "$target:autobattler/uploads/$release/"; then
  ssh "${ssh_options[@]}" "$target" "rm -rf ~/autobattler/uploads/$release"
  exit 1
fi
ssh "${ssh_options[@]}" "$target" "bash -s -- $release" < tools/deploy/activate.sh
