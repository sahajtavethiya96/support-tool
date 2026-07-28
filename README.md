# Support Tool

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

An open-source, self-hosted customer support ticketing system. Deploy it on your own infrastructure and handle customer support tickets without giving your data to a third party.

Built with Next.js, PostgreSQL, Drizzle ORM, and Better Auth.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [Docker (Self-Hosted)](#docker-self-hosted)
- [Deployment](#deployment)
- [Public API — Integrate With Your Website](#public-api--integrate-with-your-website)
- [Backup & Restore](#backup--restore)
- [Roles](#roles)
- [Migrating from Zammad](#migrating-from-zammad)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [License](#license)

---

## Features

- **Customer Portal** — Customers submit tickets with no account required. They receive a secure email link to view and reply to their tickets.
- **Agent Portal** — Support agents view, assign, filter, and respond to all tickets. Internal notes are hidden from customers.
- **Admin Portal** — Admins manage users, assign roles, and delete spam tickets.
- **Email Notifications** — Customers are notified when their ticket is created, when an agent replies, and when it is closed.
- **File Attachments** — JPG, PNG, PDF, ZIP, TXT up to 10 MB, max 5 per ticket.
- **Dashboard** — Ticket stats for agents and admins (open, in-progress, closed, average wait time).
- **Activity History** — Full audit trail per ticket (status changes, assignments, replies).
- **Role-Based Access** — Customer, Agent, and Admin roles with strict permission enforcement.
- **Public API** — Create and read tickets from your own website's backend via API-key-authenticated REST endpoints, so you can build a native support form on your own site. See [Public API](#public-api--integrate-with-your-website).

---

## Tech Stack

| Layer | Choice |
|-------|--------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Database | PostgreSQL |
| ORM | Drizzle ORM |
| Auth | Better Auth (Email & Password + Magic Link + Google OAuth) |
| Styling | Tailwind CSS v4 + shadcn/ui |
| Email | Nodemailer (SMTP) |
| Jobs | pg-boss |
| File Storage | Local filesystem (dev) / S3-compatible (prod) |

---

## Quick Start

> The fastest way to run a production instance is [Docker](#docker-self-hosted).
> The steps below are for local development without Docker.

### Prerequisites

- Node.js 22+
- pnpm 11+
- PostgreSQL 16+ — or use the bundled embedded Postgres (`pnpm db:local`)

### Setup

```bash
git clone https://github.com/your-org/support-tool
cd support-tool
pnpm install
cp .env.example .env
```

Edit `.env` — set `APP_SECRET` (32+ characters) and `NEXT_PUBLIC_APP_URL`. SMTP is optional
(without it, outgoing emails are logged to the worker console instead of delivered).

`DATABASE_URL` is also required, but `.env.example`'s default already points at
`localhost:5432` — matching the embedded Postgres `pnpm db:local` starts below — so leave
it as-is if you're using that. Only change it if you're pointing at your own PostgreSQL
instance instead.

```bash
pnpm db:local                 # optional: start an embedded Postgres on :5432
pnpm setup                    # run migrations + seed default statuses/categories
pnpm create:admin you@example.com "Your Name" "a-strong-password"
pnpm dev                      # runs Next.js + the background worker together
```

The password lets you sign in immediately with no SMTP configured. Omit it
to create a magic-link-only admin instead (see the tip below for how that
still works in dev without SMTP).

Open `http://localhost:3000`.

> **Tip:** during development every outgoing email's links are printed to the worker
> console, so you can click magic-link / ticket links without configuring SMTP.

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `APP_SECRET` | Yes | Random secret for signing sessions (min 32 chars) |
| `NEXT_PUBLIC_APP_URL` | Yes | Public URL of your deployment (e.g. `https://support.yourco.com`) |
| `SMTP_HOST` | No | SMTP server hostname (omit to log emails instead of sending) |
| `SMTP_PORT` | No | SMTP port (default: 587) |
| `SMTP_USER` | No | SMTP username |
| `SMTP_PASS` | No | SMTP password |
| `EMAIL_FROM` | No | From address for outgoing email |
| `GOOGLE_CLIENT_ID` | No | Google OAuth client ID — enables "Continue with Google" |
| `GOOGLE_CLIENT_SECRET` | No | Google OAuth client secret |
| `EMAIL_WEBHOOK_SECRET` | No | Shared secret for SMTP provider delivery webhooks |
| `NEXT_PUBLIC_PUSHER_BEAMS_INSTANCE_ID` | No | Pusher Beams instance id — enables browser/OS push for agents (baked in at build time) |
| `PUSHER_BEAMS_SECRET_KEY` | No | Pusher Beams secret key (server only) |
| `PUSHER_APP_ID` | No | Pusher Channels app id — enables real-time ticket list + live ticket detail updates (server only) |
| `NEXT_PUBLIC_PUSHER_KEY` | No | Pusher Channels app key (baked in at build time) |
| `PUSHER_SECRET` | No | Pusher Channels secret (server only) |
| `NEXT_PUBLIC_PUSHER_CLUSTER` | No | Pusher Channels cluster, e.g. `us2`, `eu` (baked in at build time) |
| `STORAGE_DRIVER` | No | File storage backend: `local` (default), `s3`, or `r2` — see [docs/file-uploads.md](docs/file-uploads.md) |
| `S3_BUCKET` / `S3_REGION` | If `STORAGE_DRIVER=s3` | Bucket + region. AWS credentials come from the standard AWS credential chain (`AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY`, an IAM role, or a shared profile) |
| `R2_BUCKET` / `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | If `STORAGE_DRIVER=r2` | Cloudflare R2 bucket + credentials |
| `STORAGE_PUBLIC_BASE_URL` | No | Optional CDN/custom domain bound to the S3/R2 bucket — only needed if other tooling reads the bucket directly; Support Tool itself never needs it |

> **File storage:** defaults to local disk at `./uploads`. In Docker this MUST be a
> persistent volume or every redeploy wipes uploaded files — the provided compose files
> already mount one. Cloud drivers (`s3`/`r2`) need no volume and work across multiple
> app replicas. Env vars for the selected driver are validated at boot, not on first
> upload. See [docs/file-uploads.md](docs/file-uploads.md).

> **Agent notifications:** customer replies notify agents **in-app** via the notification
> bell (no config needed). Configure the two `*_PUSHER_BEAMS_*` vars to also send OS-level
> push that works when the app is closed. See [docs/in-app-notifications.md](docs/in-app-notifications.md).
>
> **Real-time updates:** configure the four `PUSHER_*`/`NEXT_PUBLIC_PUSHER_*` Channels
> vars above (a *different* Pusher product from Beams — create a separate "Channels" app
> in the same dashboard) to make the agent ticket list and an open ticket detail page
> update live, with no manual refresh. Without them, both pages work exactly as before.
> See [docs/realtime-updates.md](docs/realtime-updates.md).

---

## Docker (Self-Hosted)

Two ways to run this, depending on whether you want Postgres bundled or you already
have your own hosted database (Neon, Supabase, RDS, etc.):

### Option A — Bundled Postgres (default, zero-config)

`docker-compose.yml` runs the full stack: PostgreSQL, the Next.js app, and the pg-boss
background worker.

```bash
cp .env.docker.example .env
# Set APP_SECRET (32+ chars) and NEXT_PUBLIC_APP_URL. DATABASE_URL is already
# pre-filled to match the bundled Postgres below — no edit needed.
docker compose up -d
```

### Option B — Your own external database

`docker-compose.external-db.yml` runs the same app + worker but with **no** bundled
Postgres service at all — use this file *instead of* `docker-compose.yml`, not
alongside it:

```bash
cp .env.docker.example .env
# Replace DATABASE_URL with your own connection string.
docker compose -f docker-compose.external-db.yml up -d
```

Every `docker compose` command below (`logs`, `down`, `run`, etc.) needs the same
`-f docker-compose.external-db.yml` flag if you're using Option B.

---

On startup a one-shot `migrate` service runs database migrations and seeds the default
statuses & categories before the app and worker start (against whichever database you
configured above). The app is served on **http://localhost:3000**. Uploaded attachments
persist in the `uploads` volume.

```bash
docker compose logs -f app worker     # follow logs
docker compose down                   # stop (data persists in volumes)
```

Then create your first admin — this is a deliberate, explicit step (not automatic on
startup) so you get immediate success/failure feedback right in your terminal, instead
of a failure silently happening inside a detached background service:

```bash
docker compose run --rm app pnpm create:admin you@example.com "Your Name" "a-strong-password"
```

Sign in at `/login` with that email and password. Omit the password argument to create a
magic-link-only admin instead (requires SMTP to be configured to sign in).

**Enabling Pusher Beams (OS push) or Pusher Channels (real-time updates) with Docker:**
just put all the `PUSHER_*`/`NEXT_PUBLIC_PUSHER_*` values in `.env` — the compose files
already wire the `NEXT_PUBLIC_*` ones into the build automatically (`build.args:` reads
straight from `.env`), no manual `--build-arg` flags needed:

```bash
docker compose build && docker compose up -d
```

`NEXT_PUBLIC_*` vars are baked into the browser bundle **once, at build time** — unlike
every other setting, changing one in `.env` later requires the same `build && up -d`
again to take effect. Restarting the container alone (`docker compose restart`) is not
enough.

---

## Deployment

### Railway / Render / Fly.io

1. Fork this repo.
2. Create a new project pointing at your fork.
3. Set all required environment variables.
4. Add a PostgreSQL add-on.
5. Deploy.

### VPS (manual)

1. Install Node.js 22, PostgreSQL 16, and pnpm.
2. Clone the repo, `pnpm install`, and set up `.env`.
3. Build and initialise:
   ```bash
   pnpm build
   pnpm setup            # migrations + seed
   pnpm create:admin you@example.com "Your Name" "a-strong-password"
   ```
4. Run **two** long-lived processes (e.g. with systemd, PM2, or `screen`):
   ```bash
   pnpm start            # Next.js app on :3000
   pnpm worker:start     # pg-boss background worker (emails, jobs)
   ```
5. Put Nginx (or Caddy) in front for TLS and proxy to `:3000`.

---

## Public API — Integrate With Your Website

Don't want to send customers through the customer portal form? Your own
website's backend can create and read tickets directly via a REST API, so
you can build a native "Contact Support" form/widget on your own site while
Support Tool handles the ticket, email notifications, and the customer's
reply portal behind the scenes.

1. Generate a key at `/admin/api-keys` (admin only) — shown once, so copy it
   immediately.
2. Call the API from your **backend** (server-to-server — never from the
   browser, or the key leaks to anyone who opens dev tools):

```bash
curl -X POST https://support.yourco.com/api/v1/tickets \
  -H "Authorization: Bearer stk_live_xxxxxxxxxxxxxxxxxxxxxxxx" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Jane Doe",
    "email": "jane@example.com",
    "subject": "Cannot log in",
    "description": "I get an error when I try to sign in.",
    "category": "bug"
  }'
```

The response includes a `portalUrl` — the customer gets it by email too, so
they can track and reply to the ticket without any extra work on your end.

Also available: `GET /api/v1/config` (valid category/priority/custom-field
slugs), `GET /api/v1/tickets/:id` (status lookup), `GET
/api/v1/tickets/:id/comments` (reply thread), and `GET
/api/v1/tickets?email=` (a customer's ticket history) — enough to build
"Submit a ticket" and "My Tickets" UI natively on your own site. Rate limit
is 100 requests/min per key.

An interactive API explorer (with a built-in "Test Request" client) is
available in-app at `/admin/api-keys/docs`, and the OpenAPI 3.1 spec is
downloadable at `GET /api/admin/api-keys/openapi` for Postman/Insomnia/etc.
Full reference, all fields, and current limitations (no attachments or
webhooks yet): [docs/api.md](docs/api.md).

---

## Backup & Restore

Backups are not automatic — set them up yourself. You need to back up the
**Postgres database** always, plus the **`support_tool_uploads` volume** if
you're using local file storage (not needed if you're on `s3`/`r2`, which are
already durable). See [docs/backup-and-restore.md](docs/backup-and-restore.md)
for `pg_dump`/`pg_restore` commands, a cron example, and full disaster
recovery steps.

---

## Roles

| Role | How to get it |
|------|---------------|
| Customer | No account needed — submits tickets via the public portal |
| Agent | Admin assigns it via the admin panel |
| Admin | Via `pnpm make:admin email@...` or promoted in admin panel |

---

## Migrating from Zammad

Two one-off, idempotent scripts pull historical data over from an existing Zammad
instance — safe to re-run, already-migrated data is never duplicated:

```bash
# 1) Agents/admins first, so replies and assignees link to a real account by email
ZAMMAD_BASE_URL=... ZAMMAD_API_TOKEN=... pnpm migrate:zammad:users

# 2) Tickets, comments, attachments, tags, and each ticket's assignee
ZAMMAD_BASE_URL=... ZAMMAD_API_TOKEN=... pnpm migrate:zammad
```

Run `migrate:zammad:users` before `migrate:zammad` for the most complete author
and assignee linking (running it after still works — it re-sweeps and backfills
both, which is the fix if migrated tickets show as Unassigned). Both scripts
support a `MIGRATION_DRY_RUN=1` preview and a `MIGRATION_LIMIT` to migrate in batches.
See [docs/commands.md](docs/commands.md) and [docs/deployment-and-zammad-migration.md](docs/deployment-and-zammad-migration.md)
for the full runbook.

---

## Documentation

Feature specs and internal architecture docs live in [`docs/`](docs/):

| Topic | Doc |
|-------|-----|
| Authentication | [docs/authentication.md](docs/authentication.md) |
| Customer Portal | [docs/customer-portal.md](docs/customer-portal.md) |
| Agent Portal | [docs/agent-portal.md](docs/agent-portal.md) |
| Admin Portal | [docs/admin-portal.md](docs/admin-portal.md) |
| Tickets | [docs/tickets.md](docs/tickets.md) |
| Public API | [docs/api.md](docs/api.md) |
| File Uploads | [docs/file-uploads.md](docs/file-uploads.md) |
| Email Notifications | [docs/email-notifications.md](docs/email-notifications.md) |
| In-App Notifications | [docs/in-app-notifications.md](docs/in-app-notifications.md) |
| Real-Time Updates | [docs/realtime-updates.md](docs/realtime-updates.md) |
| Permission Model | [docs/permission-model.md](docs/permission-model.md) |
| Dashboard | [docs/dashboard.md](docs/dashboard.md) |
| Database Schema | [docs/database-schema.md](docs/database-schema.md) |
| Design System | [docs/design-system.md](docs/design-system.md) |
| Backup & Restore | [docs/backup-and-restore.md](docs/backup-and-restore.md) |
| Commands Reference | [docs/commands.md](docs/commands.md) |
| Development Plan | [docs/development-plan.md](docs/development-plan.md) |

---

## Contributing

Contributions are welcome. Please open an issue before submitting a large PR. See
[CONTRIBUTING.md](CONTRIBUTING.md) for project layout, conventions, and how to get a
dev environment running.

---

## License

MIT — see [LICENSE](LICENSE).
