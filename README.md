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
  (MPU-6050 step / distance / speed) during a session.
- **Session import** — Excel / PDF ingestion for historical session data
  (including ZIP bundles of per-athlete exports).
- **Wellness + alerts** — athletes submit self-reports, coaches get
  notifications, and system alerts flag training-load spikes.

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

There is also a legacy FastAPI service (`python-service/`) that used to handle
the Polar and ESP32 connections before the firmware moved them on-device. It is
no longer required for the live training path but remains in the repo for
reference.

## Getting started

Two separate guides live in [docs/](docs/):

- **[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)** — run the web app locally with
  Docker, seed the database, log in with test credentials. Start here if you
  just want to review the app.
- **[docs/HARDWARE.md](docs/HARDWARE.md)** — flash the wristband firmware,
  pair the Polar OH1, and stream live data from the ESP32. Optional — the web
  app works end-to-end with seeded data alone.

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
├── app/                  # Next.js App Router (pages + API routes)
├── components/           # React components
├── lib/                  # Auth, Prisma singleton, small utilities
├── prisma/
│   ├── schema.prisma     # Database schema
│   ├── seed.ts           # Programmatic seed (recommended)
│   └── seed.sql          # SQL dump of a freshly seeded DB (shortcut)
├── arduino_esp32/        # Wristband firmware (ESP32-C3, Arduino)
├── python-service/       # Legacy FastAPI BLE/serial service (optional)
└── docs/
    ├── DEVELOPMENT.md
    └── HARDWARE.md
```

## License

This project is an academic work (BSc thesis, UTCN). No open-source license
is granted by default — contact the author before reuse.
