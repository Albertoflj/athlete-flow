# Athlete Flow

Real-time (mostly vibe-coded) athlete monitoring platform for soccer coaches managing age-group squads. Coaches can track performance metrics across training sessions, manage groups, and receive live physiological data from wearable IoT sensors worn by athletes during training.

## Features

- **Role-based dashboards** — separate views for coaches and athletes
- **Group management** — organize athletes into squads by age category
- **Performance charts** — heart rate, cardio/muscle load, distance, VO2max trends over time
- **Live training panel** — real-time HR (Polar OH1 via BLE) and body temperature (ESP32 via Bluetooth Classic) streaming during sessions
- **Session import** — import session data from Excel/PDF files (including ZIP bundles)
- **Athlete measurements** — track body composition snapshots (weight, BMI, muscle mass, etc.) over time

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js (App Router), React 19 |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4, shadcn/ui, Tabler Icons |
| Auth | better-auth |
| ORM | Prisma 7 |
| Database | PostgreSQL 16 |
| Charts | Recharts |
| IoT/BLE | FastAPI (Python) + Bleak + Polar SDK + pyserial |
| Hardware | ESP32 (DS18B20 body temp + MPU-6050 IMU via Bluetooth Classic) |
| DevOps | Docker + Docker Compose |

## Prerequisites

- Docker and Docker Compose
- Node.js 20+
- Python 3.11+ (required for Bluetooth sensor connectivity on macOS)

## Setup

### 1. Environment variables

Create a `.env` file in the project root:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/athlete_flow?schema=public"
BETTER_AUTH_SECRET=<any-random-secret>
BETTER_AUTH_URL=http://localhost:3000
PYTHON_SERVICE_URL=http://host.docker.internal:8000
```

> `PYTHON_SERVICE_URL` must use `host.docker.internal` when Next.js runs in Docker and the Python service runs natively on macOS.

### 2. Start the stack

```bash
docker compose up -d
```

This starts:
- PostgreSQL on port 5432
- Next.js app on port 3000
- Prisma Studio on port 5555

### 3. Apply the database schema and seed data

```bash
docker compose exec app npx prisma db push
docker compose exec app npm run db:seed
```

The seed creates 1 coach, 22 athletes across 4 groups (U15, U17, U19, Senior), and sample session data.

**Seeded credentials:**
- Coach: `abagiualbertoflorian@gmail.com`
- Athletes: `Athlete123!` (password for all seeded athletes)

### 4. Python service (required for Bluetooth sensors on macOS)

Docker containers cannot access Bluetooth on macOS. Run the Python service natively:

```bash
cd python-service
./run-native.sh
```

Or manually:

```bash
cd python-service
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The Python service handles:
- **Polar OH1** BLE scan and heart rate streaming
- **ESP32** serial port listing and body temperature/motion streaming

> Make sure to disconnect the Polar OH1 from Polar Flow or Polar Beat before connecting — it only supports one BLE connection at a time.

## Running without hardware

The app works fully without the IoT sensors. The live training panel will show connection errors if no devices are available, but all other features (dashboards, charts, session history, imports) work with seeded or imported data.

## Project Structure

```
athlete-flow/
├── app/                  # Next.js App Router (pages + API routes)
├── components/           # React components (dashboard, charts, sensors)
├── lib/                  # Auth + Prisma singleton
├── prisma/               # Schema, seed, migrations
├── python-service/       # FastAPI service (Polar BLE + ESP32 serial)
└── arduino_esp32/        # ESP32 firmware source (DS18B20 + MPU-6050)
```

## Useful URLs

| Service | URL |
|---|---|
| App | http://localhost:3000 |
| Prisma Studio | http://localhost:5555 |
| Python service health | http://localhost:8000/health |

## Database changes

This project uses `prisma db push` (not `prisma migrate`). After editing `prisma/schema.prisma`:

```bash
docker compose exec app npx prisma db push
npx prisma generate
```

Then clear the `.next` cache if needed.
