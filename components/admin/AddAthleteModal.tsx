"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { IconX, IconEye, IconEyeOff, IconCopy, IconCheck, IconRefresh } from "@tabler/icons-react";

function generatePassword() {
  const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$";
  return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

type Coach = { id: number; name: string | null; email: string; groupCount: number };
type Group = { id: number; name: string; ageCategory: string };

interface Props { onClose: () => void; }

export default function AddAthleteModal({ onClose }: Props) {
  const router = useRouter();
  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", password: generatePassword(),
    coachId: "", groupId: "", ageCategory: "",
  });
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/admin/coaches").then((r) => r.json()).then((d) => setCoaches(d.coaches ?? []));
  }, []);

  useEffect(() => {
    if (!form.coachId) { setGroups([]); setForm((f) => ({ ...f, groupId: "" })); return; }
    fetch("/api/admin/groups").then((r) => r.json()).then((d) => {
      const all: any[] = d.groups ?? [];
      setGroups(all.filter((g) => g.coach.id === Number(form.coachId)));
    });
  }, [form.coachId]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const copyPassword = () => {
    navigator.clipboard.writeText(form.password);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/athletes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          coachId: form.coachId ? Number(form.coachId) : null,
          groupId: form.groupId ? Number(form.groupId) : null,
          ageCategory: form.ageCategory || null,
        }),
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

  const selectClass = "w-full bg-af-base border border-af-border rounded-xl px-3 py-2.5 text-sm text-af-text focus:outline-none focus:border-af-accent/50 transition-colors";
  const inputClass = "w-full bg-af-base border border-af-border rounded-xl px-3 py-2.5 text-sm text-af-text placeholder-af-dim focus:outline-none focus:border-af-accent/50 transition-colors";
  const labelClass = "text-xs text-af-dim uppercase tracking-widest font-semibold block mb-1.5";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md bg-af-surface border border-af-border rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-af-border sticky top-0 bg-af-surface z-10">
          <h2 className="font-display font-bold text-lg tracking-tight text-af-text">Add Athlete</h2>
          <button onClick={onClose} className="text-af-muted hover:text-af-text transition-colors">
            <IconX size={18} />
          </button>
        </div>

        {success ? (
          <div className="p-6 space-y-4">
            <p className="text-sm text-af-text">
              Account created for <span className="font-semibold">{form.firstName} {form.lastName}</span>.
            </p>
            <div className="bg-af-elevated border border-af-border rounded-xl p-4 space-y-2">
              <p className="text-xs text-af-dim uppercase tracking-widest font-semibold">Temporary Password</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-sm text-af-accent font-mono bg-af-base rounded-lg px-3 py-2 border border-af-border">
                  {form.password}
                </code>
                <button onClick={copyPassword}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-af-border text-xs text-af-muted hover:text-af-text hover:border-af-border-strong transition-colors">
                  {copied ? <IconCheck size={14} className="text-green-400" /> : <IconCopy size={14} />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <p className="text-[0.65rem] text-af-dim">Share with the athlete. They can change it after signing in.</p>
            </div>
            <button onClick={done}
              className="w-full py-2.5 rounded-xl bg-af-accent text-af-base text-sm font-bold font-display hover:bg-af-accent/90 transition-colors">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>First Name</label>
                <input required value={form.firstName} onChange={set("firstName")} className={inputClass} placeholder="Jane" />
              </div>
              <div>
                <label className={labelClass}>Last Name</label>
                <input required value={form.lastName} onChange={set("lastName")} className={inputClass} placeholder="Doe" />
              </div>
            </div>

            <div>
              <label className={labelClass}>Email</label>
              <input required type="email" value={form.email} onChange={set("email")} className={inputClass} placeholder="athlete@club.com" />
            </div>

            <div>
              <label className={labelClass}>Temporary Password</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    required value={form.password} onChange={set("password")}
                    type={showPw ? "text" : "password"}
                    className={inputClass + " pr-9 font-mono"}
                  />
                  <button type="button" onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-af-dim hover:text-af-muted">
                    {showPw ? <IconEyeOff size={15} /> : <IconEye size={15} />}
                  </button>
                </div>
                <button type="button" onClick={() => setForm((f) => ({ ...f, password: generatePassword() }))}
                  className="px-3 py-2.5 rounded-xl border border-af-border text-af-muted hover:text-af-text hover:border-af-border-strong transition-colors"
                  title="Generate new password">
                  <IconRefresh size={15} />
                </button>
              </div>
            </div>

            <div>
              <label className={labelClass}>Coach (optional)</label>
              <select value={form.coachId} onChange={set("coachId")} className={selectClass}>
                <option value="">— No coach —</option>
                {coaches.map((c) => (
                  <option key={c.id} value={c.id}>{c.name ?? c.email}</option>
                ))}
              </select>
            </div>

            {groups.length > 0 && (
              <div>
                <label className={labelClass}>Group (optional)</label>
                <select value={form.groupId} onChange={set("groupId")} className={selectClass}>
                  <option value="">— No group —</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>{g.name} ({g.ageCategory})</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className={labelClass}>Age Category (optional)</label>
              <select value={form.ageCategory} onChange={set("ageCategory")} className={selectClass}>
                <option value="">— Select —</option>
                <option value="U15">U15</option>
                <option value="U17">U17</option>
                <option value="U19">U19</option>
                <option value="SENIOR">Senior</option>
              </select>
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <div className="flex gap-3 pt-1">
              <button type="button" onClick={onClose}
                className="flex-1 py-2.5 rounded-xl border border-af-border text-sm text-af-muted hover:text-af-text hover:border-af-border-strong transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={loading}
                className="flex-1 py-2.5 rounded-xl bg-af-accent text-af-base text-sm font-bold font-display hover:bg-af-accent/90 transition-colors disabled:opacity-50">
                {loading ? "Creating…" : "Create Athlete"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
