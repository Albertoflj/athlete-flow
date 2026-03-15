"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { IconUpload } from "@tabler/icons-react";
import { DashboardHeader } from "./DashboardHeader";
import ImportSessionModal from "@/components/import/ImportSessionModal";

// ─── Types ────────────────────────────────────────────────────────────────────

type Group = {
  id: number;
  name: string;
  ageCategory: string;
  sport: string;
  _count: { athletes: number };
  sessions: { date: string; type: string }[];
};

type SessionUser = {
  name: string | null;
  email: string;
};

interface CoachViewProps {
  user: SessionUser;
}

// ─── Color maps ───────────────────────────────────────────────────────────────

const categoryColors: Record<string, string> = {
  U15:    "text-sky-400 bg-sky-400/10 border-sky-400/20",
  U17:    "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  U19:    "text-amber-400 bg-amber-400/10 border-amber-400/20",
  SENIOR: "text-rose-400 bg-rose-400/10 border-rose-400/20",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function timeAgo(dateStr: string): string {
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86_400_000);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return `${days}d ago`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function CoachView({ user }: CoachViewProps) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    fetch("/api/groups")
      .then((r) => r.json())
      .then((d) => setGroups(d.groups ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen bg-neutral-950 text-white">
      <DashboardHeader />

      <div className="max-w-7xl mx-auto px-8 py-8">
        <div className="mb-8 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold">My Groups</h1>
            <p className="text-neutral-500 text-sm mt-1">{user.name || user.email}</p>
          </div>
          <Button onClick={() => setImportOpen(true)} className="gap-2">
            <IconUpload size={16} />
            Import Training Session
          </Button>
        </div>

        <ImportSessionModal open={importOpen} onClose={() => setImportOpen(false)} />

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Spinner size="lg" className="text-neutral-600" />
          </div>
        ) : groups.length === 0 ? (
          <p className="text-neutral-500">No groups yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {groups.map((group) => (
              <Link key={group.id} href={`/dashboard/groups/${group.ageCategory.toLowerCase()}`}>
                <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 hover:border-neutral-600 transition-colors h-full flex flex-col">
                  <div className="flex items-start justify-between mb-4">
                    <span className={`text-xs font-semibold px-2 py-1 rounded-md border ${categoryColors[group.ageCategory] ?? "text-neutral-400 border-neutral-700"}`}>
                      {group.ageCategory}
                    </span>
                    <span className="text-xs text-neutral-500">{group.sport}</span>
                  </div>
                  <h3 className="text-lg font-semibold mb-1">{group.name}</h3>
                  <p className="text-neutral-400 text-sm mb-auto">
                    {group._count.athletes} {group._count.athletes === 1 ? "athlete" : "athletes"}
                  </p>
                  <p className="text-xs text-neutral-600 mt-4">
                    {group.sessions[0]
                      ? `Last session ${timeAgo(group.sessions[0].date)}`
                      : "No sessions yet"}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
