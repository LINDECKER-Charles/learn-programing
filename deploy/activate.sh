#!/usr/bin/env bash
set -euo pipefail

release="${1:?Indiquer le SHA de la livraison}"
[[ "$release" =~ ^[0-9a-f]{40}$ ]] || {
  echo "Le SHA de la livraison doit contenir 40 caractères hexadécimaux." >&2
  exit 1
}

app_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
cd -- "$app_dir"
exec 9>.deploy.lock
flock -x 9

docker network inspect edge >/dev/null

apply_release() {
  local revision="$1"
  RELEASE="$revision" docker compose --env-file "$app_dir/.env" \
    --file "$app_dir/releases/$revision/compose.yaml" \
    up --detach --wait --wait-timeout 60 --pull never
}

previous=""
if [[ -f current-release ]]; then
  read -r previous < current-release
fi

if ! apply_release "$release"; then
  if [[ "$previous" =~ ^[0-9a-f]{40}$ && "$previous" != "$release" ]]; then
    echo "La livraison a échoué. Retour à $previous." >&2
    apply_release "$previous"
  fi
  exit 1
fi

printf '%s\n' "$release" > current-release.tmp
mv -- current-release.tmp current-release
