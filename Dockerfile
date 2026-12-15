FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates \
    && python3 -m venv /opt/wave-ytdlp \
    && /opt/wave-ytdlp/bin/pip install --no-cache-dir --no-deps yt-dlp==2026.12.12 \
    && rm -rf /var/lib/apt/lists/*
ENV WAVE_YTDLP_BIN=/opt/wave-ytdlp/bin/yt-dlp
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force && mkdir -p /data && chown node:node /data
COPY --from=build /app/dist ./dist
COPY api ./api
COPY db ./db
COPY src ./src
USER node
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 DATA_DIR=/data/pg BACKUP_DIR=/data/backups
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=6s --retries=3 CMD node -e "fetch('http://127.0.0.1:8787/api/health').then(r=>process.exit(r.ok?0:1))"
CMD ["node","api/server.ts","--static"]
