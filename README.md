# Athlete Flow

Real-time athlete monitoring platform for soccer coaches managing age-group
squads. Coaches organise athletes into groups, track performance across
training sessions, and watch live physiological data from a wearable sensor
while athletes train.

## Highlights

- **Role-based dashboards** — separate views for coaches, athletes, and club
  admins, all served from the same Next.js app.
- **Group management** — organise athletes into age-category squads (U15, U17,
  U19, Senior) and schedule sessions per group.
- **Performance analytics** — heart-rate, cardio/muscle load, distance, VO2max,
  and ACWR-based alert levels trended over time.
- **Live training panel** — single-page, real-time stream of the athlete's
  heart rate (Polar OH1), body-surface temperature (MLX90614), and motion
  (MPU-6050 step / distance / speed) during a session. Coaches can follow
  athletes training live from their own dashboard.
- **Session import** — Excel / PDF ingestion for historical session data
  (including ZIP bundles of per-athlete exports), plus body-composition import.
- **Export** — PDF and Excel reports per athlete, per group, and per session.
- **Wellness + alerts** — athletes submit self-reports, coaches get
  notifications, and system alerts flag training-load spikes.
- **AI features** (optional, need `ANTHROPIC_API_KEY`) — a coach chatbot that
  answers questions about the squad's data, and per-athlete nutrition
  recommendations. Without the key the chatbot is disabled and nutrition
  falls back to rule-based recommendations.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4, shadcn/ui, Tabler Icons |
| Auth | better-auth |
| ORM | Prisma 7 |
| Database | PostgreSQL 16 |
| Charts | Recharts |
| AI | Anthropic Claude API (`@anthropic-ai/sdk`) |
| Export | pdfkit (PDF), exceljs (Excel) |
| Tests | Vitest |
| Hardware | ESP32-C3 PRO MINI + Polar OH1 (BLE) + MLX90614 (I2C) + MPU-6050 (I2C) |
| Firmware transport | WiFi HTTP → Next.js ingest endpoint |
| DevOps | Docker + Docker Compose |

## Architecture at a glance

```
┌──────────────┐    BLE     ┌─────────────────┐    WiFi HTTP    ┌───────────────┐
│  Polar OH1   │ ─────────▶ │  ESP32-C3 PRO   │ ──────────────▶ │  Next.js app  │
│ (HR monitor) │            │  + MLX90614     │  POST /esp32/   │  (ingest +    │
└──────────────┘            │  + MPU-6050     │  ingest         │   SSE fan-out)│
                            └─────────────────┘                 └───────┬───────┘
                                                                        │ SSE
                                                                        ▼
                                                                ┌───────────────┐
                                                                │  Browser UI   │
                                                                │ (LiveTraining │
                                                                │     Panel)    │
                                                                └───────────────┘
```

The ESP32 talks to the Next.js app directly over WiFi — no host-side Bluetooth
bridge or extra service is needed.

## Getting started

Two separate guides live in [docs/](docs/):

- **[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)** — run the web app locally with
  Docker, seed the database, log in with test credentials. Start here if you
  just want to review the app.
- **[docs/HARDWARE.md](docs/HARDWARE.md)** — flash the wristband firmware,
  pair the Polar OH1, and stream live data from the ESP32. Optional — the web
  app works end-to-end with seeded data alone.

Quick start (details in DEVELOPMENT.md):

```bash
cp .env.example .env          # then fill in the secrets
docker compose up -d
docker compose exec app npx prisma db push
docker compose exec app npm run db:seed
```

Then open <http://localhost:3000>.

## Dev credentials (seeded)

After running the seed you can log in with any of:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@athleteflow.com` | `Admin123!` |
| Coach | `coach@athleteflow.com` | `Coach123!` |
| Athlete (Popescu, wired to the wristband) | `athlete@athlete.com` | `athlete` |
| Other athletes | `<firstname>.<lastname>@athleteflow.local` | `Athlete123!` |

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for the full setup.

## Project layout

```
athlete-flow/
├── app/                  # Next.js App Router (pages + API routes under app/api)
├── components/           # React components
├── lib/                  # Auth, Prisma singleton, AI helpers, utilities
├── prisma/
│   ├── schema.prisma     # Database schema
│   ├── seed.ts           # Programmatic seed (recommended)
│   ├── seed-presentation.ts  # Larger demo dataset (wipes domain data)
│   ├── fix-conditions.ts # One-off data fix for wellness conditions
│   └── seed.sql          # SQL dump of a freshly seeded DB (shortcut)
├── __tests__/            # Vitest unit tests
├── arduino_esp32/        # Wristband firmware (ESP32-C3; Arduino IDE or PlatformIO)
├── fake-live-feed.mjs    # Simulates the wristband for testing without hardware
└── docs/
    ├── DEVELOPMENT.md
    └── HARDWARE.md
```

## License

This project is an academic work (BSc thesis, UTCN). No open-source license
is granted by default — contact the author before reuse.
