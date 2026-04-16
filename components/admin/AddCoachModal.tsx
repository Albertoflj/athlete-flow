"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconX, IconEye, IconEyeOff, IconCopy, IconCheck, IconRefresh } from "@tabler/icons-react";

function generatePassword() {
  const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$";
  return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

interface Props { onClose: () => void; }

export default function AddCoachModal({ onClose }: Props) {
  const router = useRouter();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", password: generatePassword() });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [copied, setCopied] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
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
      const res = await fetch("/api/admin/coaches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md bg-af-surface border border-af-border rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-af-border">
          <h2 className="font-display font-bold text-lg tracking-tight text-af-text">Add Coach</h2>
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
                <button
                  onClick={copyPassword}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-af-border text-xs text-af-muted hover:text-af-text hover:border-af-border-strong transition-colors"
                >
                  {copied ? <IconCheck size={14} className="text-green-400" /> : <IconCopy size={14} />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <p className="text-[0.65rem] text-af-dim">Share this with the coach. They can change it after signing in.</p>
            </div>
            <button
              onClick={done}
              className="w-full py-2.5 rounded-xl bg-af-accent text-af-base text-sm font-bold font-display hover:bg-af-accent/90 transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-af-dim uppercase tracking-widest font-semibold block mb-1.5">First Name</label>
                <input
                  required value={form.firstName} onChange={set("firstName")}
                  className="w-full bg-af-base border border-af-border rounded-xl px-3 py-2.5 text-sm text-af-text placeholder-af-dim focus:outline-none focus:border-af-accent/50 transition-colors"
                  placeholder="John"
                />
              </div>
              <div>
                <label className="text-xs text-af-dim uppercase tracking-widest font-semibold block mb-1.5">Last Name</label>
                <input
                  required value={form.lastName} onChange={set("lastName")}
                  className="w-full bg-af-base border border-af-border rounded-xl px-3 py-2.5 text-sm text-af-text placeholder-af-dim focus:outline-none focus:border-af-accent/50 transition-colors"
                  placeholder="Smith"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-af-dim uppercase tracking-widest font-semibold block mb-1.5">Email</label>
              <input
                required type="email" value={form.email} onChange={set("email")}
                className="w-full bg-af-base border border-af-border rounded-xl px-3 py-2.5 text-sm text-af-text placeholder-af-dim focus:outline-none focus:border-af-accent/50 transition-colors"
                placeholder="coach@club.com"
              />
            </div>

            <div>
              <label className="text-xs text-af-dim uppercase tracking-widest font-semibold block mb-1.5">Temporary Password</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    required value={form.password} onChange={set("password")}
                    type={showPw ? "text" : "password"}
                    className="w-full bg-af-base border border-af-border rounded-xl px-3 py-2.5 pr-9 text-sm text-af-text placeholder-af-dim focus:outline-none focus:border-af-accent/50 transition-colors font-mono"
                  />
                  <button type="button" onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-af-dim hover:text-af-muted">
                    {showPw ? <IconEyeOff size={15} /> : <IconEye size={15} />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, password: generatePassword() }))}
                  className="px-3 py-2.5 rounded-xl border border-af-border text-af-muted hover:text-af-text hover:border-af-border-strong transition-colors"
                  title="Generate new password"
                >
                  <IconRefresh size={15} />
                </button>
              </div>
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <div className="flex gap-3 pt-1">
              <button type="button" onClick={onClose}
                className="flex-1 py-2.5 rounded-xl border border-af-border text-sm text-af-muted hover:text-af-text hover:border-af-border-strong transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={loading}
                className="flex-1 py-2.5 rounded-xl bg-af-accent text-af-base text-sm font-bold font-display hover:bg-af-accent/90 transition-colors disabled:opacity-50">
                {loading ? "Creating…" : "Create Coach"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
