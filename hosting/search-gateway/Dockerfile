FROM node:24-alpine
WORKDIR /app
COPY api/ ./api/
COPY server.mjs ./server.mjs
USER node
ENV WAVE_SEARCH_HOST=0.0.0.0 WAVE_SEARCH_PORT=18788
EXPOSE 18788
CMD ["node", "server.mjs"]
