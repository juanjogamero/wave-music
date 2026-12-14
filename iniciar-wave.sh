#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
[ -d node_modules ] || npm ci
[ -f dist/index.html ] || npm run build
exec npm run local
