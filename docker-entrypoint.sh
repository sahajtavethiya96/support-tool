#!/bin/sh
# Drops root before running the app / worker / migrate command.
#
# We can't simply `USER node` in the Dockerfile: /app/uploads is a named volume
# (support_tool_uploads) and existing self-hosted installs already have it
# root-owned from earlier image versions. Switching the process to `node`
# without fixing ownership first would break every file upload on upgrade.
#
# So: start as root, fix the volume's ownership if it needs it, then drop.
# Operators who prefer no root at all can set `user: "1000:1000"` on the
# services in docker-compose.yml — this script then just execs the command.
set -e

if [ "$(id -u)" = "0" ]; then
  NODE_UID="$(id -u node)"
  if [ -d /app/uploads ] && [ "$(stat -c %u /app/uploads)" != "$NODE_UID" ]; then
    echo "==> Taking ownership of /app/uploads for the 'node' user…"
    chown -R node:node /app/uploads || echo "==> WARNING: chown of /app/uploads failed; uploads may be read-only."
  fi
  exec su-exec node "$@"
fi

exec "$@"
