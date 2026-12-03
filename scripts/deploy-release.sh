#!/usr/bin/env bash
# Build a new release before switching the running service to it.
set -euo pipefail

release_root=$(realpath "${1:?Release root required}")
tag=${2:?Release tag required}
origin=${3:?Production HTTPS origin required}
[[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]
[[ -f "$release_root/shared/.env" ]]
[[ $(node -p 'process.versions.node.split(".")[0]') == 22 ]]

mkdir -p "$release_root/releases"
release=$(mktemp -d "$release_root/releases/$tag.XXXXXXXX")
git archive HEAD | tar -x -C "$release"
cd "$release"
npm ci --include=dev
npm run build

ln -s "$release_root/shared/.env" .env
export NODE_ENV=production SEED_DEMO=false
node --env-file=.env --input-type=module -e '
  const expected = new URL(process.argv[1]);
  if (expected.protocol !== "https:" || expected.href !== expected.origin + "/" ||
      new URL(process.env.APP_BASE_URL).origin !== expected.origin ||
      process.env.DATABASE_PROVIDER !== "postgresql") {
    throw new Error("Production requires the matching HTTPS origin and PostgreSQL");
  }
' "$origin"
npx --no-install prisma migrate deploy --schema apps/server/prisma/schema.prisma
npm run db:reference

current="$release_root/current"
previous=''
if [[ -L "$current" ]]; then
  previous=$(realpath "$current")
elif [[ -e "$current" ]]; then
  echo 'The current release path must be a symlink.' >&2
  exit 1
fi

point_current() {
  local staged_link="${release}.link"
  ln -s "$1" "$staged_link"
  mv -Tf "$staged_link" "$current"
}

point_current "$release"
if systemctl --user restart letsplay.service && npm run smoke -- "$origin" "$tag"; then
  exit 0
fi

echo 'Release activation failed.' >&2
if [[ -n "$previous" ]]; then
  point_current "$previous"
  systemctl --user restart letsplay.service
else
  systemctl --user stop letsplay.service
  unlink "$current"
fi
exit 1
