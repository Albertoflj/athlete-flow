"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { IconX } from "@tabler/icons-react";

type Coach = { id: number; name: string | null; email: string };
type Group = { id: number; name: string; ageCategory: string; coach: { id: number } };

interface Props {
  athlete: {
    id: number;
    name: string | null;
    email: string;
    coachName: string | null;
    group: { id: number; name: string; ageCategory: string } | null;
    ageCategory: string | null;
  };
  onClose: () => void;
}

export default function EditAthleteModal({ athlete, onClose }: Props) {
  const router = useRouter();
  const [firstName, setFirstName] = useState(athlete.name?.split(" ")[0] ?? "");
  const [lastName, setLastName]   = useState(athlete.name?.split(" ").slice(1).join(" ") ?? "");
  const [coachId, setCoachId]     = useState("");
  const [groupId, setGroupId]     = useState(athlete.group?.id ? String(athlete.group.id) : "");
  const [ageCategory, setAgeCategory] = useState(athlete.ageCategory ?? "");
  const [coaches, setCoaches]     = useState<Coach[]>([]);
  const [groups, setGroups]       = useState<Group[]>([]);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState<string | null>(null);

  const inputClass = "w-full bg-af-base border border-af-border rounded-xl px-3 py-2.5 text-sm text-af-text placeholder-af-dim focus:outline-none focus:border-af-accent/50 transition-colors";
  const selectClass = inputClass;
  const labelClass  = "text-xs text-af-dim uppercase tracking-widest font-semibold block mb-1.5";

  useEffect(() => {
    fetch("/api/admin/coaches").then((r) => r.json()).then((d) => {
      const list: any[] = d.coaches ?? [];
      setCoaches(list);
      // Find current coach by name
      const current = list.find((c) => c.name === athlete.coachName);
      if (current) setCoachId(String(current.id));
    });
  }, [athlete.coachName]);

  useEffect(() => {
    if (!coachId) { setGroups([]); setGroupId(""); return; }
    fetch("/api/admin/groups").then((r) => r.json()).then((d) => {
      const all: any[] = d.groups ?? [];
      setGroups(all.filter((g) => g.coach.id === Number(coachId)));
    });
  }, [coachId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/athletes/${athlete.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName, lastName,
          coachId: coachId ? Number(coachId) : null,
          groupId: groupId ? Number(groupId) : null,
          ageCategory: ageCategory || null,
        }),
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
      <div className="w-full max-w-md bg-af-surface border border-af-border rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-af-border sticky top-0 bg-af-surface z-10">
          <h2 className="font-display font-bold text-lg tracking-tight text-af-text">Edit Athlete</h2>
          <button onClick={onClose} className="text-af-muted hover:text-af-text transition-colors"><IconX size={18} /></button>
        </div>
        <form onSubmit={submit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>First Name</label>
              <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Last Name</label>
              <input required value={lastName} onChange={(e) => setLastName(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Coach</label>
            <select value={coachId} onChange={(e) => setCoachId(e.target.value)} className={selectClass}>
              <option value="">— No coach —</option>
              {coaches.map((c) => <option key={c.id} value={c.id}>{c.name ?? c.email}</option>)}
            </select>
          </div>
          {groups.length > 0 && (
            <div>
              <label className={labelClass}>Group</label>
              <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className={selectClass}>
                <option value="">— No group —</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.ageCategory})</option>)}
              </select>
            </div>
          )}
          <div>
            <label className={labelClass}>Age Category</label>
            <select value={ageCategory} onChange={(e) => setAgeCategory(e.target.value)} className={selectClass}>
              <option value="">— Select —</option>
              <option value="U15">U15</option>
              <option value="U17">U17</option>
              <option value="U19">U19</option>
              <option value="SENIOR">Senior</option>
            </select>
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
