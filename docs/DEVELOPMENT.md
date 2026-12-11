# Development setup

This guide walks you through running Athlete Flow locally so you can log in,
poke around the UI, and make changes. Hardware is **not** required — the app
works end-to-end against seeded data.

If you do want to test with the physical wristband too, see
[HARDWARE.md](HARDWARE.md) **after** you have the web app running.

## Prerequisites

- **Docker Desktop** (or Docker Engine + Compose v2) — this runs Postgres, the
  Next.js app, and Prisma Studio.
- **Node.js 20+** — optional, only needed if you want to run `prisma`, `tsx`,
  or scripts on the host instead of inside the container.

Everything else (Postgres 16, Next.js, Prisma Studio) is provided by
`docker-compose.yaml`.

## 1. Clone and configure

```bash
git clone <repo-url> athlete-flow
cd athlete-flow
cp .env.example .env
```

Open `.env` and fill in the two secrets:

```bash
# Generate a random 64-char hex string for each
openssl rand -hex 32
```

Paste the first value into `BETTER_AUTH_SECRET` and the second into
`ESP32_INGEST_SECRET`. The remaining defaults (Postgres URL,
`BETTER_AUTH_URL=http://localhost:3000`) work out of the box.

**Optional — AI features.** The coach chatbot and the AI nutrition
recommendations call the Anthropic API. To enable them, put an API key from
<https://console.anthropic.com> into `ANTHROPIC_API_KEY`. Without it the app
still runs: the chatbot answers "AI assistant not configured" and nutrition
falls back to rule-based recommendations.

## 2. Start the stack

```bash
docker compose up -d
```

Services:

| Service | Port | What it does |
|---|---|---|
| `db` | 5432 | PostgreSQL 16 |
| `app` | 3000 | Next.js dev server |
| `studio` | 5555 | Prisma Studio (optional visual DB inspector) |

The Next.js container auto-installs dependencies on first boot. Watch the
logs:

```bash
docker compose logs -f app
```

Wait until you see `✓ Ready in …ms` before continuing.

## 3. Create the schema and seed data

You have two options:

### Option A — run the TypeScript seed (recommended)

```bash
docker compose exec app npx prisma db push
docker compose exec app npm run db:seed
```

This creates the schema, then seeds 1 admin, 1 coach, 22 athletes across 4
groups (U15, U17, U19, Senior), sample training sessions, and measurements.
It is idempotent — you can re-run it safely.

### Option B — restore the bundled SQL dump

Faster if you don't want to touch Node tooling:

```bash
docker compose exec -T db psql -U postgres -d athlete_flow < prisma/seed.sql
```

The SQL dump is a snapshot of option A applied against an empty database. It
uses `DROP TABLE IF EXISTS … CASCADE` so it is safe to re-run.

### Option C — larger presentation dataset

```bash
docker compose exec app npx prisma db push
docker compose exec app npx tsx prisma/seed-presentation.ts
```

Builds a richer demo database: 6 groups, ~32 athletes, 90 days of sessions,
wellness reports, nutrition recommendations, and unread coach notifications.
It **wipes** existing domain data (sessions, athletes, groups, measurements)
before seeding.

## 4. Log in

Open <http://localhost:3000> and sign in with one of:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@athleteflow.com` | `Admin123!` |
| Coach | `coach@athleteflow.com` | `Coach123!` |
| Athlete (Popescu, wired to the wristband) | `athlete@athlete.com` | `athlete` |
| Other athletes | `<firstname>.<lastname>@athleteflow.local` | `Athlete123!` |

The coach account owns all four groups and every seeded athlete. Start there
if you want to see the full dashboard.

## 5. (Optional) Prisma Studio

Prisma Studio is a browser DB inspector:

<http://localhost:5555>

Use it to tweak seeded data, inspect sessions, or reset specific rows without
touching SQL.

## Common tasks

### Reset the database

Destructive. Use when seed state drifts:

```bash
docker compose down -v    # -v also drops the Postgres volume
docker compose up -d
docker compose exec app npx prisma db push
docker compose exec app npm run db:seed
```

### Edit the schema

1. Change `prisma/schema.prisma`.
2. Apply: `docker compose exec app npx prisma db push`.
3. Regenerate the client: `docker compose exec app npx prisma generate`.
4. If Next.js' type cache is stale, clear `.next/`:
   `docker compose exec app rm -rf .next`.

This project uses `prisma db push`, not `prisma migrate` — simpler during
academic development, but migrations are **not** tracked.

### Run tests

```bash
docker compose exec app npm test
```

Vitest runs the unit suite under `__tests__/`. No live DB required — the
tests mock Prisma.

### Simulate the wristband

To test the live training panel without hardware, run the fake feed on the
host while the app is up:

```bash
node fake-live-feed.mjs              # athleteId=1, http://localhost:3000
ATHLETE_ID=3 node fake-live-feed.mjs # another athlete
```

It POSTs synthetic heart rate, temperature, steps, distance, and speed to
`/api/esp32/ingest` every 500 ms. The script does not read `.env`: if your
`ESP32_INGEST_SECRET` differs from the default baked into the script, pass it
explicitly (`ESP32_INGEST_SECRET=<value> node fake-live-feed.mjs`). Stop it
with Ctrl+C.

### Stop everything

```bash
docker compose down        # keep the Postgres volume
docker compose down -v     # also wipe the DB
```

## Troubleshooting

### "Port 3000/5432/5555 already in use"

Something else on your machine is bound to that port. Either stop it, or edit
the `ports:` mapping in `docker-compose.yaml` to use a different host port.

### "Prisma client not generated"

```bash
docker compose exec app npx prisma generate
```

Re-run after any schema change.

### The UI builds but pages 500 on first load

Usually a `.next/` cache that predates a schema change. Clear it:

```bash
docker compose exec app rm -rf .next
docker compose restart app
```

### Seed fails with "User already exists"

Seed is mostly idempotent, but if you have half-seeded state you can reset
with `docker compose down -v` and try again.

### I can't log in as the old coach I used to have locally

If you previously seeded with a personal email (pre-handoff version), the new
seed uses `coach@athleteflow.com`. Either reset the DB (see *Reset the
database*) or edit `prisma/seed.ts` back to your email.

## What's **not** required for a code review

- An Anthropic API key. Only the chatbot and AI nutrition need it.
- The hardware wristband is optional. The live training panel will show
  "Waiting for wristband…" if no device is connected; everything else works
  unchanged.
