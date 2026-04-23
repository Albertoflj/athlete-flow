# AthleteFlow — App Plan

## What it is

A web app for soccer coaches to manage their age-group squads, log training sessions,
and track athlete performance over time. Athletes can view their own data and progress,
and can run live training sessions using wearable sensors and IoT hardware.

---

## Roles

- **Coach** — primary user. Manages groups, imports sessions, monitors athletes.
- **Athlete** — secondary. Views their own sessions, stats, and progress. Runs live sessions.
- **Admin** — manages coaches, athletes, groups. Can create accounts and assign roles.

---

## Key decisions

- Athletes are linked to a coach directly in the DB. No invite flow yet.
- Sessions are created by importing data (files) via a "New Session" button.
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
- Top section: group stats overview (hero + heatmap)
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

### Stage 3 — Session Import ✅ Done

Coaches add a session by uploading a file exported from their tracking device/software.

**Supported formats:**
- **Excel (.xlsx)** — parsed with `xlsx` library
- **PDF** — parsed with `pdf-parse`

**Flow:**
- File upload UI at `/dashboard/groups/[slug]/sessions/new` (drag & drop + preview step)
- Parser detects format, normalises to data model
- Coach confirms → creates TrainingSession + AthleteSessionData

**Pages:**

`/dashboard/groups/[slug]/sessions/new` ✅
- File upload UI, preview table, confirm step

`/dashboard/sessions/[id]` ✅
- Session detail: date, type, duration, weather, notes
- Table of athletes with metrics, alert levels highlighted

---

### Stage 4 — Athlete Dashboard ✅ Done

`/dashboard` (athlete view)
- Recent sessions list, current alert level, latest measurements
- Quick stats: last HR, last distance, last load
- Live Training Panel (full flow)

`/dashboard/profile` ✅
- Edit personal info, log measurements
- **Change Password** section (current → new → confirm)

---

### Stage 5 — Live Hardware Integration ✅ Done

**Python FastAPI microservice** (`python-service/`)
- Runs natively on macOS (Docker can't access BT adapter)
- Polar BLE via Bleak + polar-python SDK
- ESP32 serial via pyserial
- SSE streaming endpoints for both devices

**Polar OH1 (Heart Rate)**
- BLE scan: `GET /api/polar/scan`
- Live HR stream (SSE): `GET /api/polar/stream?deviceId=<address>`

**ESP32 Sensor Node (Body Temp + Motion)**
- DS18B20 (GPIO 5) → skin temp, +2 °C offset for core temp estimate
- MPU-6050 (I2C, GPIO 21/22) → step count, distance, speed
- Port listing: `GET /api/esp32/ports`
- Live stream (SSE): `GET /api/esp32/stream?port=<port>`

**Live Training Panel** (`components/sensors/LiveTrainingPanel.tsx`)
- State machine: `loading → setup → idle → training → saving → done`
- Setup: scan + select devices, persist to athlete record
- Training: dual SSE streams, rolling 30-s chart window, full-session accumulators
- Save: POST to `/api/athlete/sessions` → writes TrainingSession + AthleteSessionData

---

### Stage 6 — Analytics & Alerts ✅ Done

- ACWR-based load alerts (Normal → Accumulation → Systemic → Critical)
- Team readiness heatmap on group page
- Per-athlete season summary tab
- Coach activity feed
- AI nutrition recommendations (mock generator)
- Excel export

---

### Stage 7 — Admin Role ✅ Done

`/admin` — admin dashboard (overview stats + recent activity)
`/admin/coaches` — list coaches, add, edit name, delete (blocks if has athletes)
`/admin/athletes` — list athletes, add (with temp password), edit assignment, delete
`/admin/groups` — list groups as cards, add, edit, delete (blocks if has athletes)

**Features:**
- Admin auth guard (`lib/admin-auth.ts` + `proxy.ts` route protection)
- Create coaches/athletes with temporary passwords (bcrypt, 12 rounds)
- Assign athletes to coach + group + age category
- Edit/delete with safety checks (can't delete coach with athletes, etc.)
- Seeded admin: `admin@athleteflow.com` / `Admin123!`

**Athlete onboarding:**
- Admin-created athletes (role=ATHLETE, no DOB/gender) redirected to `/profile-setup` on first login
- Profile setup form: DOB (required), gender (required), phone/height/weight (optional)
- On completion: redirected to `/dashboard`

---

## URL Map

```
/                                          → redirect
/sign-in
/sign-up
/profile-setup                             → athlete onboarding (DOB, gender, measurements)

/dashboard                                 → coach: my groups | athlete: my summary + live panel
/dashboard/groups/[slug]                   → group detail + athlete roster + heatmap
/dashboard/groups/[slug]/sessions/new      → import a session
/dashboard/sessions/[id]                   → session detail
/dashboard/groups/[slug]/athletes/[id]     → athlete detail with charts + live panel
/dashboard/profile                         → personal info + measurements + change password

/admin                                     → admin overview
/admin/coaches                             → manage coaches
/admin/athletes                            → manage athletes
/admin/groups                              → manage groups

/polar                                     → Polar device connection UI
```

---

## What's next

- [ ] **Tests** — Playwright e2e for critical flows (sign in, session import, admin CRUD)
- [ ] **Session import polish** — handle edge cases, unrecognised athlete names, partial matches
- [ ] **Coach session management** — create/edit sessions manually without file import
- [ ] **Real-time notifications** — push alerts when athlete enters critical load zone
