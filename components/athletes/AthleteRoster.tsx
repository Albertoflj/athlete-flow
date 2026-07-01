"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { IconChevronRight, IconUsers, IconSearch, IconX } from "@tabler/icons-react";
import { useCoachLive } from "@/lib/use-coach-live";

// ─── Types ────────────────────────────────────────────────────────────────────

type AthleteRow = {
  id: number;
  user: { name: string | null; dateOfBirth: Date | null };
  sessionData: { alertLevel: string | null; hrAvg: number | null; distance: number | null }[];
  conditions: { id: number }[];
};

type Props = {
  athletes: AthleteRow[];
  slug: string;
  meta: { text: string; bg: string; border: string; bar: string } | null;
};

// ─── Design maps ──────────────────────────────────────────────────────────────

const alertMeta: Record<string, { text: string; bg: string; border: string; dot: string; label: string }> = {
  NORMAL:         { text: "text-emerald-400", bg: "bg-emerald-400/10", border: "border-emerald-400/20", dot: "bg-emerald-400", label: "Normal" },
  ACCUMULATION:   { text: "text-amber-400",   bg: "bg-amber-400/10",   border: "border-amber-400/20",   dot: "bg-amber-400",   label: "Accumulation" },
  SYSTEMIC_ALERT: { text: "text-orange-400",  bg: "bg-orange-400/10",  border: "border-orange-400/20",  dot: "bg-orange-400",  label: "Systemic Alert" },
  CRITICAL:       { text: "text-rose-400",    bg: "bg-rose-400/10",    border: "border-rose-400/20",    dot: "bg-rose-400",    label: "Critical" },
};

const ALERT_LEVELS = [
  { value: "ALL",            label: "All statuses" },
  { value: "NORMAL",         label: "Normal" },
  { value: "ACCUMULATION",   label: "Accumulation" },
  { value: "SYSTEMIC_ALERT", label: "Systemic Alert" },
  { value: "CRITICAL",       label: "Critical" },
];

// ─── Helper ───────────────────────────────────────────────────────────────────

function getAge(dob: Date | null): string {
  if (!dob) return "—";
  return Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 86_400_000)).toString();
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AthleteRoster({ athletes, slug, meta }: Props) {
  const [searchQuery, setSearchQuery] = useState("");
  const [alertFilter, setAlertFilter] = useState("ALL");
  const { liveById } = useCoachLive();

  const filteredAthletes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return athletes.filter((a) => {
      const nameMatch = !q || (a.user.name ?? "").toLowerCase().includes(q);
      const alertLevel = a.sessionData[0]?.alertLevel ?? null;
      const alertMatch = alertFilter === "ALL" || alertLevel === alertFilter;
      return nameMatch && alertMatch;
    });
  }, [athletes, searchQuery, alertFilter]);

  const isFiltered = searchQuery.trim() !== "" || alertFilter !== "ALL";
  const countLabel = isFiltered
    ? `${filteredAthletes.length} of ${athletes.length} athletes`
    : `${athletes.length} athletes`;

  return (
    <section>
      {/* Header */}
      <h2 className="flex items-center gap-2 text-xs font-semibold text-af-dim uppercase tracking-widest mb-4">
        <IconUsers size={13} /> Squad · {countLabel}
      </h2>

      {/* Filter bar */}
      <div className="flex flex-wrap gap-2 mb-4">
        {/* Search input */}
        <div className="relative flex-1 min-w-[180px]">
          <IconSearch size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-af-dim pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name…"
            className="w-full h-8 bg-af-surface border border-af-border rounded-lg pl-7 pr-7 text-sm text-af-text placeholder:text-af-dim focus:outline-none focus:border-af-border-strong transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-af-dim hover:text-af-text transition-colors"
            >
              <IconX size={13} />
            </button>
          )}
        </div>

        {/* Alert level filter */}
        <select
          value={alertFilter}
          onChange={(e) => setAlertFilter(e.target.value)}
          className="h-8 bg-af-surface border border-af-border rounded-lg px-2.5 text-sm text-af-text focus:outline-none focus:border-af-border-strong transition-colors cursor-pointer"
        >
          {ALERT_LEVELS.map((lvl) => (
            <option key={lvl.value} value={lvl.value}>
              {lvl.label}
            </option>
          ))}
        </select>
      </div>

      {/* Roster grid */}
      {filteredAthletes.length === 0 ? (
        <div className="bg-af-surface border border-af-border rounded-xl px-6 py-10 text-center">
          <p className="text-af-muted text-sm">No athletes match your search.</p>
          <button
            onClick={() => { setSearchQuery(""); setAlertFilter("ALL"); }}
            className="mt-2 text-xs text-af-accent hover:underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {filteredAthletes.map((a) => {
            const latestData = a.sessionData[0];
            const alertM = latestData?.alertLevel ? alertMeta[latestData.alertLevel] : null;
            const live = liveById.get(a.id);
            const href = live
              ? `/dashboard/groups/${slug}/athletes/${a.id}?tab=live`
              : `/dashboard/groups/${slug}/athletes/${a.id}`;
            return (
              <Link key={a.id} href={href} className="block group/row">
                <div className="bg-af-surface border border-af-border rounded-xl px-4 py-3.5 flex items-center justify-between gap-3 transition-colors hover:border-af-border-strong">
                  {/* Avatar + name */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-base shrink-0 ${meta ? `${meta.bg} ${meta.border} ${meta.text} border` : "bg-af-border text-af-muted"}`}>
                      {(a.user.name ?? "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-af-text truncate">{a.user.name}</p>
                      <p className="text-xs text-af-dim">{getAge(a.user.dateOfBirth)} y/o</p>
                    </div>
                  </div>

                  {/* Right: unseen condition dot + alert + chevron */}
                  <div className="flex items-center gap-2 shrink-0">
                    {live && (
                      <span
                        title="În antrenament acum"
                        className="inline-flex items-center gap-1 text-[0.65rem] font-medium px-2 py-0.5 rounded-md border text-green-400 bg-green-400/10 border-green-400/20"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                        LIVE
                        {typeof live.hr === "number" && <span className="tabular-nums">{live.hr} bpm</span>}
                      </span>
                    )}
                    {a.conditions.length > 0 && (
                      <span title="Unseen condition report" className="w-2 h-2 rounded-full bg-af-accent animate-pulse" />
                    )}
                    {alertM ? (
                      <span className={`inline-flex items-center gap-1 text-[0.65rem] font-medium px-2 py-0.5 rounded-md border ${alertM.text} ${alertM.bg} ${alertM.border}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${alertM.dot}`} />
                        {alertM.label}
                      </span>
                    ) : (
                      <span className="text-xs text-af-border-strong">—</span>
                    )}
                    <IconChevronRight size={15} className="text-af-border-strong transition-colors group-hover/row:text-af-accent" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
