# syntax=docker/dockerfile:1
# server/Dockerfile — S5. Game server image for the owner's PC (and later a VPS). Build context = REPO ROOT:
#   docker compose -f server/docker-compose.yml build      (compose sets context: .. and this dockerfile)
# Only whitelisted files enter the context (server/Dockerfile.dockerignore): server code + the pure shared modules
# from js/ that the server imports. No secrets, no .env, no node_modules from the host, no user files.
#
# Base image: node:24-trixie-slim (Debian 13, glibc 2.41). NOT bookworm: the uWebSockets.js v20.71.0 linux binary
# needs glibc >= 2.38 and silently falls back to `ws` on bookworm (glibc 2.36). Pinned by digest (multi-arch index).
ARG NODE_IMAGE=node:24-trixie-slim@sha256:173f125896c3b47ddf056734c7ea789d04595a6a08769a8f78e0df642781fb66

FROM ${NODE_IMAGE} AS deps
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
# npm ci = exact lockfile (uWS tarball checked against its sha512); --ignore-scripts = no install script runs at all
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force

FROM ${NODE_IMAGE}
ENV NODE_ENV=production \
    IN_DOCKER=true \
    GAME_PORT=9100 \
    ADMIN_PORT=9101 \
    NODE_OPTIONS=--max-old-space-size=1536
WORKDIR /app/server
# shared pure modules (no three, no DOM) — copied at build time, never bind-mounted
COPY js/shared/ /app/js/shared/
COPY js/coach/catalog.js js/coach/progress.js /app/js/coach/
COPY js/terrain.js js/mapdata.js js/brands.js js/xsection.js js/passport3.js js/quest_mapbridge.js /app/js/
COPY js/passport3_core.js js/onboarding3.js js/quest3_adapters.js /app/js/
COPY js/weather.js js/i18n_weather.js js/game_time.js /app/js/
COPY js/v2/flag.js /app/js/v2/flag.js
COPY content/dot3q/ /app/content/dot3q/
COPY content/tour/ /app/content/tour/
COPY content/nq/board_templates.json /app/content/nq/board_templates.json
COPY content/nq/name_policy.json /app/content/nq/name_policy.json
COPY js/nq/board/rules.js /app/js/nq/board/rules.js
COPY js/nq/wall/wall.js /app/js/nq/wall/wall.js
COPY js/nq/tex/wall_tex.js /app/js/nq/tex/wall_tex.js
COPY content/nq/wall_seed.json /app/content/nq/wall_seed.json
COPY js/nq/site.js /app/js/nq/site.js
COPY content/talent/ /app/content/talent/
COPY js/talent/ /app/js/talent/
COPY js/talent/group/rank.js /app/js/talent/group/rank.js
COPY css/talent.css /app/css/talent.css
COPY assets/talent/ /app/assets/talent/
# Đợt 2 D2-10: js/shared/footprints.js (dời người kẹt trong nhà) giải mã RB + LM_POLY/LM_PARTS lúc khởi động
COPY js/buildings_real.js js/buildings_data.js js/landmark_polys.js js/rbdata.js /app/js/
COPY --from=deps /app/server/node_modules ./node_modules
# server code (+ admin page / chat filter lists when present; see the .dockerignore whitelist)
COPY server/ ./
# Fail the BUILD (not the first start) if an import is missing from the image: linking main.js resolves the whole
# static import graph; main.js only starts a server when run directly, so importing it has no side effect.
# Also prints whether uWebSockets.js loads (it must on trixie; otherwise the server uses the ws fallback).
RUN node --input-type=module -e "await import('/app/server/src/main.js'); const { createRequire } = await import('node:module'); try { createRequire('/app/server/package.json')('uWebSockets.js'); console.log('uWS: OK'); } catch (e) { console.log('uWS: NOT LOADABLE, ws fallback:', e.message); }" \
 && chmod -R a-w /app \
 && mkdir -p /data && chown node:node /data
# /data = DATA_DIR (compose mounts the named volume "gamedata" here; a fresh volume copies this owner): the owner's
# chat-filter edits from the admin page and the run marker used for crash alerts survive restarts
USER node
EXPOSE 9100 9101
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=3 CMD ["node", "/app/server/ops/healthcheck.mjs"]
STOPSIGNAL SIGTERM
# Mã bản dựng (git rev-parse --short HEAD, "+" = có sửa chưa commit) — mo-may-chu.ps1 truyền vào; /healthz trả "build" để
# script so với mã trên máy (vòng sửa 1 MP-2b, DEPLOY-VERSION-GAP). Đặt CUỐI để không phá bộ nhớ đệm của các lớp trên.
ARG HPMP_BUILD=dev
ENV HPMP_BUILD=${HPMP_BUILD}
CMD ["node", "/app/server/ops/container-main.mjs"]
