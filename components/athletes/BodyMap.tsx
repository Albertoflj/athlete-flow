"use client";

import { useEffect, useRef, useState } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

export type MuscleState = "sore" | "injured";
export type MuscleData = Record<string, MuscleState>;

type View = "front" | "back";

interface Props {
  value: MuscleData;
  onChange?: (data: MuscleData) => void;
  readOnly?: boolean;
}

// ─── Known muscle group IDs in the SVGs ──────────────────────────────────────

const MUSCLE_IDS = new Set([
  // front
  "calves", "quads", "abdominals", "obliques", "hands", "forearms",
  "biceps", "front-shoulders", "chest", "traps", "shoulders",
  "elbow", "wrist", "ankles", "hips", "knees",
  // back
  "hamstrings", "glutes", "lats", "lowerback", "lower-spine",
  "upper-spine", "scapula", "traps-middle", "rear-shoulders", "triceps",
]);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function labelFromId(id: string) {
  return id.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

function nextState(current: MuscleState | undefined): MuscleState | null {
  if (!current) return "sore";
  if (current === "sore") return "injured";
  return null;
}

// Base / sore / injured fill colors (explicit hex — no CSS var needed in SVG context)
const COLOR_BASE    = "#3a4155";
const COLOR_HOVER   = "#5a6280";
const COLOR_SORE    = "#f59e0b";
const COLOR_INJURED = "#f87171";
const COLOR_MODEL   = "none";

// ─── Component ────────────────────────────────────────────────────────────────

export default function BodyMap({ value, onChange, readOnly = false }: Props) {
  const [view, setView]   = useState<View>("front");
  const [hovered, setHovered] = useState<string | null>(null);
  const [loaded, setLoaded] = useState({ front: false, back: false });
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef  = useRef<HTMLDivElement>(null);

  const containerRef = view === "front" ? frontRef : backRef;

  // ── Load + paint SVG into a div ─────────────────────────────────────────────
  function loadSvg(url: string, div: HTMLDivElement, onDone: () => void) {
    fetch(url)
      .then((r) => r.text())
      .then((raw) => {
        // Parse into a real DOM so we can manipulate elements properly
        const parser = new DOMParser();
        const doc = parser.parseFromString(raw, "image/svg+xml");
        const svg = doc.querySelector("svg");
        if (!svg) return;

        // Make SVG fill the container
        svg.setAttribute("width", "100%");
        svg.setAttribute("height", "100%");
        svg.removeAttribute("class");

        // Process every <g> in the SVG
        svg.querySelectorAll("g").forEach((g) => {
          const id = g.getAttribute("id") ?? "";

          if (g.classList.contains("body-map__model") || id === "body-map__model") {
            // Outline — keep stroke, no fill, no pointer events
            g.style.fill = COLOR_MODEL;
            g.style.pointerEvents = "none";
            return;
          }

          if (MUSCLE_IDS.has(id)) {
            // Interactive muscle group
            g.removeAttribute("class");
            g.setAttribute("class", "bm-group");
            g.style.fill = COLOR_BASE;
            g.style.cursor = readOnly ? "default" : "pointer";
            g.style.transition = "fill 0.15s ease";

            // Remove fill from all child paths so they inherit from <g>
            g.querySelectorAll("[fill]").forEach((el) => {
              const f = el.getAttribute("fill");
              if (f && f !== "none") el.removeAttribute("fill");
            });
          } else if (id.startsWith("hover") || id === "body") {
            // Decorative hover groups — hide
            g.style.display = "none";
          }
        });

        div.innerHTML = "";
        div.appendChild(svg);
        onDone();
      });
  }

  // Load SVGs on mount
  useEffect(() => {
    if (frontRef.current) loadSvg("/body/front.svg", frontRef.current, () => setLoaded((l) => ({ ...l, front: true })));
    if (backRef.current)  loadSvg("/body/back.svg",  backRef.current,  () => setLoaded((l) => ({ ...l, back: true })));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Repaint fills whenever value, view, or a newly-loaded SVG changes ───────
  useEffect(() => {
    [frontRef.current, backRef.current].forEach((container) => {
      if (!container) return;
      container.querySelectorAll<SVGGElement>("g.bm-group").forEach((g) => {
        const id = g.id;
        const state = value[id];
        if (state === "sore")    g.style.fill = COLOR_SORE;
        else if (state === "injured") g.style.fill = COLOR_INJURED;
        else                     g.style.fill = COLOR_BASE;
      });
    });
  }, [value, view, loaded]);

  // ── Hover ────────────────────────────────────────────────────────────────────
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (readOnly) return;
    const target = e.target as SVGElement;
    const g = target.closest<SVGGElement>("g.bm-group");
    if (!g) { setHovered(null); return; }

    setHovered(g.id);

    // Paint hover color only if not already flagged
    containerRef.current?.querySelectorAll<SVGGElement>("g.bm-group").forEach((el) => {
      const state = value[el.id];
      if (el === g) {
        if (!state) el.style.fill = COLOR_HOVER;
      } else {
        if (!state) el.style.fill = COLOR_BASE;
      }
    });
  };

  const handleMouseLeave = () => {
    setHovered(null);
    // Reset hover fills
    containerRef.current?.querySelectorAll<SVGGElement>("g.bm-group").forEach((g) => {
      const state = value[g.id];
      if (!state) g.style.fill = COLOR_BASE;
    });
  };

  // ── Click ─────────────────────────────────────────────────────────────────────
  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (readOnly || !onChange) return;
    const target = e.target as SVGElement;
    const g = target.closest<SVGGElement>("g.bm-group");
    if (!g) return;

    const id = g.id;
    const next = nextState(value[id]);
    const updated = { ...value };
    if (next === null) delete updated[id];
    else updated[id] = next;
    onChange(updated);
  };

  const wrapperClass = "w-full h-full [&_svg]:w-full [&_svg]:h-full";

  return (
    <div className="flex flex-col items-center gap-4 w-full">
      {/* Front / Back toggle */}
      <div className="flex rounded-lg border border-af-border overflow-hidden text-xs font-semibold uppercase tracking-widest">
        {(["front", "back"] as View[]).map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`px-5 py-2 transition-colors ${
              view === v
                ? "bg-af-accent text-af-base"
                : "bg-af-surface text-af-muted hover:text-af-text"
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      {/* SVG container — both mounted, only one visible */}
      <div className="relative w-full max-w-70 mx-auto">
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

        {/* Hovered label */}
        {hovered && (
          <div className="absolute bottom-2 left-0 right-0 flex justify-center pointer-events-none">
            <span className="bg-af-elevated border border-af-border text-af-text text-xs px-3 py-1 rounded-full shadow">
              {value[hovered] ? (
                <span className={value[hovered] === "sore" ? "text-amber-400" : "text-rose-400"}>
                  {labelFromId(hovered)} — {value[hovered]}
                </span>
              ) : (
                labelFromId(hovered)
              )}
            </span>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-af-muted">
        {!readOnly && (
          <span className="text-af-dim text-center">Tap once = sore · twice = injured · tap again = clear</span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm" style={{ background: COLOR_SORE }} /> Sore
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm" style={{ background: COLOR_INJURED }} /> Injured
        </span>
      </div>
    </div>
  );
}
