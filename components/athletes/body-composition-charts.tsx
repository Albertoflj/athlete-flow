"use client";

import type { ReactNode } from "react";
import {
  LineChart, Line, BarChart, Bar, ComposedChart,
  XAxis, YAxis, CartesianGrid, ReferenceArea,
} from "recharts";
import {
  ChartContainer, ChartTooltip, ChartTooltipContent,
  ChartLegend, ChartLegendContent, type ChartConfig,
} from "@/components/ui/chart";

export type SerializedMeasurement = {
  id: number;
  athleteId: number;
  date: string;
  height: number | null;
  weight: number | null;
  fatPercent: number | null;
  fatMass: number | null;
  fatFreeMass: number | null;
  muscleMass: number | null;
  bmi: number | null;
  metabolicAge: number | null;
};

type Props = {
  measurements: SerializedMeasurement[];
  actualAge?: number;
};

function fmtDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(new Date(iso));
}

function fmtLabel(v: unknown) { return fmtDate(v as string); }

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

const weightConfig: ChartConfig = {
  weight: { label: "Weight (kg)", color: "#60a5fa" },
};

const bmiConfig: ChartConfig = {
  bmi: { label: "BMI", color: "#a78bfa" },
};

const compConfig: ChartConfig = {
  fatMass:     { label: "Fat Mass (kg)",      color: "#f87171" },
  fatFreeMass: { label: "Fat-Free Mass (kg)", color: "#34d399" },
  muscleMass:  { label: "Muscle Mass (kg)",   color: "#60a5fa" },
};

export default function BodyCompositionCharts({ measurements, actualAge }: Props) {
  if (measurements.length === 0) {
    return (
      <p className="text-center py-12 text-af-dim text-sm">No body composition data yet.</p>
    );
  }

  const hasBmi         = measurements.some((m) => m.bmi != null);
  const hasComposition = measurements.some((m) => m.fatMass != null || m.fatFreeMass != null || m.muscleMass != null);
  const hasMetabolicAge = measurements.some((m) => m.metabolicAge != null);
  const latest = measurements[measurements.length - 1];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

      {/* Weight Trend */}
      <ChartCard title="Weight Trend">
        <ChartContainer config={weightConfig} className="h-[260px] aspect-auto">
          <LineChart data={measurements}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-af-elevated)" />
            <XAxis dataKey="date" tickFormatter={fmtDate} {...axisProps} />
            <YAxis {...axisProps} unit=" kg" />
            <ChartTooltip content={<ChartTooltipContent labelFormatter={fmtLabel} />} />
            <Line dataKey="weight" stroke="var(--color-weight)" dot={{ r: 4 }} strokeWidth={2} connectNulls />
          </LineChart>
        </ChartContainer>
      </ChartCard>

      {/* BMI */}
      <ChartCard title="BMI">
        {!hasBmi ? (
          <p className="text-af-muted text-sm">No BMI data available.</p>
        ) : (
          <ChartContainer config={bmiConfig} className="h-[260px] aspect-auto">
            <ComposedChart data={measurements}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-af-elevated)" />
              <XAxis dataKey="date" tickFormatter={fmtDate} {...axisProps} />
              <YAxis {...axisProps} domain={[14, 35]} />
              <ReferenceArea y1={0}    y2={18.5} fill="#fbbf24" fillOpacity={0.08} />
              <ReferenceArea y1={18.5} y2={24.9} fill="#34d399" fillOpacity={0.08} />
              <ReferenceArea y1={25}   y2={35}   fill="#f87171" fillOpacity={0.08} />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={fmtLabel} />} />
              <Line dataKey="bmi" stroke="var(--color-bmi)" dot={{ r: 4 }} strokeWidth={2} connectNulls />
            </ComposedChart>
          </ChartContainer>
        )}
      </ChartCard>

      {/* Body Composition Breakdown — full width */}
      <ChartCard title="Body Composition Breakdown" className="lg:col-span-2">
        {!hasComposition ? (
          <p className="text-af-muted text-sm">No detailed body composition data available.</p>
        ) : (
          <ChartContainer config={compConfig} className="h-[260px] aspect-auto">
            <BarChart data={measurements}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-af-elevated)" />
              <XAxis dataKey="date" tickFormatter={fmtDate} {...axisProps} />
              <YAxis {...axisProps} unit=" kg" />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={fmtLabel} />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="fatMass"     stackId="body" fill="var(--color-fatMass)"     radius={[0, 0, 0, 0]} />
              <Bar dataKey="fatFreeMass" stackId="body" fill="var(--color-fatFreeMass)" radius={[0, 0, 0, 0]} />
              <Bar dataKey="muscleMass"  stackId="body" fill="var(--color-muscleMass)"  radius={[3, 3, 0, 0]} />
            </BarChart>
          </ChartContainer>
        )}
      </ChartCard>

      {/* Metabolic Age vs Actual Age */}
      <ChartCard title="Metabolic Age">
        {!hasMetabolicAge ? (
          <p className="text-af-muted text-sm">Metabolic age not available.</p>
        ) : (
          <div className="flex items-center justify-around py-6">
            <div className="text-center">
              <p className="text-xs text-af-dim uppercase tracking-widest mb-2">Metabolic Age</p>
              <p className={`font-display font-bold text-5xl tracking-tight ${
                actualAge == null
                  ? "text-af-text"
                  : latest.metabolicAge! < actualAge
                    ? "text-emerald-400"
                    : latest.metabolicAge! > actualAge
                      ? "text-rose-400"
                      : "text-af-text"
              }`}>
                {latest.metabolicAge}
              </p>
              <p className="text-xs text-af-dim mt-1">years</p>
            </div>
            <div className="w-px h-16 bg-af-border" />
            <div className="text-center">
              <p className="text-xs text-af-dim uppercase tracking-widest mb-2">Actual Age</p>
              <p className="font-display font-bold text-5xl tracking-tight text-af-text">
                {actualAge ?? "—"}
              </p>
              <p className="text-xs text-af-dim mt-1">years</p>
            </div>
          </div>
        )}
      </ChartCard>

    </div>
  );
}
