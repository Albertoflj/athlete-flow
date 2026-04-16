"use client";

import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import { IconPlus, IconUsers, IconLayoutGrid, IconPencil, IconTrash } from "@tabler/icons-react";
import AddCoachModal from "./AddCoachModal";
import EditCoachModal from "./EditCoachModal";

type Coach = {
  id: number;
  name: string | null;
  email: string;
  createdAt: string;
  athleteCount: number;
  groupCount: number;
};

function timeAgo(dateStr: string) {
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86_400_000);
  if (days === 0) return "today";
  if (days < 30) return `${days}d ago`;
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(dateStr));
}

export default function AdminCoachesView() {
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Coach | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    fetch("/api/admin/coaches")
      .then((r) => r.json())
      .then((d) => setCoaches(d.coaches ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const deleteCoach = async (id: number) => {
    setDeleteError(null);
    const res = await fetch(`/api/admin/coaches/${id}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) { setDeleteError(d.error ?? "Delete failed"); return; }
    setDeleteId(null);
    load();
  };

  return (
    <div className="max-w-screen-2xl mx-auto px-6 lg:px-10 py-8">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-3xl tracking-tight text-af-text leading-none">Coaches</h1>
          <p className="text-sm text-af-dim mt-1">{coaches.length} total</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-af-accent text-af-base text-sm font-bold font-display rounded-xl hover:bg-af-accent/90 transition-colors whitespace-nowrap"
        >
          <IconPlus size={15} />
          Add Coach
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" className="text-af-border" /></div>
      ) : coaches.length === 0 ? (
        <p className="text-af-dim text-sm">No coaches yet.</p>
      ) : (
        <div className="bg-af-surface border border-af-border rounded-2xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-af-border">
                <th className="text-left px-5 py-3 text-[0.65rem] text-af-dim uppercase tracking-widest font-semibold">Name</th>
                <th className="text-left px-5 py-3 text-[0.65rem] text-af-dim uppercase tracking-widest font-semibold hidden sm:table-cell">Email</th>
                <th className="text-right px-5 py-3 text-[0.65rem] text-af-dim uppercase tracking-widest font-semibold">Athletes</th>
                <th className="text-right px-5 py-3 text-[0.65rem] text-af-dim uppercase tracking-widest font-semibold hidden md:table-cell">Groups</th>
                <th className="text-right px-5 py-3 text-[0.65rem] text-af-dim uppercase tracking-widest font-semibold hidden lg:table-cell">Joined</th>
                <th className="px-5 py-3 w-16" />
              </tr>
            </thead>
            <tbody className="divide-y divide-af-border">
              {coaches.flatMap((c) => [
                <tr key={c.id} className="hover:bg-af-elevated transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-lg bg-af-accent/10 border border-af-accent/20 flex items-center justify-center font-display font-bold text-xs text-af-accent shrink-0">
                        {(c.name ?? c.email).charAt(0).toUpperCase()}
                      </div>
                      <span className="text-sm font-medium text-af-text">{c.name ?? "—"}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-sm text-af-muted hidden sm:table-cell">{c.email}</td>
                  <td className="px-5 py-3.5 text-right">
                    <span className="flex items-center justify-end gap-1.5 text-sm text-af-muted">
                      <IconUsers size={12} /> {c.athleteCount}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right hidden md:table-cell">
                    <span className="flex items-center justify-end gap-1.5 text-sm text-af-muted">
                      <IconLayoutGrid size={12} /> {c.groupCount}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right text-sm text-af-dim hidden lg:table-cell">{timeAgo(c.createdAt)}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => setEditTarget(c)} className="p-1.5 rounded-lg text-af-muted hover:text-af-text hover:bg-af-elevated transition-colors"><IconPencil size={13} /></button>
                      <button onClick={() => { setDeleteId(c.id); setDeleteError(null); }} className="p-1.5 rounded-lg text-af-muted hover:text-rose-400 hover:bg-rose-400/10 transition-colors"><IconTrash size={13} /></button>
                    </div>
                  </td>
                </tr>,
                deleteId === c.id ? (
                  <tr key={`del-${c.id}`} className="bg-rose-500/5">
                    <td colSpan={6} className="px-5 py-3">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-xs text-af-text">Delete <strong>{c.name}</strong>?</span>
                        {deleteError && <span className="text-xs text-rose-400">{deleteError}</span>}
                        <div className="flex gap-2 ml-auto">
                          <button onClick={() => setDeleteId(null)} className="px-3 py-1.5 rounded-lg border border-af-border text-xs text-af-muted hover:text-af-text transition-colors">Cancel</button>
                          <button onClick={() => deleteCoach(c.id)} className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600 transition-colors">Delete</button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : null,
              ])}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && <AddCoachModal onClose={() => { setModalOpen(false); load(); }} />}
      {editTarget && <EditCoachModal coach={editTarget} onClose={() => { setEditTarget(null); load(); }} />}
    </div>
  );
}
