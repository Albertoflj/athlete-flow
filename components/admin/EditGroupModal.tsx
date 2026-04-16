"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { IconX } from "@tabler/icons-react";

type Coach = { id: number; name: string | null; email: string };

interface Props {
  group: { id: number; name: string; ageCategory: string; sport: string; description: string | null; coach: { id: number; name: string | null; email: string } };
  onClose: () => void;
}

export default function EditGroupModal({ group, onClose }: Props) {
  const router = useRouter();
  const [name, setName]               = useState(group.name);
  const [sport, setSport]             = useState(group.sport);
  const [description, setDescription] = useState(group.description ?? "");
  const [coachId, setCoachId]         = useState(String(group.coach.id));
  const [coaches, setCoaches]         = useState<Coach[]>([]);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState<string | null>(null);

  const inputClass  = "w-full bg-af-base border border-af-border rounded-xl px-3 py-2.5 text-sm text-af-text placeholder-af-dim focus:outline-none focus:border-af-accent/50 transition-colors";
  const labelClass  = "text-xs text-af-dim uppercase tracking-widest font-semibold block mb-1.5";

  useEffect(() => {
    fetch("/api/admin/coaches").then((r) => r.json()).then((d) => setCoaches(d.coaches ?? []));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/groups/${group.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, sport, description, coachId: Number(coachId) }),
      });
      const d = await res.json();
      if (!res.ok) { setError(d.error ?? "Something went wrong"); return; }
      router.refresh();
      onClose();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md bg-af-surface border border-af-border rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-af-border">
          <h2 className="font-display font-bold text-lg tracking-tight text-af-text">Edit Group</h2>
          <button onClick={onClose} className="text-af-muted hover:text-af-text transition-colors"><IconX size={18} /></button>
        </div>
        <form onSubmit={submit} className="p-6 space-y-4">
          <div>
            <label className={labelClass}>Group Name</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Sport</label>
              <input value={sport} onChange={(e) => setSport(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Age Category</label>
              <input value={group.ageCategory} readOnly className={inputClass + " opacity-50 cursor-not-allowed"} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Coach</label>
            <select required value={coachId} onChange={(e) => setCoachId(e.target.value)} className={inputClass}>
              {coaches.map((c) => <option key={c.id} value={c.id}>{c.name ?? c.email}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass}>Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className={inputClass + " resize-none"} />
          </div>
          {error && <p className="text-xs text-rose-400">{error}</p>}
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-af-border text-sm text-af-muted hover:text-af-text transition-colors">Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 rounded-xl bg-af-accent text-af-base text-sm font-bold font-display hover:bg-af-accent/90 transition-colors disabled:opacity-50">
              {loading ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
