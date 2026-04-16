"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth-client";
import { Spinner } from "@/components/ui/spinner";

const inputCls = "w-full bg-af-elevated border border-af-border rounded-xl px-3 py-2.5 text-sm text-af-text placeholder:text-af-dim focus:outline-none focus:border-af-accent/50 focus:ring-1 focus:ring-af-accent/20 transition-colors";
const labelCls = "block text-xs font-semibold text-af-dim uppercase tracking-widest mb-1.5";

export default function ProfileSetupPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const user = session?.user as any;

  const [dob, setDob]       = useState("");
  const [gender, setGender] = useState("");
  const [phone, setPhone]   = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState<string | null>(null);

  useEffect(() => {
    if (isPending) return;
    if (!user) { router.replace("/sign-in"); return; }
    // Already has profile — skip
    if (user.role === "ATHLETE" && user.dateOfBirth && user.gender) {
      router.replace("/dashboard");
    }
    // Non-athlete roles go straight to dashboard
    if (user.role !== "ATHLETE" && user.role !== "UNDETERMINED") {
      router.replace("/dashboard");
    }
  }, [user, isPending, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!dob || !gender) { setError("Date of birth and gender are required."); return; }
    setSaving(true);
    try {
      const res = await fetch("/api/profile-setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: user?.role === "UNDETERMINED" ? "ATHLETE" : undefined,
          phone: phone || null,
          dateOfBirth: dob,
          gender,
          height: height || null,
          weight: weight || null,
        }),
      });
      const d = await res.json();
      if (!res.ok) { setError(d.error ?? "Something went wrong"); return; }
      router.replace("/dashboard");
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  };

  if (isPending || !user) {
    return (
      <main className="flex items-center justify-center h-screen bg-af-base">
        <Spinner size="lg" className="text-af-border" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-af-base font-body flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <span className="font-display font-extrabold text-2xl tracking-tight text-af-text">
            athlete<span className="text-af-accent">flow</span>
          </span>
          <h1 className="font-display font-bold text-2xl tracking-tight text-af-text mt-4 leading-tight">
            Complete your profile
          </h1>
          <p className="text-sm text-af-dim mt-1">
            Welcome, {user.name ?? user.email}. Fill in a few details to get started.
          </p>
        </div>

        <div className="bg-af-surface border border-af-border rounded-2xl p-6">
          <form onSubmit={submit} className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Date of Birth <span className="text-rose-400">*</span></label>
                <input required type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Gender <span className="text-rose-400">*</span></label>
                <select required value={gender} onChange={(e) => setGender(e.target.value)} className={inputCls}>
                  <option value="">— select —</option>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>Phone <span className="text-af-dim font-normal">(optional)</span></label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} placeholder="+40 700 000 000" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Height (cm) <span className="text-af-dim font-normal">(optional)</span></label>
                <input type="number" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} className={inputCls} placeholder="e.g. 178" />
              </div>
              <div>
                <label className={labelCls}>Weight (kg) <span className="text-af-dim font-normal">(optional)</span></label>
                <input type="number" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} className={inputCls} placeholder="e.g. 72" />
              </div>
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl bg-af-accent text-af-base text-sm font-bold font-display hover:bg-af-accent/90 transition-colors disabled:opacity-50"
            >
              {saving ? "Saving…" : "Continue to dashboard →"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
