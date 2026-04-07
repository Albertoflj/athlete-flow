"use client";

import type { ReactNode } from "react";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  ComposedChart, XAxis, YAxis, CartesianGrid, Cell,
} from "recharts";
import {
  ChartContainer, ChartTooltip, ChartTooltipContent,
  ChartLegend, ChartLegendContent, type ChartConfig,
} from "@/components/ui/chart";

export type ChartPoint = {
  date: string;
  sessionType: string;
  hrAvg: number | null;
  hrMax: number | null;
  cardioLoad: number | null;
  muscleLoad: number | null;
  distance: number | null;
  sprintCount: number | null;
  vo2max: number | null;
  alertLevel: string | null;
  duration: number;
  maxSpeed: number | null;
};

function fmtDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(new Date(iso));
}

function fmtLabel(v: unknown) { return fmtDate(v as string); }

const ALERT_SEVERITY: Record<string, number> = {
  NORMAL: 1, ACCUMULATION: 2, SYSTEMIC_ALERT: 3, CRITICAL: 4,
};
const ALERT_COLORS: Record<string, string> = {
  NORMAL: "#4ade80", ACCUMULATION: "#fbbf24", SYSTEMIC_ALERT: "#fb923c", CRITICAL: "#f87171",
};
const ALERT_TICK = ["", "Normal", "Accum.", "Alert", "Critical"];

const hrConfig: ChartConfig = {
  hrAvg: { label: "HR Avg", color: "#60a5fa" },
  hrMax: { label: "HR Max", color: "#f87171" },
};
const loadConfig: ChartConfig = {
  cardioLoad: { label: "Cardio", color: "#34d399" },
  muscleLoad: { label: "Muscle", color: "#fb923c" },
};
const distConfig: ChartConfig = {
  distance: { label: "Distance (km)", color: "#a78bfa" },
  sprintCount: { label: "Sprints", color: "#fbbf24" },
};
const vo2Config: ChartConfig = {
  vo2max: { label: "VO2max", color: "#22d3ee" },
};
const alertConfig: ChartConfig = {
  severity: { label: "Alert Level", color: "#4ade80" },
};

const axisProps = {
  stroke: "var(--color-af-border)",
  tick: { fill: "var(--color-af-dim)", fontSize: 11 },
} as const;

function ChartCard({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={`bg-af-surface border border-af-border rounded-xl p-5 ${className ?? ""}`}>
      <p className="text-xs font-semibold text-af-dim uppercase tracking-wider mb-4">{title}</p>
      {children}
    </div>
  );
}

export default function AthleteCharts({ data }: { data: ChartPoint[] }) {
  if (data.length === 0) {
    return (
      <p className="text-center py-12 text-neutral-500 text-sm">No session data yet.</p>
    );
  }

  const alertData = data
    .filter((d) => d.alertLevel != null)
    .map((d) => ({ date: d.date, severity: ALERT_SEVERITY[d.alertLevel!] ?? 0, alertLevel: d.alertLevel }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

      {/* Heart Rate */}
      <ChartCard title="Heart Rate">
        <ChartContainer config={hrConfig} className="h-[260px] aspect-auto">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-af-elevated)" />
            <XAxis dataKey="date" tickFormatter={fmtDate} {...axisProps} />
            <YAxis {...axisProps} unit=" bpm" />
            <ChartTooltip content={<ChartTooltipContent labelFormatter={fmtLabel} />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Line dataKey="hrAvg" stroke="var(--color-hrAvg)" dot={false} strokeWidth={2} connectNulls />
            <Line dataKey="hrMax" stroke="var(--color-hrMax)" dot={false} strokeWidth={2} connectNulls />
          </LineChart>
        </ChartContainer>
      </ChartCard>

      {/* Training Load */}
      <ChartCard title="Training Load">
        <ChartContainer config={loadConfig} className="h-[260px] aspect-auto">
          <AreaChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-af-elevated)" />
            <XAxis dataKey="date" tickFormatter={fmtDate} {...axisProps} />
            <YAxis {...axisProps} />
            <ChartTooltip content={<ChartTooltipContent labelFormatter={fmtLabel} />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Area dataKey="cardioLoad" stroke="var(--color-cardioLoad)" fill="var(--color-cardioLoad)" fillOpacity={0.15} strokeWidth={2} connectNulls />
            <Area dataKey="muscleLoad" stroke="var(--color-muscleLoad)" fill="var(--color-muscleLoad)" fillOpacity={0.15} strokeWidth={2} connectNulls />
          </AreaChart>
        </ChartContainer>
      </ChartCard>

      {/* Distance & Sprints — full width */}
      <ChartCard title="Distance & Sprints" className="lg:col-span-2">
        <ChartContainer config={distConfig} className="h-[260px] aspect-auto">
          <ComposedChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-af-elevated)" />
            <XAxis dataKey="date" tickFormatter={fmtDate} {...axisProps} />
            <YAxis yAxisId="dist" {...axisProps} unit=" km" />
            <YAxis yAxisId="sprint" orientation="right" {...axisProps} />
            <ChartTooltip content={<ChartTooltipContent labelFormatter={fmtLabel} />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar yAxisId="dist" dataKey="distance" fill="var(--color-distance)" radius={[3, 3, 0, 0]} />
            <Line yAxisId="sprint" dataKey="sprintCount" stroke="var(--color-sprintCount)" dot={{ r: 4 }} strokeWidth={2} connectNulls />
          </ComposedChart>
        </ChartContainer>
      </ChartCard>

      {/* VO2max */}
      <ChartCard title="VO2max Trend">
        <ChartContainer config={vo2Config} className="h-[260px] aspect-auto">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-af-elevated)" />
            <XAxis dataKey="date" tickFormatter={fmtDate} {...axisProps} />
            <YAxis {...axisProps} domain={["auto", "auto"]} />
            <ChartTooltip content={<ChartTooltipContent labelFormatter={fmtLabel} />} />
            <Line dataKey="vo2max" stroke="var(--color-vo2max)" dot={{ r: 4 }} strokeWidth={2} connectNulls />
          </LineChart>
        </ChartContainer>
      </ChartCard>

      {/* Alert Level */}
      <ChartCard title="Alert Level History">
        {alertData.length === 0 ? (
          <p className="text-neutral-500 text-sm">No alert data.</p>
        ) : (
          <ChartContainer config={alertConfig} className="h-[260px] aspect-auto">
            <BarChart data={alertData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-af-elevated)" />
              <XAxis dataKey="date" tickFormatter={fmtDate} {...axisProps} />
              <YAxis
                {...axisProps}
                domain={[0, 4]}
                ticks={[1, 2, 3, 4]}
                tickFormatter={(v: number) => ALERT_TICK[v] ?? ""}
                width={56}
              />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={fmtLabel} />} />
              <Bar dataKey="severity" radius={[3, 3, 0, 0]}>
                {alertData.map((d, i) => (
                  <Cell key={i} fill={ALERT_COLORS[d.alertLevel ?? "NORMAL"] ?? "#4ade80"} />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </ChartCard>

    </div>
  );
}
