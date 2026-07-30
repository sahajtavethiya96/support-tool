# syntax=docker/dockerfile:1
#
# Single image, three roles — the compose files run it as `app` (pnpm start),
# `worker` (pnpm worker:start) and the one-shot `migrate` (pnpm setup).
# Keep it that way: one build, one image tag, three commands.
#
# Build locally:
#   DOCKER_BUILDKIT=1 docker build -t support-tool:latest .
# Or just `docker compose build` — the compose files pass the NEXT_PUBLIC_*
# build args from .env for you.

# Base image is pinned by digest so a rebuild six months from now produces the
# same base layer. Re-pin with:
#   docker buildx imagetools inspect node:22-alpine --format '{{.Manifest.Digest}}'
# Override without editing this file:
#   docker build --build-arg NODE_IMAGE=node:22-alpine@sha256:<new> .
ARG NODE_IMAGE=node:22-alpine@sha256:16e22a550f3863206a3f701448c45f7912c6896a62de43add43bb9c86130c3e2

# ── Base: pnpm activated once, shared by every stage ──────────────────────────
FROM ${NODE_IMAGE} AS base
# COREPACK_HOME lives outside /root so the unprivileged runtime user can read
# the activated pnpm. Without it, `pnpm start` as `node` fails on /root perms.
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    COREPACK_HOME=/opt/corepack \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    COREPACK_ENABLE_AUTO_PIN=0 \
    NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
# package.json is copied here (not just in `deps`) so `corepack install` can read
# its `packageManager` field — pnpm is then downloaded exactly once, in this
# layer, and reused by deps/prod-deps/build/runner.
COPY package.json ./
RUN corepack enable \
  && corepack install \
  && chmod -R a+rX "$COREPACK_HOME"

# pnpm 11 re-verifies (and silently re-installs) node_modules against the
# lockfile the first time you run a script after they drift. A production
# container must never mutate its own dependency tree at boot — especially not
# this one, whose runtime node_modules is deliberately prod-only. Belt and
# braces: an env var (immune to `COPY . .`) plus a project .npmrc.
ENV npm_config_verify_deps_before_run=false
RUN printf 'verify-deps-before-run=false\n' > /app/.npmrc

# ── Full dependency tree (dev + prod) — only used to build ────────────────────
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
# -- on ubuntu server its need, do not remove
ENV NODE_OPTIONS="--max-old-space-size=512"
# Build scripts are allow-listed in pnpm-workspace.yaml (`allowBuilds:`), which
# is why that file is copied above — no `dangerouslyAllowAllBuilds` needed.
# The store cache mount makes repeat builds skip the network entirely.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store,sharing=locked \
    pnpm install --frozen-lockfile --network-concurrency=1 --child-concurrency=1

# ── Production-only dependency tree — what actually ships ─────────────────────
# Drops typescript, biome, tailwind, embedded-postgres (which bundles a whole
# PostgreSQL server) and friends. drizzle-kit is a *runtime* dependency here,
# not a dev one — the `migrate` service shells out to it — so it lives in
# package.json `dependencies` and survives this prune.
FROM base AS prod-deps
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
ENV NODE_OPTIONS="--max-old-space-size=512"
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store,sharing=locked \
    pnpm install --frozen-lockfile --prod --network-concurrency=1 --child-concurrency=1

# ── Build the Next.js app ─────────────────────────────────────────────────────
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Placeholder env so `next build` passes env validation. Real values are
# provided at runtime; NEXT_PUBLIC_APP_URL is read server-side at request time.
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
ENV APP_SECRET=build-time-placeholder-secret-not-used-at-runtime
ENV NEXT_PUBLIC_APP_URL=http://localhost:3000
# Optional: bake the Pusher Beams instance id into the client bundle (NEXT_PUBLIC_*
# vars are inlined at build time). Pass with:
#   docker compose build --build-arg NEXT_PUBLIC_PUSHER_BEAMS_INSTANCE_ID=xxxxxxxx
ARG NEXT_PUBLIC_PUSHER_BEAMS_INSTANCE_ID=""
ENV NEXT_PUBLIC_PUSHER_BEAMS_INSTANCE_ID=$NEXT_PUBLIC_PUSHER_BEAMS_INSTANCE_ID
# Optional: bake the Pusher Channels key/cluster into the client bundle (a
# different Pusher product from Beams above — enables real-time ticket
# updates). Pass with:
#   docker compose build --build-arg NEXT_PUBLIC_PUSHER_KEY=xxxxxxxx --build-arg NEXT_PUBLIC_PUSHER_CLUSTER=us2
ARG NEXT_PUBLIC_PUSHER_KEY=""
ENV NEXT_PUBLIC_PUSHER_KEY=$NEXT_PUBLIC_PUSHER_KEY
ARG NEXT_PUBLIC_PUSHER_CLUSTER=""
ENV NEXT_PUBLIC_PUSHER_CLUSTER=$NEXT_PUBLIC_PUSHER_CLUSTER
RUN pnpm build

# ── Runtime image (serves app or runs worker / migrations) ────────────────────
FROM base AS runner
ENV NODE_ENV=production \
    HOME=/home/node

# tini reaps zombies and forwards signals to the whole process group (-g), so
# `docker compose stop` shuts Next/the worker down cleanly instead of waiting
# out the 10s SIGKILL timer. su-exec drops root in the entrypoint.
RUN apk add --no-cache tini su-exec

# Ordered cheapest-invalidated first: deps change on lockfile edits, source on
# every commit, .next on every build.
COPY --from=prod-deps /app/node_modules ./node_modules
# Source is needed at runtime for the pg-boss worker (tsx) and drizzle migrations.
COPY . .
COPY --from=build --chown=node:node /app/.next ./.next
# Re-assert in case the repo ever grows its own .npmrc and `COPY . .` wins.
RUN printf 'verify-deps-before-run=false\n' >> /app/.npmrc

# Next writes its ISR/image cache into .next at runtime, and uploads land here
# when STORAGE_DRIVER=local.
RUN mkdir -p /app/uploads && chown node:node /app/uploads

COPY --chmod=0755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
# Defensive: this repo is developed on Windows, and a CRLF shebang makes the
# script unexecutable inside the container.
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh

# Overridable by CI (docker/metadata-action passes its own --label values).
LABEL org.opencontainers.image.title="Support Tool" \
      org.opencontainers.image.description="Open-source, self-hosted customer support ticketing system." \
      org.opencontainers.image.source="https://github.com/sahajtavethiya96/support-tool" \
      org.opencontainers.image.url="https://github.com/sahajtavethiya96/support-tool" \
      org.opencontainers.image.licenses="MIT"

EXPOSE 3000
# The entrypoint chowns the uploads volume then drops to the `node` user before
# exec'ing whatever CMD/compose `command:` asks for.
ENTRYPOINT ["/sbin/tini", "-g", "--", "docker-entrypoint.sh"]
# Overridden per-service in docker-compose (app / worker / migrate).
CMD ["pnpm", "start"]
