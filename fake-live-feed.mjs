// Fake live feed → simulează brățara ESP32 trimițând date pe /api/esp32/ingest.
// Rulează:  node fake-live-feed.mjs            (athleteId=1, localhost:3000)
//           ATHLETE_ID=1 node fake-live-feed.mjs
//           HOST=http://localhost:3000 node fake-live-feed.mjs
// Oprește cu Ctrl+C.

const HOST = process.env.HOST || "http://localhost:3000";
const URL = `${HOST}/api/esp32/ingest`;
const SECRET =
  process.env.ESP32_INGEST_SECRET ||
  "518a458a71989b635efd59e7fb2fa2e6ee13fde57c336c184d2a7358aefcb091";
const ATHLETE_ID = Number(process.env.ATHLETE_ID || process.argv[2] || 1);
const PERIOD_MS = Number(process.env.PERIOD_MS || 500);

// Stare simulată
let hr = 120; // bpm
let temp = 33.5; // °C piele (UI adaugă +2 → corp)
let steps = 0;
let dist = 0; // m
let t = 0;

function jitter(base, amp) {
  return base + (Math.random() - 0.5) * 2 * amp;
}

async function tick() {
  t += PERIOD_MS / 1000;

  // HR rătăcește între 110 și 165, cu un val lent de efort
  const effort = (Math.sin(t / 25) + 1) / 2; // 0..1
  hr += (jitter(120 + effort * 45, 6) - hr) * 0.15;
  hr = Math.max(95, Math.min(185, hr));

  // Temp crește ușor cu efortul
  temp += (jitter(33.5 + effort * 1.8, 0.1) - temp) * 0.05;

  // Pași / distanță / viteză în funcție de efort
  const speed = Math.max(0, jitter(effort * 3.4, 0.4)); // m/s (0..~4)
  const stepRate = speed / 0.75; // pași/s (stride 0.75 m)
  const newSteps = Math.round(stepRate * (PERIOD_MS / 1000));
  steps += newSteps;
  dist += speed * (PERIOD_MS / 1000);

  const payload = {
    athleteId: ATHLETE_ID,
    hr: Math.round(hr),
    temp: Math.round(temp * 10) / 10,
    steps,
    dist: Math.round(dist * 10) / 10,
    speed: Math.round(speed * 100) / 100,
    cad: Math.round(stepRate * 60), // pași/min
    sprints: 0,
  };

  try {
    const res = await fetch(URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${SECRET}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.error(`POST ${res.status}: ${await res.text()}`);
    } else {
      process.stdout.write(
        `\rhr=${payload.hr} temp=${payload.temp} steps=${payload.steps} dist=${payload.dist}m speed=${payload.speed}m/s   `
      );
    }
  } catch (err) {
    console.error("fetch error:", err.message);
  }
}

console.log(`Fake feed → ${URL}  athleteId=${ATHLETE_ID}  la ${PERIOD_MS}ms (Ctrl+C oprește)`);
setInterval(tick, PERIOD_MS);
