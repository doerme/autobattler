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
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build

release="$(git rev-parse --short HEAD)-$(date -u +%Y%m%dT%H%M%SZ)-$$"
bundle=$(mktemp -d)
trap 'rm -rf "$bundle"' EXIT

git ls-files -z --cached --others --exclude-standard -- package.json pnpm-lock.yaml pnpm-workspace.yaml apps/server packages | \
  LC_ALL=C COPYFILE_DISABLE=1 tar --no-xattrs -cf "$bundle/source.tar" --null -T -
LC_ALL=C COPYFILE_DISABLE=1 tar --no-xattrs -cf "$bundle/client.tar" -C apps/client dist
ssh "${ssh_options[@]}" "$target" "umask 077; mkdir -p ~/autobattler/uploads; mkdir ~/autobattler/uploads/$release"
if ! scp "${ssh_options[@]}" "$bundle/source.tar" "$bundle/client.tar" "$target:autobattler/uploads/$release/"; then
  ssh "${ssh_options[@]}" "$target" "rm -rf ~/autobattler/uploads/$release"
  exit 1
fi
ssh "${ssh_options[@]}" "$target" "bash -s -- $release" < tools/deploy/activate.sh
