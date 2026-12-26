#!/usr/bin/env bash
set -euo pipefail

release="${1:-local}"
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

docker build --file deploy/web.Dockerfile --tag "learn-programing-web:$release" .
docker build --file deploy/api.Dockerfile --tag "learn-programing-api:$release" .
