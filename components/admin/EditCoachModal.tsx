"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconX } from "@tabler/icons-react";

interface Props {
  coach: { id: number; name: string | null; email: string };
  onClose: () => void;
}

export default function EditCoachModal({ coach, onClose }: Props) {
  const router = useRouter();
  const [firstName, setFirstName] = useState(coach.name?.split(" ")[0] ?? "");
  const [lastName, setLastName]   = useState(coach.name?.split(" ").slice(1).join(" ") ?? "");
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState<string | null>(null);

  const inputClass = "w-full bg-af-base border border-af-border rounded-xl px-3 py-2.5 text-sm text-af-text placeholder-af-dim focus:outline-none focus:border-af-accent/50 transition-colors";
  const labelClass = "text-xs text-af-dim uppercase tracking-widest font-semibold block mb-1.5";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/coaches/${coach.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName, lastName }),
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
          <h2 className="font-display font-bold text-lg tracking-tight text-af-text">Edit Coach</h2>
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
            <label className={labelClass}>Email</label>
            <input value={coach.email} readOnly className={inputClass + " opacity-50 cursor-not-allowed"} />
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
