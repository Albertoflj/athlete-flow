# AthleteFlow — App Plan

## What it is

A web app for soccer coaches to manage their age-group squads, log training sessions,
and track athlete performance over time. Athletes can view their own data and progress.

---

## Roles

- **Coach** — primary user. Manages groups, imports sessions, monitors athletes.
- **Athlete** — secondary. Views their own sessions, stats, and progress.
- **Admin/Manager** — future idea. Would manage multiple coaches. Skip for now.

---

## Key decisions

- Athletes are linked to a coach directly in the DB for now. No invite flow yet.
- Sessions are created by importing data (files) via a "New Session" button — not manually typed.
- Polar device integration = live sessions with real-time BPM.
- Athletes logging their own RPE/effort = future feature.
- Groups = age categories in soccer (U15, U17, U19, Senior).
- Use mock/seed data for stats and graphs until real import is wired up.

---

## Stages

### Stage 1 — Auth & Profiles ✅ Done
- Sign up / sign in
- Role selection (Athlete / Coach) during sign up
- Athlete fields (DOB, height, weight, gender) on sign up
- Basic dashboard stub

---

### Stage 2 — Coach: Groups & Athlete Views
The main coach experience. Everything the coach sees day-to-day.

**Pages:**

`/dashboard`
- Coach lands here
- Shows "My Groups" — a grid of group cards
- Each card: group name, age category, number of athletes, maybe last session date

`/dashboard/groups/[id]`
- Group detail page
- Top section: group stats / progression overview (mock data for now, real charts later)
- Bottom section: list of athletes in the group (name, position if added, last session)
- "New Session" button → triggers session import flow (Stage 3)

`/dashboard/groups/[id]/athletes/[athleteId]`
- Athlete detail page (coach view)
- Personal info: name, DOB, height/weight history
- Performance data with shadcn charts:
  - HR over time (avg, max)
  - Load over time (cardio + muscle)
  - Distance / sprints per session
  - VO2max trend
  - Alert level history
- Session list for this athlete with key numbers per row

**What to build:**
1. Group cards on dashboard (read from DB, seeded data)
2. Group detail page — roster + mock stats section
3. Athlete detail page — charts using shadcn + seeded session data
4. Seed script with realistic mock data (groups, athletes, sessions, metrics)

---

### Stage 3 — Session Import
Coaches add a session by uploading a file exported from their tracking device/software.

**Known file formats:**
- **Excel (.xlsx)** — easiest to parse. Use the `xlsx` library. Likely the main format.
- **PDF** — harder. Structured reports (lab tests, VO2max, etc). Need a PDF parser (`pdf-parse` or similar). May require per-template parsing logic since PDFs have no standard structure.
- **Third format TBD** — probably CSV or XML. Add when confirmed.

**Approach:**
- Detect file type on upload, route to the correct parser
- Each parser outputs a normalized object matching our data model
- Show a preview/confirmation step before saving
- Handle mismatches gracefully (missing columns, unrecognized athlete names, etc.)

**Pages:**

`/dashboard/groups/[id]/sessions/new`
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

### Stage 4 — Athlete Dashboard
Athletes log in and see their own view. Read-only for now.

**Pages:**

`/dashboard` (athlete view, same URL — role determines what renders)
- Recent sessions
- Current alert level
- Latest measurements (weight, height trend)
- Quick stats: last HR, last distance, last load

`/dashboard/sessions/[id]` (athlete view)
- Their own data for that session
- Same charts as coach view but scoped to them

`/dashboard/profile`
- Edit personal info
- Log a new measurement (weight/height check-in)

---

### Stage 5 — Polar Live Integration
Already started at `/polar`.

- Connect Polar device via BLE
- Live BPM display during an active session
- Option to attach live data to a session being recorded

---

### Stage 6 — Analytics & Alerts
The intelligence layer. Needs real data from Stage 3 first.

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

/dashboard                                 → coach: my groups | athlete: my summary
/dashboard/groups/[id]                     → group detail + athlete roster
/dashboard/groups/[id]/sessions/new        → import a session
/dashboard/sessions/[id]                   → session detail (coach edits, athlete reads)
/dashboard/groups/[id]/athletes/[id]       → athlete detail with charts
/dashboard/profile                         → athlete: personal info + measurements

/polar                                     → live device connection
```

---

## What to build next (Stage 2, in order)

1. **Seed script** — realistic groups, athletes, sessions, metrics so we have something to display
2. **Dashboard — My Groups** — grid of group cards pulled from DB
3. **Group detail page** — roster list + placeholder stats section
4. **Athlete detail page** — shadcn charts for HR, load, distance, VO2max
5. **Connect everything** — navigation between dashboard → group → athlete
