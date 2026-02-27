# AthleteFlow — App Plan

## What it is

A web app for soccer coaches to manage their age-group squads, log training sessions,
and track athlete performance over time. Athletes can view their own data and progress,
and can run live training sessions using wearable sensors and IoT hardware.

---

## Roles

- **Coach** — primary user. Manages groups, imports sessions, monitors athletes.
- **Athlete** — secondary. Views their own sessions, stats, and progress. Runs live sessions.
- **Admin/Manager** — future idea. Would manage multiple coaches. Skip for now.

---

## Key decisions

- Athletes are linked to a coach directly in the DB. No invite flow yet.
- Sessions are created by importing data (files) via a "New Session" button — not manually typed.
- Live sessions use Polar BLE (heart rate) + ESP32 (body temp + motion) via a Python FastAPI microservice.
- Groups = age categories in soccer (U15, U17, U19, Senior).
- Seed data used for stats and graphs until real import is wired up.

---

## Stages

### Stage 1 — Auth & Profiles ✅ Done
- Sign up / sign in
- Role selection (Athlete / Coach) during sign up
- Athlete fields (DOB, height, weight, gender) on sign up
- Profile setup page post-signup
- Basic dashboard stub

---

### Stage 2 — Coach: Groups & Athlete Views ✅ Done

**Pages built:**

`/dashboard`
- Coach view: grid of group cards pulled from DB
- Athlete view: personal stats + live training panel

`/dashboard/groups/[slug]`
- Group detail page
- Top section: group stats overview
- Bottom section: athlete roster list

`/dashboard/groups/[slug]/athletes/[athleteId]`
- Athlete detail page (coach view)
- Performance charts: HR over time, load, distance, VO2max, alert levels
- Session history table with per-row metrics (including avgBodyTemp)
- Live Training Panel embedded for coach to monitor athlete

**Also built:**
- Seed script with realistic data (1 coach, 22 athletes, 4 groups, sessions, metrics)
- Navigation between dashboard → group → athlete

---

### Stage 3 — Session Import 🔲 Next
Coaches add a session by uploading a file exported from their tracking device/software.

**Known file formats:**
- **Excel (.xlsx)** — easiest to parse. Use the `xlsx` library. Likely the main format.
- **PDF** — harder. Structured reports (lab tests, VO2max, etc). Need a PDF parser (`pdf-parse` or similar). May require per-template parsing logic.
- **Third format TBD** — probably CSV or XML. Add when confirmed.

**Approach:**
- Detect file type on upload, route to the correct parser
- Each parser outputs a normalized object matching our data model
- Show a preview/confirmation step before saving
- Handle mismatches gracefully (missing columns, unrecognized athlete names, etc.)

**Pages:**

`/dashboard/groups/[slug]/sessions/new`
- File upload UI (drag & drop or button)
- Detect format, parse, show preview table
- Coach confirms → creates TrainingSession + AthleteSessionData records

`/dashboard/sessions/[id]`
- Session detail: date, type, duration, weather, notes
- Table of athletes with their metrics for that session
- Alert levels highlighted
- Coach can add notes / conclusions per athlete

**What to build:**
1. Excel parser + normalized data model
2. File upload UI with preview step
3. Session creation from parsed data
4. Session detail page with athlete table
5. PDF parser (after Excel is solid — PDF is a separate effort)

---

### Stage 4 — Athlete Dashboard ✅ Done

`/dashboard` (athlete view, same URL — role determines what renders)
- Recent sessions list
- Current alert level
- Latest measurements (weight, height)
- Quick stats: last HR, last distance, last load
- Live Training Panel (full flow)

`/dashboard/profile`
- Edit personal info
- Log a new measurement (weight/height check-in)

---

### Stage 5 — Live Hardware Integration ✅ Done
More extensive than originally planned. Full live training pipeline implemented.

**Python FastAPI microservice** (`python-service/`)
- Runs natively on macOS (Docker can't access BT adapter)
- Polar BLE via Bleak + polar-python SDK
- ESP32 serial via pyserial
- SSE streaming endpoints for both devices

**Polar OH1 (Heart Rate)**
- BLE scan: `GET /api/polar/scan`
- Live HR stream (SSE): `GET /api/polar/stream?deviceId=<address>`
- Next.js proxies to the Python service

**ESP32 Sensor Node (Body Temp + Motion)**
- Firmware: `arduino_esp32/arduino_esp32.ino`
- DS18B20 (GPIO 5) → skin temp, +2 °C offset for core temp estimate
- MPU-6050 (I2C, GPIO 21/22) → step count, distance, speed
- BT Classic → appears as `/dev/cu.ESP32-*` on macOS
- Port listing: `GET /api/esp32/ports`
- Live temp/motion stream (SSE): `GET /api/esp32/stream?port=<port>`

**Live Training Panel** (`components/sensors/LiveTrainingPanel.tsx`)
- State machine: `loading → setup → idle → training → saving → done`
- Setup: scan + select devices, persist to athlete record
- Training: dual SSE streams, rolling 30-s chart window, full-session accumulators
- Save: POST to `/api/athlete/sessions` → writes TrainingSession + AthleteSessionData
- Shown on athlete dashboard and coach's athlete detail page

---

### Stage 6 — Analytics & Alerts 🔲 Future
The intelligence layer. Needs real session data from Stage 3 first.

- Load trend alerts (Normal → Accumulation → Systemic → Critical)
- Coach overview: team readiness heatmap
- Per-athlete season summary
- Exportable reports

---

## URL Map

```
/                                          → redirect
/sign-in
/sign-up
/profile-setup

/dashboard                                 → coach: my groups | athlete: my summary + live panel
/dashboard/groups/[slug]                   → group detail + athlete roster
/dashboard/groups/[slug]/sessions/new      → import a session (Stage 3)
/dashboard/sessions/[id]                   → session detail (coach edits, athlete reads)
/dashboard/groups/[slug]/athletes/[id]     → athlete detail with charts + live panel
/dashboard/profile                         → athlete: personal info + measurements

/polar                                     → Polar device connection UI
```

---

## What to build next (Stage 3, in order)

1. **Excel parser** — parse `.xlsx` upload into normalized session + athlete metrics
2. **File upload UI** — drag & drop at `/dashboard/groups/[slug]/sessions/new`, preview step
3. **Session creation API** — from parsed data → TrainingSession + AthleteSessionData
4. **Session detail page** — `/dashboard/sessions/[id]` with athlete table and alert highlighting
5. **PDF parser** — after Excel flow is solid
