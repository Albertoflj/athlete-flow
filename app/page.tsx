"use client";

import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth-client";
import { Spinner } from "@/components/ui/spinner";
import { useEffect, useRef, useState } from "react";

// ─── Static data ──────────────────────────────────────────────────────────────

const STATS = [
  { value: "98%",  label: "HR Accuracy" },
  { value: "0.5s", label: "Sensor Latency" },
  { value: "22+",  label: "Athletes / Squad" },
  { value: "4",    label: "Age Groups" },
];

const FEATURES = [
  {
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>,
    title: "Live Biometrics",
    desc: "Real-time heart rate via Polar OH1 BLE and body temperature via ESP32 wristband, streamed every 500 ms.",
  },
  {
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
    title: "Session Tracking",
    desc: "Import sessions from Excel, log live training, and review historical load, distance, and VO2max data.",
  },
  {
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
    title: "Alert System",
    desc: "Four-tier alert model — Normal, Accumulation, Systemic Alert, Critical — with coach-facing badges.",
  },
  {
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>,
    title: "Coach Dashboard",
    desc: "Squad overview, group management, per-athlete performance charts and body composition trends.",
  },
  {
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
    title: "Performance Charts",
    desc: "Recharts-powered HR, cardio load, distance, and VO2max trend lines across all sessions.",
  },
  {
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>,
    title: "Multi-Role Access",
    desc: "Coaches manage squads and sessions. Athletes view their personal stats and live training data.",
  },
];

const HARDWARE = [
  {
    tag: "BLE",
    name: "Polar OH1",
    role: "Heart Rate Monitor",
    specs: ["Optical HR sensor", "Bluetooth Low Energy", "±1 bpm accuracy", "Up to 12h battery"],
    color: "text-rose-400",
    bg: "bg-rose-400/10",
    border: "border-rose-400/20",
    dot: "bg-rose-400",
    icon: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>,
  },
  {
    tag: "Wi-Fi",
    name: "ESP32 Node",
    role: "Temp + Motion Sensor",
    specs: ["DS18B20 body temp", "MPU-6050 6-axis IMU", "Step / speed / distance", "500 ms JSON stream"],
    color: "text-sky-400",
    bg: "bg-sky-400/10",
    border: "border-sky-400/20",
    dot: "bg-sky-400",
    icon: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>,
  },
  {
    tag: "FastAPI",
    name: "Python Service",
    role: "BLE + Serial Bridge",
    specs: ["Bleak BLE library", "pyserial reader", "SSE event streams", "Runs native on macOS"],
    color: "text-amber-400",
    bg: "bg-amber-400/10",
    border: "border-amber-400/20",
    dot: "bg-amber-400",
    icon: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>,
  },
];

const STEPS = [
  { n: "01", title: "Connect Sensors", body: "Scan for the Polar OH1 over BLE and select the ESP32 serial port. Selections are remembered per athlete." },
  { n: "02", title: "Start Session", body: "Hit record. HR and body temp stream live, with a rolling 30-second chart window and full-session accumulators." },
  { n: "03", title: "Monitor in Real Time", body: "The coach sees per-athlete alert badges update as data arrives. Critical thresholds trigger immediate visual cues." },
  { n: "04", title: "Save & Review", body: "Stop the session to compute averages and persist to the database. Charts and history update instantly." },
];

const ROLES = [
  {
    role: "Coach",
    headline: "Command the squad",
    perks: [
      "Manage U15 → Senior age groups",
      "Import sessions from Excel / CSV",
      "View per-athlete charts & alerts",
      "Monitor live sessions in real time",
      "Track body composition over time",
    ],
    cta: "Sign up as Coach",
    color: "text-af-accent",
    border: "border-af-accent/30",
    bg: "bg-af-accent/5",
  },
  {
    role: "Athlete",
    headline: "Own your data",
    perks: [
      "Personal performance history",
      "HR, load & distance trends",
      "Body composition snapshots",
      "Live session dashboard",
      "VO2max tracking over seasons",
    ],
    cta: "Sign up as Athlete",
    color: "text-sky-400",
    border: "border-sky-400/30",
    bg: "bg-sky-400/5",
  },
];

// ─── Body avatar mock (real front.svg / back.svg) ────────────────────────────

const MUSCLE_IDS = new Set([
  // front
  "calves", "quads", "abdominals", "obliques", "hands", "forearms",
  "biceps", "front-shoulders", "chest", "traps", "shoulders",
  "elbow", "wrist", "ankles", "hips", "knees",
  // back
  "hamstrings", "glutes", "lats", "lowerback", "lower-spine",
  "upper-spine", "scapula", "traps-middle", "rear-shoulders", "triceps",
]);

const BODY_COLOR_BASE    = "#3a4155";
const BODY_COLOR_HOVER   = "#5a6280";
const BODY_COLOR_SORE    = "#f59e0b"; // amber — fatigued
const BODY_COLOR_INJURED = "#f87171"; // rose — sore/injured

// Pre-selected for a realistic demo
const DEMO_SORE    = new Set(["quads", "knees", "calves"]);       // front view
const DEMO_FATIGUE = new Set(["chest", "abdominals"]);            // front view
const DEMO_BACK_SORE    = new Set(["hamstrings", "lowerback"]);
const DEMO_BACK_FATIGUE = new Set(["traps-middle"]);

type BodyState = Record<string, "sore" | "fatigued">;

function BodyAvatarMock() {
  const [view, setView] = useState<"front" | "back">("front");
  const [frontState, setFrontState] = useState<BodyState>(() => {
    const s: BodyState = {};
    DEMO_SORE.forEach((id) => (s[id] = "sore"));
    DEMO_FATIGUE.forEach((id) => (s[id] = "fatigued"));
    return s;
  });
  const [backState, setBackState] = useState<BodyState>(() => {
    const s: BodyState = {};
    DEMO_BACK_SORE.forEach((id) => (s[id] = "sore"));
    DEMO_BACK_FATIGUE.forEach((id) => (s[id] = "fatigued"));
    return s;
  });
  const [hovered, setHovered] = useState<string | null>(null);
  const [loaded, setLoaded] = useState({ front: false, back: false });

  const frontRef = useRef<HTMLDivElement>(null);
  const backRef  = useRef<HTMLDivElement>(null);
  const containerRef = view === "front" ? frontRef : backRef;
  const value = view === "front" ? frontState : backState;
  const setValue = view === "front" ? setFrontState : setBackState;

  // Load SVGs on mount
  useEffect(() => {
    function loadSvg(url: string, div: HTMLDivElement, onDone: () => void) {
      fetch(url)
        .then((r) => r.text())
        .then((raw) => {
          const parser = new DOMParser();
          const doc = parser.parseFromString(raw, "image/svg+xml");
          const svg = doc.querySelector("svg");
          if (!svg) return;

          svg.setAttribute("width", "100%");
          svg.setAttribute("height", "100%");
          svg.removeAttribute("class");

          svg.querySelectorAll("g").forEach((g) => {
            const id = g.getAttribute("id") ?? "";

            if (g.classList.contains("body-map__model") || id === "body-map__model") {
              g.style.fill = "none";
              g.style.pointerEvents = "none";
              return;
            }

            if (MUSCLE_IDS.has(id)) {
              g.removeAttribute("class");
              g.setAttribute("class", "bm-group");
              g.style.fill = BODY_COLOR_BASE;
              g.style.cursor = "pointer";
              g.style.transition = "fill 0.15s ease";

              g.querySelectorAll("[fill]").forEach((el) => {
                const f = el.getAttribute("fill");
                if (f && f !== "none") el.removeAttribute("fill");
              });
            } else if (id.startsWith("hover") || id === "body") {
              g.style.display = "none";
            }
          });

          div.innerHTML = "";
          div.appendChild(svg);
          onDone();
        });
    }

    if (frontRef.current) loadSvg("/body/front.svg", frontRef.current, () => setLoaded((l) => ({ ...l, front: true })));
    if (backRef.current)  loadSvg("/body/back.svg",  backRef.current,  () => setLoaded((l) => ({ ...l, back: true })));
  }, []);

  // Repaint whenever state, view, or a newly-loaded SVG changes
  useEffect(() => {
    [
      { ref: frontRef, state: frontState },
      { ref: backRef,  state: backState  },
    ].forEach(({ ref, state: s }) => {
      const container = ref.current;
      if (!container) return;
      container.querySelectorAll<SVGGElement>("g.bm-group").forEach((g) => {
        const st = s[g.id];
        if (st === "sore")          g.style.fill = BODY_COLOR_INJURED;
        else if (st === "fatigued") g.style.fill = BODY_COLOR_SORE;
        else                        g.style.fill = BODY_COLOR_BASE;
      });
    });
  }, [frontState, backState, view, loaded]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as SVGElement;
    const g = target.closest<SVGGElement>("g.bm-group");
    if (!g) { setHovered(null); return; }
    setHovered(g.id);
    containerRef.current?.querySelectorAll<SVGGElement>("g.bm-group").forEach((el) => {
      const state = value[el.id];
      if (el === g) {
        if (!state) el.style.fill = BODY_COLOR_HOVER;
      } else {
        if (!state) el.style.fill = BODY_COLOR_BASE;
      }
    });
  };

  const handleMouseLeave = () => {
    setHovered(null);
    containerRef.current?.querySelectorAll<SVGGElement>("g.bm-group").forEach((g) => {
      const state = value[g.id];
      if (!state) g.style.fill = BODY_COLOR_BASE;
    });
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as SVGElement;
    const g = target.closest<SVGGElement>("g.bm-group");
    if (!g) return;
    const id = g.id;
    setValue((prev) => {
      const next = { ...prev };
      const cur = next[id];
      if (!cur) next[id] = "sore";
      else if (cur === "sore") next[id] = "fatigued";
      else delete next[id];
      return next;
    });
  };

  const flaggedCount = Object.keys(frontState).length + Object.keys(backState).length;
  const hoveredLabel = hovered ? hovered.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()) : null;
  const wrapperClass = "w-full h-full [&_svg]:w-full [&_svg]:h-full";

  return (
    <div className="relative flex flex-col items-center gap-4">
      <div className="bg-af-surface border border-af-border rounded-2xl p-6 flex flex-col items-center gap-4 w-80">
        {/* Header */}
        <div className="w-full flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-widest text-af-muted">Pre-session check-in</span>
          <span className="inline-flex items-center gap-1 text-[0.6rem] font-bold uppercase tracking-widest text-rose-400 bg-rose-400/10 border border-rose-400/20 px-2 py-0.5 rounded-md">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
            {flaggedCount} flagged
          </span>
        </div>

        {/* Front / Back toggle */}
        <div className="flex rounded-lg border border-af-border overflow-hidden text-[0.65rem] font-semibold uppercase tracking-widest">
          {(["front", "back"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-5 py-1.5 transition-colors ${
                view === v ? "bg-af-accent text-af-base" : "bg-af-surface text-af-muted hover:text-af-text"
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        {/* SVG container */}
        <div className="relative w-full max-w-56 mx-auto">
          <div
            ref={frontRef}
            className={`w-full aspect-11/20 ${wrapperClass} ${view === "front" ? "block" : "hidden"}`}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            onClick={handleClick}
          />
          <div
            ref={backRef}
            className={`w-full aspect-11/20 ${wrapperClass} ${view === "back" ? "block" : "hidden"}`}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            onClick={handleClick}
          />
        </div>

        {/* Hovered label */}
        <div className="h-5 flex items-center justify-center">
          {hoveredLabel && (
            <span className="text-xs text-af-muted">
              {hoveredLabel}
              {value[hovered!] && (
                <span className={value[hovered!] === "sore" ? " text-rose-400" : " text-amber-400"}>
                  {" "}— {value[hovered!]}
                </span>
              )}
            </span>
          )}
        </div>

        {/* Legend */}
        <div className="w-full flex items-center justify-center gap-4 pt-2 border-t border-af-border">
          <span className="flex items-center gap-1.5 text-[0.65rem] text-af-dim">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: BODY_COLOR_INJURED }} />Sore
          </span>
          <span className="flex items-center gap-1.5 text-[0.65rem] text-af-dim">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: BODY_COLOR_SORE }} />Fatigued
          </span>
          <span className="flex items-center gap-1.5 text-[0.65rem] text-af-dim">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: BODY_COLOR_BASE }} />Fine
          </span>
        </div>

        {/* Submit mock */}
        <button className="w-full font-display font-bold text-sm uppercase tracking-widest bg-af-accent text-af-base py-2.5 rounded-xl hover:opacity-90 transition-opacity">
          Send to Coach
        </button>
      </div>

      <p className="text-xs text-af-dim text-center max-w-55">Interactive — tap once = sore · twice = fatigued · again = clear</p>
    </div>
  );
}

// ─── Animated live widget ─────────────────────────────────────────────────────

function LiveWidget() {
  const [hr, setHr] = useState(142);
  const [temp, setTemp] = useState(37.4);
  const [steps, setSteps] = useState(3218);
  const [bars, setBars] = useState(() => Array.from({ length: 20 }, () => 60 + Math.random() * 80));

  useEffect(() => {
    const id = setInterval(() => {
      setHr((v) => Math.max(100, Math.min(185, v + (Math.random() - 0.45) * 6)));
      setTemp((v) => Math.max(36.5, Math.min(39.5, v + (Math.random() - 0.5) * 0.08)));
      setSteps((v) => v + Math.floor(Math.random() * 4));
      setBars((prev) => {
        const next = [...prev.slice(1), 60 + Math.random() * 100];
        return next;
      });
    }, 800);
    return () => clearInterval(id);
  }, []);

  const alertColor = hr > 170 ? "text-rose-400" : hr > 155 ? "text-amber-400" : "text-af-accent";
  const alertLabel = hr > 170 ? "CRITICAL" : hr > 155 ? "HIGH LOAD" : "NORMAL";
  const alertDot   = hr > 170 ? "bg-rose-400" : hr > 155 ? "bg-amber-400" : "bg-af-accent";

  return (
    <div className="relative w-full max-w-sm mx-auto bg-af-surface border border-af-border rounded-2xl overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-af-border">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${alertDot} animate-pulse`} />
          <span className="text-xs font-semibold uppercase tracking-widest text-af-muted">Live Session</span>
        </div>
        <span className={`text-[0.65rem] font-bold uppercase tracking-widest px-2 py-0.5 rounded-md border ${alertColor} ${alertDot === "bg-af-accent" ? "bg-af-accent/10 border-af-accent/20" : hr > 170 ? "bg-rose-400/10 border-rose-400/20" : "bg-amber-400/10 border-amber-400/20"}`}>
          {alertLabel}
        </span>
      </div>

      {/* Metrics row */}
      <div className="grid grid-cols-3 divide-x divide-af-border border-b border-af-border">
        {[
          { label: "Heart Rate", value: `${Math.round(hr)}`, unit: "bpm", color: alertColor },
          { label: "Body Temp",  value: temp.toFixed(1),      unit: "°C",  color: "text-sky-400" },
          { label: "Steps",      value: steps.toLocaleString(), unit: "",   color: "text-af-text" },
        ].map(({ label, value, unit, color }) => (
          <div key={label} className="flex flex-col items-center py-4 px-3 gap-0.5">
            <span className={`font-display font-black text-2xl leading-none ${color}`}>{value}<span className="text-xs font-body ml-0.5 text-af-dim">{unit}</span></span>
            <span className="text-[0.6rem] text-af-dim uppercase tracking-widest">{label}</span>
          </div>
        ))}
      </div>

      {/* Mini HR chart */}
      <div className="px-5 pt-4 pb-5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[0.65rem] text-af-dim uppercase tracking-widest">Heart Rate — last 30s</span>
        </div>
        <div className="flex items-end gap-0.75 h-14">
          {bars.map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-sm transition-all duration-700"
              style={{
                height: `${(h / 160) * 100}%`,
                background: i === bars.length - 1
                  ? "var(--af-accent)"
                  : `color-mix(in srgb, var(--af-accent) ${30 + (i / bars.length) * 40}%, var(--af-border))`,
                opacity: 0.4 + (i / bars.length) * 0.6,
              }}
            />
          ))}
        </div>
      </div>

      {/* Athlete tag */}
      <div className="px-5 pb-4 flex items-center gap-2">
        <div className="w-6 h-6 rounded-lg bg-af-accent/10 border border-af-accent/20 flex items-center justify-center text-af-accent text-[0.6rem] font-bold">A</div>
        <span className="text-xs text-af-muted">Athlete #7 — Training</span>
        <span className="ml-auto text-[0.6rem] text-af-dim tabular-nums">00:24:11</span>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Home() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!isPending && session?.user) router.push("/dashboard");
  }, [session, isPending, router]);

  // Animated grid background
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let t = 0;
    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      const spacing = 60;
      const offset = (t * 0.3) % spacing;
      ctx.strokeStyle = "rgba(0,255,135,0.04)";
      ctx.lineWidth = 1;
      for (let x = -spacing + (offset % spacing); x < width + spacing; x += spacing) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
      }
      for (let y = -spacing + (offset % spacing); y < height + spacing; y += spacing) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
      }
      const pulseAlpha = 0.12 + 0.08 * Math.sin(t * 0.02);
      for (let x = -spacing + (offset % spacing); x < width + spacing; x += spacing) {
        for (let y = -spacing + (offset % spacing); y < height + spacing; y += spacing) {
          const dist = Math.sqrt((x - width * 0.5) ** 2 + (y - height * 0.4) ** 2);
          const fade = Math.max(0, 1 - dist / (Math.min(width, height) * 0.7));
          if (fade > 0.05) {
            ctx.globalAlpha = pulseAlpha * fade;
            ctx.fillStyle = "rgba(0,255,135,1)";
            ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      ctx.globalAlpha = 1;
      t++;
      animId = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(animId); window.removeEventListener("resize", resize); };
  }, []);

  if (isPending) return <main className="flex items-center justify-center h-screen bg-af-base"><Spinner size="lg" className="text-af-accent" /></main>;
  if (session?.user) return null;

  return (
    <main className="relative min-h-screen bg-af-base overflow-hidden font-body text-af-text">
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

      {/* Global glow */}
      <div className="absolute top-[38%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[600px] rounded-full pointer-events-none"
        style={{ background: "radial-gradient(ellipse at center, color-mix(in srgb, var(--af-accent) 7%, transparent) 0%, transparent 70%)" }} />

      {/* ── Nav ── */}
      <nav className="relative z-10 flex items-center justify-between px-8 md:px-14 pt-8">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg border border-af-accent/30 bg-af-accent/10 flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--af-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
            </svg>
          </div>
          <span className="font-display font-bold text-lg tracking-widest uppercase text-af-text">
            Athlete<span className="text-af-accent">Flow</span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/sign-in")} className="text-sm font-medium text-af-muted hover:text-af-text transition-colors px-4 py-2">Sign In</button>
          <button onClick={() => router.push("/sign-up")} className="text-sm font-semibold bg-af-accent text-af-base px-5 py-2 rounded-lg hover:opacity-90 transition-opacity">Get Started</button>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="relative z-10 px-6 pt-16 pb-20 max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-16">
          {/* Left: text */}
          <div className="flex-1 flex flex-col items-start text-left">
            <div className="inline-flex items-center gap-2 border border-af-accent/20 bg-af-accent/5 rounded-full px-4 py-1.5 mb-8">
              <span className="w-1.5 h-1.5 rounded-full bg-af-accent animate-pulse" />
              <span className="text-[0.7rem] font-semibold tracking-widest uppercase text-af-accent">Real-time athlete monitoring</span>
            </div>
            <h1 className="font-display font-black text-[clamp(3rem,8vw,7rem)] leading-[0.88] tracking-tight uppercase text-af-text">
              Every Rep.<br />
              <span className="text-af-accent">Every Beat.</span><br />
              Every Session.
            </h1>
            <p className="mt-8 text-af-muted text-lg max-w-lg leading-relaxed">
              Coach soccer squads with live biometric data, IoT sensor integration,
              and session analytics — from U15 to Senior.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <button onClick={() => router.push("/sign-up")}
                className="group relative overflow-hidden font-display font-bold text-lg uppercase tracking-widest bg-af-accent text-af-base px-10 py-4 rounded-xl transition-transform hover:scale-[1.02] active:scale-[0.98]">
                <span className="relative z-10">Start Coaching</span>
                <span className="absolute inset-0 bg-white/20 -translate-x-full group-hover:translate-x-full transition-transform duration-500 skew-x-12" />
              </button>
              <button onClick={() => router.push("/sign-in")}
                className="font-display font-bold text-lg uppercase tracking-widest border border-af-border hover:border-af-border-strong text-af-muted hover:text-af-text px-10 py-4 rounded-xl transition-all">
                Sign In
              </button>
            </div>
          </div>
          {/* Right: live widget */}
          <div className="flex-1 w-full flex justify-center lg:justify-end">
            <LiveWidget />
          </div>
        </div>
      </section>

      {/* ── Stats strip ── */}
      <section className="relative z-10 border-y border-af-border bg-af-surface/60 backdrop-blur-sm">
        <div className="max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-4 divide-x divide-y md:divide-y-0 divide-af-border">
          {STATS.map(({ value, label }) => (
            <div key={label} className="flex flex-col items-center py-8 px-6 gap-1">
              <span className="font-display font-black text-5xl text-af-accent tracking-tight leading-none">{value}</span>
              <span className="text-xs text-af-dim uppercase tracking-widest font-medium">{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features grid ── */}
      <section className="relative z-10 max-w-5xl mx-auto px-6 md:px-10 py-24">
        <div className="mb-14 text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-af-dim">Platform</span>
          <h2 className="font-display font-black text-5xl md:text-6xl uppercase tracking-tight text-af-text mt-2">
            Built for the <span className="text-af-accent">pitch</span>
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map(({ icon, title, desc }) => (
            <div key={title} className="group relative bg-af-surface border border-af-border hover:border-af-accent/30 rounded-2xl p-7 transition-all duration-300">
              <div className="absolute top-0 left-0 w-12 h-12 overflow-hidden rounded-tl-2xl pointer-events-none">
                <div className="absolute top-0 left-0 w-px h-8 bg-linear-to-b from-af-accent/50 to-transparent group-hover:h-12 transition-all duration-500" />
                <div className="absolute top-0 left-0 h-px w-8 bg-linear-to-r from-af-accent/50 to-transparent group-hover:w-12 transition-all duration-500" />
              </div>
              <div className="w-10 h-10 rounded-xl bg-af-accent/10 border border-af-accent/20 flex items-center justify-center text-af-accent mb-5">{icon}</div>
              <h3 className="font-display font-bold text-2xl uppercase tracking-tight text-af-text mb-2">{title}</h3>
              <p className="text-sm text-af-muted leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="relative z-10 border-t border-af-border bg-af-surface/30 py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="mb-16 text-center">
            <span className="text-xs font-semibold uppercase tracking-widest text-af-dim">Workflow</span>
            <h2 className="font-display font-black text-5xl md:text-6xl uppercase tracking-tight text-af-text mt-2">
              How it <span className="text-af-accent">works</span>
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map(({ n, title, body }, i) => (
              <div key={n} className="relative flex flex-col gap-4">
                {/* Connector line */}
                {i < STEPS.length - 1 && (
                  <div className="hidden lg:block absolute top-6 left-[calc(100%+12px)] w-[calc(100%-24px)] h-px bg-linear-to-r from-af-accent/20 to-transparent" />
                )}
                <div className="w-12 h-12 rounded-2xl bg-af-elevated border border-af-border flex items-center justify-center shrink-0">
                  <span className="font-display font-black text-xl text-af-accent leading-none">{n}</span>
                </div>
                <div>
                  <h3 className="font-display font-bold text-xl uppercase tracking-tight text-af-text mb-1">{title}</h3>
                  <p className="text-sm text-af-muted leading-relaxed">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Hardware ── */}
      <section className="relative z-10 py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="mb-16 text-center">
            <span className="text-xs font-semibold uppercase tracking-widest text-af-dim">IoT Stack</span>
            <h2 className="font-display font-black text-5xl md:text-6xl uppercase tracking-tight text-af-text mt-2">
              The <span className="text-af-accent">hardware</span>
            </h2>
            <p className="mt-4 text-af-muted max-w-lg mx-auto text-sm leading-relaxed">
              Off-the-shelf sensors bridged to the web. No proprietary ecosystem — just open hardware and BLE.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {HARDWARE.map(({ tag, name, role, specs, color, bg, border, dot, icon }) => (
              <div key={name} className={`relative bg-af-surface border ${border} rounded-2xl p-7 flex flex-col gap-5`}>
                {/* Tag */}
                <div className={`self-start inline-flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-widest px-2.5 py-1 rounded-md border ${color} ${bg} ${border}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
                  {tag}
                </div>
                {/* Icon + name */}
                <div className={`w-14 h-14 rounded-2xl ${bg} border ${border} flex items-center justify-center ${color}`}>
                  {icon}
                </div>
                <div>
                  <h3 className="font-display font-bold text-2xl uppercase tracking-tight text-af-text">{name}</h3>
                  <p className={`text-xs font-medium uppercase tracking-widest mt-0.5 ${color}`}>{role}</p>
                </div>
                {/* Specs */}
                <ul className="flex flex-col gap-2 mt-auto">
                  {specs.map((s) => (
                    <li key={s} className="flex items-center gap-2 text-sm text-af-muted">
                      <span className={`w-1 h-1 rounded-full shrink-0 ${dot}`} />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Roles ── */}
      <section className="relative z-10 border-t border-af-border bg-af-surface/30 py-24 px-6">
        <div className="max-w-3xl mx-auto">
          <div className="mb-16 text-center">
            <span className="text-xs font-semibold uppercase tracking-widest text-af-dim">Access</span>
            <h2 className="font-display font-black text-5xl md:text-6xl uppercase tracking-tight text-af-text mt-2">
              Who is it <span className="text-af-accent">for?</span>
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {ROLES.map(({ role, headline, perks, cta, color, border, bg }) => (
              <div key={role} className={`relative bg-af-surface border ${border} ${bg} rounded-2xl p-8 flex flex-col gap-6`}>
                <div>
                  <span className={`text-xs font-bold uppercase tracking-widest ${color}`}>{role}</span>
                  <h3 className="font-display font-black text-3xl uppercase tracking-tight text-af-text mt-1">{headline}</h3>
                </div>
                <ul className="flex flex-col gap-3">
                  {perks.map((p) => (
                    <li key={p} className="flex items-start gap-2.5 text-sm text-af-muted">
                      <svg className={`mt-0.5 shrink-0 ${color}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                      {p}
                    </li>
                  ))}
                </ul>
                <button onClick={() => router.push("/sign-up")}
                  className={`mt-auto font-display font-bold text-base uppercase tracking-widest border ${border} ${color} px-6 py-3 rounded-xl hover:opacity-80 transition-opacity text-left`}>
                  {cta} →
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Manage Your Squad ── */}
      <section className="relative z-10 py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="mb-16 text-center">
            <span className="text-xs font-semibold uppercase tracking-widest text-af-dim">Squad Management</span>
            <h2 className="font-display font-black text-5xl md:text-6xl uppercase tracking-tight text-af-text mt-2">
              Manage your <span className="text-af-accent">squad</span>
            </h2>
            <p className="mt-4 text-af-muted max-w-xl mx-auto text-sm leading-relaxed">
              Everything a coach needs to run a professional academy squad — from roster management to live session oversight — in one place.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Big card: roster */}
            <div className="relative bg-af-surface border border-af-border rounded-2xl p-8 flex flex-col gap-6 overflow-hidden">
              <div className="absolute top-0 right-0 w-40 h-40 rounded-bl-full pointer-events-none"
                style={{ background: "radial-gradient(circle at top right, color-mix(in srgb, var(--af-accent) 6%, transparent), transparent 70%)" }} />
              <div className="w-11 h-11 rounded-xl bg-af-accent/10 border border-af-accent/20 flex items-center justify-center text-af-accent shrink-0">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
              </div>
              <div>
                <h3 className="font-display font-bold text-2xl uppercase tracking-tight text-af-text">Roster overview</h3>
                <p className="text-sm text-af-muted mt-2 leading-relaxed">
                  View all athletes across U15, U17, U19, and Senior groups. Search by name, filter by alert level, and jump to any athlete's detail page in one click.
                </p>
              </div>
              {/* Mock roster rows */}
              <div className="flex flex-col gap-2 mt-auto">
                {[
                  { init: "M", name: "Mihai Popescu",   age: 17, alert: "NORMAL",       ac: "text-emerald-400", ab: "bg-emerald-400/10", abr: "border-emerald-400/20", dot: "bg-emerald-400" },
                  { init: "A", name: "Andrei Ionescu",  age: 16, alert: "ACCUMULATION", ac: "text-amber-400",   ab: "bg-amber-400/10",   abr: "border-amber-400/20",   dot: "bg-amber-400" },
                  { init: "R", name: "Radu Constantin", age: 17, alert: "CRITICAL",      ac: "text-rose-400",   ab: "bg-rose-400/10",    abr: "border-rose-400/20",    dot: "bg-rose-400" },
                ].map(({ init, name, age, alert, ac, ab, abr, dot }) => (
                  <div key={name} className="flex items-center justify-between bg-af-elevated rounded-xl px-4 py-3 border border-af-border">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-af-accent/10 border border-af-accent/20 flex items-center justify-center text-af-accent text-xs font-bold">{init}</div>
                      <div>
                        <p className="text-sm font-semibold text-af-text">{name}</p>
                        <p className="text-xs text-af-dim">{age} y/o</p>
                      </div>
                    </div>
                    <span className={`inline-flex items-center gap-1 text-[0.6rem] font-bold uppercase tracking-widest px-2 py-0.5 rounded-md border ${ac} ${ab} ${abr}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
                      {alert === "NORMAL" ? "Normal" : alert === "ACCUMULATION" ? "Accumulation" : "Critical"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right column: 2 smaller cards */}
            <div className="flex flex-col gap-5">
              <div className="relative bg-af-surface border border-af-border rounded-2xl p-7 flex flex-col gap-4 overflow-hidden">
                <div className="w-11 h-11 rounded-xl bg-sky-400/10 border border-sky-400/20 flex items-center justify-center text-sky-400 shrink-0">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                </div>
                <div>
                  <h3 className="font-display font-bold text-xl uppercase tracking-tight text-af-text">Session management</h3>
                  <p className="text-sm text-af-muted mt-1.5 leading-relaxed">
                    Create training sessions, attach athlete data, import from Excel, or record live. All sessions are stored with full metrics history.
                  </p>
                </div>
                <div className="flex gap-2 flex-wrap mt-auto">
                  {["Training", "Match", "Test"].map((t, i) => (
                    <span key={t} className={`text-[0.65rem] font-bold uppercase tracking-widest px-2.5 py-1 rounded-md ${i === 0 ? "text-blue-400 bg-blue-400/10 border border-blue-400/20" : i === 1 ? "text-violet-400 bg-violet-400/10 border border-violet-400/20" : "text-cyan-400 bg-cyan-400/10 border border-cyan-400/20"}`}>{t}</span>
                  ))}
                </div>
              </div>

              <div className="relative bg-af-surface border border-af-border rounded-2xl p-7 flex flex-col gap-4">
                <div className="w-11 h-11 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                </div>
                <div>
                  <h3 className="font-display font-bold text-xl uppercase tracking-tight text-af-text">Group analytics</h3>
                  <p className="text-sm text-af-muted mt-1.5 leading-relaxed">
                    Track aggregate load, HR%, and distance per group. Spot which squads are overreaching before injuries happen.
                  </p>
                </div>
                <div className="flex items-end gap-1 h-10 mt-auto">
                  {[40, 65, 55, 80, 70, 90, 60, 75, 85, 50, 70, 88].map((h, i) => (
                    <div key={i} className="flex-1 rounded-sm bg-amber-400/30" style={{ height: `${h}%` }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Athlete Readiness ── */}
      <section className="relative z-10 border-t border-af-border bg-af-surface/30 py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="mb-16 text-center">
            <span className="text-xs font-semibold uppercase tracking-widest text-af-dim">Coming Soon</span>
            <h2 className="font-display font-black text-5xl md:text-6xl uppercase tracking-tight text-af-text mt-2">
              Athlete <span className="text-af-accent">readiness</span>
            </h2>
            <p className="mt-4 text-af-muted max-w-xl mx-auto text-sm leading-relaxed">
              Before every session, athletes report how they feel — selecting sore or fatigued muscle groups on a body map. Coaches get notified instantly and can adjust training accordingly.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            {/* Left: body avatar mock */}
            <div className="flex justify-center">
              <BodyAvatarMock />
            </div>

            {/* Right: feature bullets */}
            <div className="flex flex-col gap-6">
              {[
                {
                  color: "text-rose-400", bg: "bg-rose-400/10", border: "border-rose-400/20", dot: "bg-rose-400",
                  title: "Tap to report soreness",
                  desc: "Athletes select one or multiple muscle groups directly on a body silhouette — no forms, no typing. Quick check-in before training.",
                },
                {
                  color: "text-amber-400", bg: "bg-amber-400/10", border: "border-amber-400/20", dot: "bg-amber-400",
                  title: "Fatigue & wellness flags",
                  desc: "Beyond muscle soreness — report general fatigue, sleep quality, or mental readiness. Gives coaches the full pre-session picture.",
                },
                {
                  color: "text-sky-400", bg: "bg-sky-400/10", border: "border-sky-400/20", dot: "bg-sky-400",
                  title: "Coach gets notified",
                  desc: "The moment an athlete flags a concern, the coach sees it on the squad dashboard with the affected muscle groups highlighted.",
                },
                {
                  color: "text-af-accent", bg: "bg-af-accent/10", border: "border-af-accent/20", dot: "bg-af-accent",
                  title: "Exercise suggestions",
                  desc: "Coaches can prescribe modified drills or recovery exercises per athlete based on the reported condition — or let the system suggest them.",
                },
              ].map(({ color, bg, border, dot, title, desc }) => (
                <div key={title} className="flex gap-4">
                  <div className={`mt-1 w-8 h-8 rounded-lg ${bg} border ${border} flex items-center justify-center shrink-0`}>
                    <span className={`w-2 h-2 rounded-full ${dot}`} />
                  </div>
                  <div>
                    <h4 className={`font-display font-bold text-lg uppercase tracking-tight ${color}`}>{title}</h4>
                    <p className="text-sm text-af-muted mt-1 leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Bottom CTA ── */}
      <section className="relative z-10 border-t border-af-border px-6 py-24 text-center">
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse at center bottom, color-mix(in srgb, var(--af-accent) 5%, transparent) 0%, transparent 60%)" }} />
        <h2 className="font-display font-black text-5xl md:text-7xl uppercase tracking-tight text-af-text relative z-10">
          Ready to <span className="text-af-accent">perform?</span>
        </h2>
        <p className="mt-4 text-af-muted text-lg relative z-10">Create a coach or athlete account and start monitoring today.</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4 relative z-10">
          <button onClick={() => router.push("/sign-up")}
            className="font-display font-bold text-xl uppercase tracking-widest bg-af-accent text-af-base px-12 py-4 rounded-xl hover:opacity-90 transition-opacity">
            Create Account
          </button>
          <button onClick={() => router.push("/sign-in")}
            className="font-display font-bold text-xl uppercase tracking-widest border border-af-border hover:border-af-border-strong text-af-dim hover:text-af-muted px-12 py-4 rounded-xl transition-all">
            Sign In
          </button>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="relative z-10 border-t border-af-border px-8 py-6 flex items-center justify-between">
        <span className="font-display font-bold text-sm uppercase tracking-widest text-af-dim">
          Athlete<span className="text-af-accent/50">Flow</span>
        </span>
        <span className="text-xs text-af-dim">© {new Date().getFullYear()} — Real-time performance monitoring</span>
      </footer>
    </main>
  );
}
