"use client";

import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import { IconPlus, IconUsers, IconPencil, IconTrash } from "@tabler/icons-react";
import AddGroupModal from "./AddGroupModal";
import EditGroupModal from "./EditGroupModal";

type Group = {
  id: number;
  name: string;
  ageCategory: string;
  sport: string;
  description: string | null;
  athleteCount: number;
  coach: { id: number; name: string | null; email: string };
};

const categoryMeta: Record<string, { text: string; bg: string; border: string; bar: string }> = {
  U13:    { text: "text-violet-400",  bg: "bg-violet-400/10",  border: "border-violet-400/20",  bar: "from-violet-400/60"  },
  U15:    { text: "text-sky-400",     bg: "bg-sky-400/10",     border: "border-sky-400/20",     bar: "from-sky-400/60"     },
  U17:    { text: "text-emerald-400", bg: "bg-emerald-400/10", border: "border-emerald-400/20", bar: "from-emerald-400/60" },
  U19:    { text: "text-amber-400",   bg: "bg-amber-400/10",   border: "border-amber-400/20",   bar: "from-amber-400/60"   },
  SENIOR: { text: "text-rose-400",    bg: "bg-rose-400/10",    border: "border-rose-400/20",    bar: "from-rose-400/60"    },
};

export default function AdminGroupsView() {
  const [groups, setGroups]         = useState<Group[]>([]);
  const [loading, setLoading]       = useState(true);
  const [modalOpen, setModalOpen]   = useState(false);
  const [editTarget, setEditTarget] = useState<Group | null>(null);
  const [deleteId, setDeleteId]     = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    fetch("/api/admin/groups")
      .then((r) => r.json())
      .then((d) => setGroups(d.groups ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const deleteGroup = async (id: number) => {
    setDeleteError(null);
    const res = await fetch(`/api/admin/groups/${id}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) { setDeleteError(d.error ?? "Delete failed"); return; }
    setDeleteId(null);
    load();
  };

  return (
    <div className="max-w-screen-2xl mx-auto px-6 lg:px-10 py-8">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-3xl tracking-tight text-af-text leading-none">Groups</h1>
          <p className="text-sm text-af-dim mt-1">{groups.length} total</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-af-accent text-af-base text-sm font-bold font-display rounded-xl hover:bg-af-accent/90 transition-colors whitespace-nowrap"
        >
          <IconPlus size={15} />
          Add Group
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" className="text-af-border" /></div>
      ) : groups.length === 0 ? (
        <p className="text-af-dim text-sm">No groups yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {groups.map((g) => {
            const meta = categoryMeta[g.ageCategory];
            return (
              <div key={g.id} className="relative overflow-hidden bg-af-surface border border-af-border rounded-2xl p-5 flex flex-col">
                {meta && (
                  <div className={`absolute top-0 left-0 right-0 h-0.5 bg-linear-to-r ${meta.bar} to-transparent`} />
                )}
                <div className="flex items-start justify-between mb-3">
                  {meta ? (
                    <span className={`font-display font-bold text-[0.65rem] tracking-widest uppercase px-2 py-0.5 rounded-md border ${meta.text} ${meta.bg} ${meta.border}`}>
                      {g.ageCategory === "SENIOR" ? "Senior" : g.ageCategory}
                    </span>
                  ) : (
                    <span className="text-xs text-af-dim px-2 py-0.5 border border-af-border rounded-md">{g.ageCategory}</span>
                  )}
                  <span className="text-[0.7rem] text-af-dim">{g.sport}</span>
                </div>
                <h3 className="font-display font-bold text-lg tracking-tight text-af-text mb-1">{g.name}</h3>
                {g.description && <p className="text-xs text-af-dim mb-3 line-clamp-2">{g.description}</p>}
                <div className="mt-auto pt-3 border-t border-af-border space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-af-dim text-xs">
                      <IconUsers size={11} />
                      <span>{g.athleteCount} athletes</span>
                    </div>
                    <span className="text-xs text-af-dim truncate max-w-25">{g.coach.name ?? g.coach.email}</span>
                  </div>
                  <div className="flex gap-1.5">
                    <button onClick={() => setEditTarget(g)} className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg border border-af-border text-xs text-af-muted hover:text-af-text hover:border-af-border-strong transition-colors">
                      <IconPencil size={12} /> Edit
                    </button>
                    <button onClick={() => { setDeleteId(g.id); setDeleteError(null); }} className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg border border-transparent text-xs text-af-muted hover:text-rose-400 hover:bg-rose-400/10 hover:border-rose-400/20 transition-colors">
                      <IconTrash size={12} /> Delete
                    </button>
                  </div>
                  {deleteId === g.id && (
                    <div className="bg-rose-500/5 border border-rose-500/20 rounded-lg px-3 py-2 space-y-2">
                      <p className="text-xs text-af-text">Delete <strong>{g.name}</strong>?</p>
                      {deleteError && <p className="text-xs text-rose-400">{deleteError}</p>}
                      <div className="flex gap-2">
                        <button onClick={() => setDeleteId(null)} className="flex-1 py-1 rounded-lg border border-af-border text-xs text-af-muted hover:text-af-text transition-colors">Cancel</button>
                        <button onClick={() => deleteGroup(g.id)} className="flex-1 py-1 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600 transition-colors">Delete</button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && <AddGroupModal onClose={() => { setModalOpen(false); load(); }} />}
      {editTarget && <EditGroupModal group={editTarget} onClose={() => { setEditTarget(null); load(); }} />}
    </div>
  );
}
