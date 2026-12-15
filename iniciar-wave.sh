#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
[ -d node_modules ] || npm ci
[ -f dist/index.html ] || npm run build
# Audio completo con yt-dlp (uso personal, en este ordenador).
if ! command -v yt-dlp >/dev/null 2>&1 && [ ! -x ./yt-dlp ]; then
  echo "Descargando yt-dlp..."
  case "$(uname -s)" in Darwin) f=yt-dlp_macos;; *) f=yt-dlp_linux;; esac
  curl -fsSL "https://github.com/yt-dlp/yt-dlp/releases/latest/download/$f" -o yt-dlp && chmod +x yt-dlp
fi
if [ ! -f .env ]; then
  bin=$(command -v yt-dlp || echo "$PWD/yt-dlp")
  printf 'WAVE_YTDLP_SEARCH=1\nWAVE_YTDLP_BIN=%s\nWAVE_YTDLP_ARGS=--js-runtimes node\nWAVE_PUBLIC_API_URL=http://127.0.0.1:8787/api\n' "$bin" > .env
fi
exec npm run local
