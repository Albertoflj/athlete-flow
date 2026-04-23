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
| IoT/BLE | FastAPI (Python) + Bleak + Polar SDK + pyserial |
| Hardware | ESP32 (DS18B20 temperature + MPU-6050 IMU via Bluetooth Classic) |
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
│   │   │   ├── ports/          # List available serial ports (GET)
│   │   │   └── stream/         # SSE proxy for ESP32 temp stream (GET, ?port=)
│   │   ├── groups/             # Groups list
│   │   ├── polar/
│   │   │   ├── scan/           # Scan for Polar BLE devices (GET)
│   │   │   └── stream/         # SSE proxy for Polar HR stream (GET, ?deviceId=)
│   │   ├── python/health/      # Python service health check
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
│   └── polar/page.tsx          # Polar device connection UI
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
│   └── migrations/             # Migration history
│
├── python-service/             # FastAPI microservice for BLE (Polar) + serial (ESP32)
│   ├── app/
│   │   ├── main.py             # FastAPI app
│   │   ├── services/
│   │   │   ├── polar_service.py   # Polar BLE via bleak + polar-python
│   │   │   └── esp32_service.py   # ESP32 serial via pyserial
│   ├── requirements.txt        # includes pyserial>=3.5
│   └── run-native.sh           # Must run natively on macOS for BT access
│
└── arduino_esp32/
    └── arduino_esp32.ino       # ESP32 firmware (DS18B20 temp + MPU-6050 IMU via USB serial)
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
- Handled by the **Python FastAPI service** using Bleak + polar-python SDK
- Next.js proxies requests to the Python service
- **Critical:** On macOS, the Python service must run **natively** (not in Docker) because Docker cannot access the host Bluetooth adapter
- Polar OH1 can only hold **one active BLE connection** — disconnect from Polar Flow / Beat app first
- Endpoints: `GET /api/polar/scan`, `GET /api/polar/stream?deviceId=<address>`
- Python endpoints: `GET /polar/scan`, `GET /polar/stream/{device_id}` (path param)

### ESP32-C3 PRO MINI Sensor Node (Body Temp + Motion Tracking)
- Board: **ESP32-C3 PRO MINI** (module ESP32-C3FH4, RISC-V single-core, USB-C native)
- Firmware: [arduino_esp32/arduino_esp32.ino](arduino_esp32/arduino_esp32.ino)
- Transmission: **USB serial** via `Serial` (115200 baud)
- Connected to macOS via USB-C cable, appears as `/dev/cu.usbmodem*`
- The Python service reads via `pyserial`, NOT Bluetooth
- Endpoints: `GET /api/esp32/ports`, `GET /api/esp32/stream?port=<port>`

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

#### Combined data format (JSON, sent every 500 ms)
```json
{"temp":36.5,"steps":142,"dist":106.5,"speed":3.21,"gx":0.0,"gy":0.0,"gz":0.0}
```

#### Required Arduino libraries
- `Adafruit MPU6050`
- `Adafruit Unified Sensor`
- `Adafruit MLX90614` (replaces DallasTemperature + OneWire)
- `Wire` (I2C)

---

## Live Training Panel (`components/sensors/LiveTrainingPanel.tsx`)

A client component rendered on both the athlete dashboard and the coach's athlete detail page.

### Phase state machine
`loading → setup → idle → training → saving → done (→ idle after 5 s)`

### Setup phase
- Scan ESP32 serial ports via `GET /api/esp32/ports`
- Scan Polar BLE devices via `GET /api/polar/scan`
- Save selections to DB via `PUT /api/athlete/devices?athleteId=<id>`
- Selections are remembered for future sessions

### Training phase
- Opens two `EventSource` streams simultaneously:
  - Polar HR: `/api/polar/stream?deviceId=<id>` → listens for `type === "hr"` events → `parsed.data.heartRate`
  - ESP32 temp: `/api/esp32/stream?port=<port>` → listens for `parsed.temp` → applies +2 °C offset
- **Rolling 30-second window** displayed in charts (state)
- **Full-session accumulators** in refs (`allHrRef`, `allTempRef`) — used when saving
- Recharts `LineChart` with numeric XAxis (`dataKey="t"`, `type="number"`) for correct time positioning
- Adaptive Y-axis on both charts (auto-scales to min/max of actual readings + 15% padding)
- Polar connection status shown: "Connecting to Polar…" spinner until first HR event; error message if BLE fails

### Stop & Save
- Closes both EventSources
- POSTs to `/api/athlete/sessions` with full-session readings + timestamps
- API computes `hrAvg`, `hrMax`, `avgBodyTemp`, `duration` and writes `TrainingSession` + `AthleteSessionData`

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
- Python service on port 8000 (BT won't work in Docker on macOS — run natively instead)

### Python service (native, required for Bluetooth on macOS)
```bash
cd python-service
./run-native.sh
```

### Database
```bash
# Run inside Docker container (schema uses prisma db push, not migrate):
docker compose exec app npx prisma db push
npm run db:seed        # Seed with test data (1 coach, 22 athletes, 4 groups, sessions)
npm run db:studio      # Open Prisma Studio
```

### Environment Variables
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/athlete_flow?schema=public"
BETTER_AUTH_SECRET=<secret>
BETTER_AUTH_URL=http://localhost:3000
PYTHON_SERVICE_URL=http://host.docker.internal:8000
```

> Note: `PYTHON_SERVICE_URL` must be port **8000** (not 8001). In Docker, `host.docker.internal` is used so the containerised Next.js app can reach the natively-running Python service.

---

## Development Status

### Done
- [x] Auth (sign up / sign in / role selection / profile setup)
- [x] Role-based dashboard (Coach + Athlete views)
- [x] Group management and group detail pages
- [x] Athlete performance charts (HR, load, distance, VO2max, alerts)
- [x] Database schema + seed data (`prisma db push` based, not migrate)
- [x] Polar BLE scan + SSE stream endpoint
- [x] Python FastAPI service (Polar BLE + ESP32 serial)
- [x] ESP32 firmware (DS18B20 temperature + MPU-6050 step/speed/distance via BT Classic)
- [x] Live Training Panel (setup → stream → save) on athlete dashboard + coach athlete detail page
- [x] ESP32 serial port stream via pyserial (Python service)
- [x] Device config stored on Athlete model (`esp32Port`, `polarDeviceId`)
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
- **`/api/athlete/devices`:** accepts `?athleteId=` query param; verifies caller is the athlete OR their coach
- **Seeded coach login:** `coach@athleteflow.com` / `Coach123!`
- **Seeded athlete password:** `Athlete123!` (Popescu overridden to `athlete@athlete.com` / `athlete` for wristband test)
- **Seeded admin login:** `admin@athleteflow.com` / `Admin123!`
