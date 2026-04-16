"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { IconX } from "@tabler/icons-react";

type Coach = { id: number; name: string | null; email: string };

interface Props { onClose: () => void; }

export default function AddGroupModal({ onClose }: Props) {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", ageCategory: "", sport: "Football", coachId: "", description: "" });
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetch("/api/admin/coaches").then((r) => r.json()).then((d) => setCoaches(d.coaches ?? []));
  }, []);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, coachId: Number(form.coachId) }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Something went wrong"); return; }
      setSuccess(true);
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  const done = () => { router.refresh(); onClose(); };

  const inputClass = "w-full bg-af-base border border-af-border rounded-xl px-3 py-2.5 text-sm text-af-text placeholder-af-dim focus:outline-none focus:border-af-accent/50 transition-colors";
  const selectClass = "w-full bg-af-base border border-af-border rounded-xl px-3 py-2.5 text-sm text-af-text focus:outline-none focus:border-af-accent/50 transition-colors";
  const labelClass = "text-xs text-af-dim uppercase tracking-widest font-semibold block mb-1.5";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md bg-af-surface border border-af-border rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-af-border">
          <h2 className="font-display font-bold text-lg tracking-tight text-af-text">Add Group</h2>
          <button onClick={onClose} className="text-af-muted hover:text-af-text transition-colors">
            <IconX size={18} />
          </button>
        </div>

        {success ? (
          <div className="p-6 space-y-4">
            <p className="text-sm text-af-text">
              Group <span className="font-semibold">{form.name}</span> created successfully.
            </p>
            <button onClick={done}
              className="w-full py-2.5 rounded-xl bg-af-accent text-af-base text-sm font-bold font-display hover:bg-af-accent/90 transition-colors">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="p-6 space-y-4">
            <div>
              <label className={labelClass}>Group Name</label>
              <input required value={form.name} onChange={set("name")} className={inputClass} placeholder="U17 Team A" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Age Category</label>
                <select required value={form.ageCategory} onChange={set("ageCategory")} className={selectClass}>
                  <option value="">— Select —</option>
                  <option value="U15">U15</option>
                  <option value="U17">U17</option>
                  <option value="U19">U19</option>
                  <option value="SENIOR">Senior</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Sport</label>
                <input value={form.sport} onChange={set("sport")} className={inputClass} placeholder="Football" />
              </div>
            </div>

            <div>
              <label className={labelClass}>Assign Coach</label>
              <select required value={form.coachId} onChange={set("coachId")} className={selectClass}>
                <option value="">— Select a coach —</option>
                {coaches.map((c) => (
                  <option key={c.id} value={c.id}>{c.name ?? c.email}</option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Description (optional)</label>
              <textarea
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                rows={2}
                className={inputClass + " resize-none"}
                placeholder="Optional notes about this group"
              />
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <div className="flex gap-3 pt-1">
              <button type="button" onClick={onClose}
                className="flex-1 py-2.5 rounded-xl border border-af-border text-sm text-af-muted hover:text-af-text hover:border-af-border-strong transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={loading}
                className="flex-1 py-2.5 rounded-xl bg-af-accent text-af-base text-sm font-bold font-display hover:bg-af-accent/90 transition-colors disabled:opacity-50">
                {loading ? "Creating…" : "Create Group"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
