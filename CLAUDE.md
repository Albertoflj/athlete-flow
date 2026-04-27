# Athlete Flow — CLAUDE.md

## Project Overview

**Athlete Flow** is a real-time athlete monitoring platform built for soccer coaches managing age-group squads (U15, U17, U19, Senior). Coaches can track athlete performance metrics, manage training sessions, and monitor live physiological data from wearable sensors and IoT hardware.

### User Roles
- **Coach** — manages groups, imports sessions, views dashboards, receives alerts
- **Athlete** — views personal performance history and stats
- **Admin** — future role, not yet implemented

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.1.1 (App Router), React 19 |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4, shadcn/ui, Tabler Icons |
| Auth | better-auth |
| ORM | Prisma 7 |
| Database | PostgreSQL 16 |
| Charts | Recharts |
| Hardware | ESP32-C3 PRO MINI (BLE central → Polar OH1) + MLX90614 (I2C body temp) + MPU-6050 (I2C IMU) |
| Firmware transport | WiFi HTTP → Next.js ingest endpoint |
| DevOps | Docker + Docker Compose |

---

## File Structure

```
athlete-flow/
├── app/                        # Next.js App Router
│   ├── api/                    # API routes
│   │   ├── auth/[...all]/      # better-auth catch-all
│   │   ├── athlete/
│   │   │   ├── me/             # Current athlete profile (GET)
│   │   │   ├── devices/        # Athlete device config (GET + PUT, ?athleteId=)
│   │   │   └── sessions/       # Save live training session (POST)
│   │   ├── esp32/
│   │   │   ├── ingest/         # POST: ESP32 → app reading ingest (Bearer auth)
│   │   │   └── live/           # SSE: live readings per athlete (?athleteId=)
│   │   ├── groups/             # Groups list
│   │   ├── profile/            # Get/update user profile
│   │   └── profile-setup/      # Post-signup profile setup
│   ├── dashboard/
│   │   ├── page.tsx            # Role-based dashboard (Coach/Athlete)
│   │   └── groups/[slug]/
│   │       ├── page.tsx        # Group detail + athlete roster
│   │       └── athletes/[athleteId]/page.tsx  # Athlete detail + charts + live panel
│   ├── sign-in/page.tsx
│   ├── sign-up/page.tsx        # Includes role selection
│   ├── profile-setup/page.tsx
│   └── esp32-test/page.tsx     # Dev-only live ingest viewer
│
├── components/
│   ├── dashboard/
│   │   ├── CoachView.tsx       # Coach dashboard (groups overview)
│   │   ├── AthleteView.tsx     # Athlete dashboard (personal stats + live panel)
│   │   └── DashboardHeader.tsx
│   ├── athletes/
│   │   └── athlete-charts.tsx  # HR, load, distance, VO2max charts
│   ├── sensors/
│   │   └── LiveTrainingPanel.tsx  # Live training UI (setup → idle → training → done)
│   ├── LogInOut.tsx
│   └── ui/                     # shadcn/ui component library
│
├── lib/
│   ├── auth.ts                 # better-auth server config
│   ├── auth-client.ts          # better-auth client
│   ├── prisma.ts               # Prisma client singleton
│   └── utils.ts
│
├── prisma/
│   ├── schema.prisma           # Database schema
│   ├── seed.ts                 # Seed with coach + 22 athletes + sessions
│   ├── seed.sql                # Snapshot SQL dump of a freshly seeded DB
│   └── migrations/             # Migration history
│
└── arduino_esp32/
    ├── arduino_esp32.ino       # Older firmware (USB serial) — kept for reference
    └── polar_ble_test/
        └── polar_ble_test.ino  # Active wristband firmware (BLE Polar + WiFi POST)
```

---

## Database Schema

### Enums
```
Role:             ADMIN | COACH | ATHLETE | UNDETERMINED
AgeCategory:      U15 | U17 | U19 | SENIOR
SessionType:      TRAINING | MATCH | TEST
WeatherCondition: CLEAR | CLOUDY | RAIN | SNOW | WIND | EXTREME_HEAT | EXTREME_COLD
AlertLevel:       NORMAL | ACCUMULATION | SYSTEMIC_ALERT | CRITICAL
Gender:           MALE | FEMALE
```

### Core Models
- **User** — base account with role
- **Coach** — coach profile, linked to User
- **Athlete** — athlete profile, linked to User + Coach + Group; has `esp32Port String?` and `polarDeviceId String?`
- **Group** — age-group squad (U15 etc.), owned by Coach
- **TrainingSession** — session record with aggregate metrics
- **AthleteSessionData** — per-athlete metrics per session (HR, load, distance, VO2max, alert level, `avgBodyTemp Float?`)
- **AthleteMeasurement** — height/weight snapshots over time

### Auth Models (better-auth managed)
- **Account**, **Session**, **Verification**

---

## Hardware Integration

### Polar OH1 (Heart Rate Monitor)
- Connected via Bluetooth Low Energy (BLE)
- Connected to the **ESP32-C3** as BLE central (NimBLE-Arduino) — the wristband is the only BLE peer the OH1 needs.
- Polar OH1 can only hold **one active BLE connection** — disconnect from Polar Flow / Beat app first.
- HR readings are merged into the wristband's combined JSON payload and POSTed over WiFi to the app (`POST /api/esp32/ingest`).

### ESP32-C3 PRO MINI Sensor Node (HR + Body Temp + Motion)
- Board: **ESP32-C3 PRO MINI** (module ESP32-C3FH4, RISC-V single-core, USB-C native)
- Firmware: [arduino_esp32/polar_ble_test/polar_ble_test.ino](arduino_esp32/polar_ble_test/polar_ble_test.ino)
- Roles: BLE central (Polar OH1) **and** WiFi STA (HTTP POST to the app)
- Transmission: **WiFi HTTP** to `INGEST_HOST:3000/api/esp32/ingest` every ~500 ms, `Authorization: Bearer ESP32_INGEST_SECRET`
- Sensors are independently optional: a missing MPU-6050 or MLX90614 simply omits its fields from the payload
- See [docs/HARDWARE.md](docs/HARDWARE.md) for wiring, libraries, and flashing

#### MLX90614ESF / GY-906 — Body Temperature (IR non-contact)
- I2C: SDA = GPIO 8, SCL = GPIO 9, address 0x5A (default)
- Shares I2C bus with MPU-6050
- Measures skin/object temperature without contact (IR thermopile)
- Precision ±0.5 °C (medical range 36–42 °C), resolution 0.02 °C
- No offset needed in firmware — reads ambient and object temp directly (`Tobj`)
- **+2 °C offset still applied in the UI** for body core temp estimate

#### MPU-6050 GY-521 — Accelerometer + Gyroscope
- I2C: SDA = GPIO 8, SCL = GPIO 9, address 0x68 (AD0 → GND)
- 3-axis accelerometer (±4g range for running) + 3-axis gyroscope (±500°/s)
- Used for: step counting, distance estimation, speed, direction changes/pivots
- Step detection: threshold on acceleration magnitude (~12.5 m/s²) with hysteresis
- Distance: step count × stride length (default 0.75 m, calibratable per athlete)
- Speed: stride length / step interval (m/s), decays to 0 after 2 s of inactivity

#### Combined data format (JSON, POSTed every ~500 ms)
```json
{"athleteId":1,"hr":142,"temp":36.5,"steps":142,"dist":106.5,"speed":3.21}
```
Fields are present only when the corresponding sensor initialised at boot. The
ingest route validates `athleteId` and republishes the reading on an in-process
pub/sub bus, which the SSE endpoint at `/api/esp32/live?athleteId=` fans out
to subscribed browsers.

#### Required Arduino libraries
- `NimBLE-Arduino` (v2.x, central role for Polar OH1)
- `Adafruit MPU6050`
- `Adafruit Unified Sensor`
- `Adafruit MLX90614`
- `Wire` (I2C, bundled with the ESP32 core)

---

## Live Training Panel (`components/sensors/LiveTrainingPanel.tsx`)

A client component rendered on both the athlete dashboard and the coach's athlete detail page.

### Phase state machine
`connecting → online → training → saving → done`

### Connecting / online
- Single `EventSource` opened on mount: `GET /api/esp32/live?athleteId=<id>`.
- A 1 Hz watchdog tracks `lastSeenAt`. **Online** = a reading arrived within the last 3 s; longer than that flips the banner amber.
- "Start Training" is disabled until the device is online.

### Training phase
- The same SSE keeps streaming. Every payload is split by which fields are present (`hr`, `temp`, `steps`, `dist`, `speed`).
- **Rolling 30-second window** displayed in charts (component state).
- **Full-session accumulators** in refs (`allHrRef`, `allTempRef`, `allSpeedRef`) — used when saving.
- Recharts `LineChart` with numeric XAxis (`dataKey="t"`, `type="number"`) for correct time positioning.
- Adaptive Y-axis on both charts (auto-scales to min/max of actual readings + 15 % padding).
- If the device goes silent for >10 s during training, the panel **auto-stops and saves** (configurable via `OFFLINE_GRACE_MS`).

### Stop & Save
- Stops the elapsed timer; SSE remains open for live status.
- POSTs to `/api/athlete/sessions` with full-session readings + timestamps.
- API computes `hrAvg`, `hrMax`, `avgBodyTemp`, `duration` and writes `TrainingSession` + `AthleteSessionData`.
- "Record another" button on the saved-stats card clears state and returns to `online` / `connecting`.

---

## Authentication

Uses **better-auth** (not NextAuth). The catch-all handler is at `app/api/auth/[...all]/route.ts`.

- Server config: [lib/auth.ts](lib/auth.ts)
- Client: [lib/auth-client.ts](lib/auth-client.ts)
- Sign up includes role selection (Coach vs Athlete)
- After signup, users complete profile setup at `/profile-setup`

---

## Running the Project

### Docker (recommended for full stack)
```bash
docker compose up
```
Services started:
- PostgreSQL on port 5432
- Next.js app on port 3000
- Prisma Studio on port 5555

The wristband (if present) talks **directly** to Next.js over WiFi — no host
Bluetooth bridge is required.

### Database
```bash
# Run inside Docker container (schema uses prisma db push, not migrate):
docker compose exec app npx prisma db push
npm run db:seed        # Seed with test data (1 coach, 22 athletes, 4 groups, sessions)
npm run db:studio      # Open Prisma Studio
```

### Environment Variables
See `.env.example`. Required:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/athlete_flow?schema=public"
BETTER_AUTH_SECRET=<openssl rand -hex 32>
BETTER_AUTH_URL=http://localhost:3000
ESP32_INGEST_SECRET=<openssl rand -hex 32>   # only required if running the wristband
```

---

## Development Status

### Done
- [x] Auth (sign up / sign in / role selection / profile setup)
- [x] Role-based dashboard (Coach + Athlete views)
- [x] Group management and group detail pages
- [x] Athlete performance charts (HR, load, distance, VO2max, alerts)
- [x] Database schema + seed data (`prisma db push` based, not migrate)
- [x] ESP32-C3 wristband firmware: BLE central (Polar OH1) + I2C sensors (MLX90614, MPU-6050) + WiFi POST to ingest
- [x] In-process ingest bus + per-athlete SSE fan-out (`/api/esp32/ingest` + `/api/esp32/live`)
- [x] Live Training Panel rewritten around the single live stream (connecting → online → training → saving → done)
- [x] `avgBodyTemp` saved per session and displayed in session history tables

### In Progress / Next
- [ ] Session import (Excel/PDF parsing)
- [ ] Session detail pages
- [ ] Coach session management (create, edit, attach athlete data)

### Future
- [ ] Alert system and notifications
- [ ] Analytics and trend detection
- [ ] Nutrition recommendations
- [ ] Export and reporting
- [ ] Admin role

---

## Key Conventions

- **Path alias:** `@/*` maps to the root directory (e.g. `@/lib/prisma`)
- **Prisma client:** always import from `@/lib/prisma` (singleton)
- **Prisma generator:** `prisma-client` (not `prisma-client-js`), output to `../generated/prisma`
- **Schema changes:** use `npx prisma db push` (run inside Docker: `docker compose exec app npx prisma db push`), then `npx prisma generate` to regenerate the client, then clear `.next` cache
- **Auth session:** use `auth.api.getSession()` server-side or `authClient` client-side
- **Role checks:** always check `user.role` before returning coach-only or athlete-only data
- **`/api/esp32/ingest`:** Bearer-auth POST endpoint that the wristband firmware calls every ~500 ms; secret in `ESP32_INGEST_SECRET` env var
- **Seeded coach login:** `coach@athleteflow.com` / `Coach123!`
- **Seeded athlete password:** `Athlete123!` (Popescu overridden to `athlete@athlete.com` / `athlete` for wristband test)
- **Seeded admin login:** `admin@athleteflow.com` / `Admin123!`
