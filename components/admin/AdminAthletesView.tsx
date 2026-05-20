"use client";

import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import { IconPlus, IconPencil, IconTrash } from "@tabler/icons-react";
import AddAthleteModal from "./AddAthleteModal";
import EditAthleteModal from "./EditAthleteModal";

type Athlete = {
  id: number;
  name: string | null;
  email: string;
  createdAt: string;
  coachName: string | null;
  group: { id: number; name: string; ageCategory: string } | null;
  ageCategory: string | null;
};

const categoryColor: Record<string, string> = {
  U13:    "text-violet-400 bg-violet-400/10 border-violet-400/20",
  U15:    "text-sky-400 bg-sky-400/10 border-sky-400/20",
  U17:    "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  U19:    "text-amber-400 bg-amber-400/10 border-amber-400/20",
  SENIOR: "text-rose-400 bg-rose-400/10 border-rose-400/20",
};

export default function AdminAthletesView() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [loading, setLoading]   = useState(true);
  const [modalOpen, setModalOpen]   = useState(false);
  const [editTarget, setEditTarget] = useState<Athlete | null>(null);
  const [deleteId, setDeleteId]     = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    fetch("/api/admin/athletes")
      .then((r) => r.json())
      .then((d) => setAthletes(d.athletes ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const deleteAthlete = async (id: number) => {
    setDeleteError(null);
    const res = await fetch(`/api/admin/athletes/${id}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) { setDeleteError(d.error ?? "Delete failed"); return; }
    setDeleteId(null);
    load();
  };

  return (
    <div className="max-w-screen-2xl mx-auto px-6 lg:px-10 py-8">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-3xl tracking-tight text-af-text leading-none">Athletes</h1>
          <p className="text-sm text-af-dim mt-1">{athletes.length} total</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-af-accent text-af-base text-sm font-bold font-display rounded-xl hover:bg-af-accent/90 transition-colors whitespace-nowrap"
        >
          <IconPlus size={15} />
          Add Athlete
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" className="text-af-border" /></div>
      ) : athletes.length === 0 ? (
        <p className="text-af-dim text-sm">No athletes yet.</p>
      ) : (
        <div className="bg-af-surface border border-af-border rounded-2xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-af-border">
                <th className="text-left px-5 py-3 text-[0.65rem] text-af-dim uppercase tracking-widest font-semibold">Name</th>
                <th className="text-left px-5 py-3 text-[0.65rem] text-af-dim uppercase tracking-widest font-semibold hidden sm:table-cell">Email</th>
                <th className="text-left px-5 py-3 text-[0.65rem] text-af-dim uppercase tracking-widest font-semibold hidden md:table-cell">Group</th>
                <th className="text-left px-5 py-3 text-[0.65rem] text-af-dim uppercase tracking-widest font-semibold hidden lg:table-cell">Coach</th>
                <th className="px-5 py-3 w-16" />
              </tr>
            </thead>
            <tbody className="divide-y divide-af-border">
              {athletes.flatMap((a) => {
                const catStr = a.group?.ageCategory ?? a.ageCategory;
                const colorClass = catStr ? (categoryColor[catStr] ?? "") : "";
                return [
                  <tr key={a.id} className="hover:bg-af-elevated transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-7 h-7 rounded-lg bg-af-elevated border border-af-border flex items-center justify-center font-display font-bold text-xs text-af-muted shrink-0">
                          {(a.name ?? a.email).charAt(0).toUpperCase()}
                        </div>
                        <span className="text-sm font-medium text-af-text">{a.name ?? "—"}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-af-muted hidden sm:table-cell">{a.email}</td>
                    <td className="px-5 py-3.5 hidden md:table-cell">
                      {a.group ? (
                        <div className="flex items-center gap-2">
                          {catStr && (
                            <span className={`text-[0.55rem] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded border ${colorClass} shrink-0`}>
                              {catStr === "SENIOR" ? "SEN" : catStr}
                            </span>
                          )}
                          <span className="text-sm text-af-muted">{a.group.name}</span>
                        </div>
                      ) : (
                        <span className="text-sm text-af-dim">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-af-muted hidden lg:table-cell">{a.coachName ?? "—"}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => setEditTarget(a)} className="p-1.5 rounded-lg text-af-muted hover:text-af-text hover:bg-af-elevated transition-colors"><IconPencil size={13} /></button>
                        <button onClick={() => { setDeleteId(a.id); setDeleteError(null); }} className="p-1.5 rounded-lg text-af-muted hover:text-rose-400 hover:bg-rose-400/10 transition-colors"><IconTrash size={13} /></button>
                      </div>
                    </td>
                  </tr>,
                  deleteId === a.id ? (
                    <tr key={`del-${a.id}`} className="bg-rose-500/5">
                      <td colSpan={5} className="px-5 py-3">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="text-xs text-af-text">Delete <strong>{a.name}</strong>?</span>
                          {deleteError && <span className="text-xs text-rose-400">{deleteError}</span>}
                          <div className="flex gap-2 ml-auto">
                            <button onClick={() => setDeleteId(null)} className="px-3 py-1.5 rounded-lg border border-af-border text-xs text-af-muted hover:text-af-text transition-colors">Cancel</button>
                            <button onClick={() => deleteAthlete(a.id)} className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600 transition-colors">Delete</button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : null,
                ];
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && <AddAthleteModal onClose={() => { setModalOpen(false); load(); }} />}
      {editTarget && <EditAthleteModal athlete={editTarget} onClose={() => { setEditTarget(null); load(); }} />}
    </div>
  );
}
