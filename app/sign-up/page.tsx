"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signUp, useSession } from "@/lib/auth-client";
import { Spinner } from "@/components/ui/spinner";

type Role = "ATHLETE" | "COACH";
type Gender = "MALE" | "FEMALE";

const inputCls = "w-full h-11 px-4 bg-af-base border border-af-border rounded-xl text-sm text-af-text placeholder:text-af-dim transition-colors focus:outline-none focus:border-af-accent focus:ring-1 focus:ring-af-accent/30 disabled:opacity-40";

function ToggleBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`py-3 rounded-xl border text-sm font-medium transition-all cursor-pointer ${
        active
          ? "border-af-accent bg-af-accent/10 text-af-accent"
          : "border-af-border bg-af-base text-af-muted hover:border-af-border-strong hover:text-af-text"
      }`}
    >
      {children}
    </button>
  );
}

export default function SignUpPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [role, setRole] = useState<Role | null>(null);
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [gender, setGender] = useState<Gender | "">("");
  const [consentGiven, setConsentGiven] = useState(false);

  useEffect(() => {
    if (!isPending && session?.user) router.push("/dashboard");
  }, [session, isPending, router]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!role) return;
    if (!consentGiven) return;
    setError(null);
    setIsLoading(true);

    const formData = new FormData(e.currentTarget);
    const firstName = formData.get("firstName") as string;
    const lastName = formData.get("lastName") as string;

    const res = await signUp.email({
      firstName, lastName,
      name: `${firstName} ${lastName}`,
      email: formData.get("email") as string,
      password: formData.get("password") as string,
    });

    if (res.error) { setIsLoading(false); setError(res.error.message || "Something went wrong."); return; }

    const setupRes = await fetch("/api/profile-setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role,
        dateOfBirth: dateOfBirth || undefined,
        gender: gender || undefined,
        height: role === "ATHLETE" && height ? parseFloat(height) : undefined,
        weight: role === "ATHLETE" && weight ? parseFloat(weight) : undefined,
      }),
    });

    setIsLoading(false);
    if (!setupRes.ok) { const d = await setupRes.json(); setError(d.error || "Failed to set up profile."); return; }
    router.push("/dashboard");
  }

  if (isPending) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-af-base">
        <Spinner size="lg" className="text-af-accent" />
      </main>
    );
  }

  if (session?.user) return null;

  return (
    <main className="min-h-screen flex font-body bg-af-base">

      {/* ── Left brand panel ── */}
      <div className="hidden lg:flex lg:w-1/2 relative flex-col items-center justify-center p-12 overflow-hidden bg-af-base">
        <div className="absolute inset-0 pointer-events-none opacity-[0.07]" aria-hidden>
          <svg width="100%" height="100%">
            <defs>
              <pattern id="grid-su" width="48" height="48" patternUnits="userSpaceOnUse">
                <path d="M 48 0 L 0 0 0 48" fill="none" stroke="var(--color-af-accent)" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid-su)" />
          </svg>
        </div>
        <div className="absolute pointer-events-none w-[160%] h-px bg-linear-to-r from-transparent via-af-accent/25 to-transparent top-[38%] -left-[30%] -rotate-12" aria-hidden />
        <div className="absolute pointer-events-none w-[160%] h-px bg-linear-to-r from-transparent via-af-accent/10 to-transparent -left-[30%] -rotate-12" style={{ top: "calc(38% + 20px)" }} aria-hidden />

        <div className="relative z-10 text-center select-none">
          <div
            className="font-display font-extrabold leading-[0.85] tracking-tight relative inline-block"
            style={{ fontSize: "clamp(7rem,14vw,14rem)", color: "transparent", WebkitTextStroke: "1.5px var(--color-af-border)" }}
          >
            AF
            <span className="absolute bottom-2 -right-1 w-[40%] h-0.5 bg-af-accent shadow-[0_0_12px_color-mix(in_srgb,var(--color-af-accent)_50%,transparent)]" />
          </div>
          <p className="font-display font-bold text-lg tracking-[0.35em] text-af-accent uppercase mt-6">Athlete Flow</p>
          <p className="font-body text-sm tracking-wide text-af-dim mt-1">Performance monitoring platform</p>
        </div>

        <div className="absolute bottom-10 left-12 right-12 flex gap-8 pt-6 border-t border-af-border">
          {[{ label: "Athletes", value: "22+" }, { label: "Metrics", value: "Live" }, { label: "Groups", value: "4" }].map(({ label, value }) => (
            <div key={label}>
              <div className="font-display font-bold text-2xl tracking-tight text-af-text leading-none">{value}</div>
              <div className="text-[0.65rem] text-af-dim uppercase tracking-widest mt-1">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Right form panel ── */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 lg:p-12 bg-af-surface border-l border-af-border overflow-y-auto">
        <div className="w-full max-w-sm py-8">
          <div className="lg:hidden mb-10 text-center">
            <span className="font-display font-extrabold text-2xl tracking-tight text-af-text">
              athlete<span className="text-af-accent">flow</span>
            </span>
          </div>

          <div className="mb-7">
            <h1 className="font-display font-bold text-3xl tracking-tight text-af-text leading-none">Create account</h1>
            <p className="text-sm text-af-muted mt-1.5">Join Athlete Flow today</p>
          </div>

          {/* Role selector */}
          <div className="mb-5">
            <p className="text-[0.65rem] text-af-dim uppercase tracking-widest mb-2.5">I am a</p>
            <div className="grid grid-cols-2 gap-2">
              <ToggleBtn active={role === "ATHLETE"} onClick={() => setRole("ATHLETE")}>Athlete</ToggleBtn>
              <ToggleBtn active={role === "COACH"}   onClick={() => setRole("COACH")}>Coach</ToggleBtn>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <input name="firstName" placeholder="First name" required disabled={isLoading} autoComplete="given-name" className={inputCls} />
              <input name="lastName"  placeholder="Last name"  required disabled={isLoading} autoComplete="family-name" className={inputCls} />
            </div>
            <input name="email"    type="email"    placeholder="Email address"           required disabled={isLoading} autoComplete="email"        className={inputCls} />
            <input name="password" type="password" placeholder="Password (min. 8 chars)" required minLength={8} disabled={isLoading} autoComplete="new-password" className={inputCls} />

            {role === "ATHLETE" && (
              <div className="pt-2 space-y-3">
                <p className="text-[0.65rem] text-af-dim uppercase tracking-widest">About you — optional</p>
                <input
                  type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)}
                  disabled={isLoading} autoComplete="bday"
                  className={`${inputCls} scheme-dark`}
                />
                <div className="grid grid-cols-2 gap-3">
                  <input type="number" placeholder="Height (cm)" value={height} onChange={(e) => setHeight(e.target.value)} min={100} max={250} step={0.1} disabled={isLoading} className={inputCls} />
                  <input type="number" placeholder="Weight (kg)" value={weight} onChange={(e) => setWeight(e.target.value)} min={30}  max={300} step={0.1} disabled={isLoading} className={inputCls} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <ToggleBtn active={gender === "MALE"}   onClick={() => setGender(gender === "MALE"   ? "" : "MALE")}>Male</ToggleBtn>
                  <ToggleBtn active={gender === "FEMALE"} onClick={() => setGender(gender === "FEMALE" ? "" : "FEMALE")}>Female</ToggleBtn>
                </div>
              </div>
            )}

            {/* GDPR consent ── obligatoriu pentru continuare */}
            <div className="pt-3">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                  disabled={isLoading}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border border-af-border bg-af-base accent-af-accent cursor-pointer focus:outline-none focus:ring-1 focus:ring-af-accent/30"
                />
                <span className="text-[0.7rem] leading-snug text-af-muted">
                  Sunt de acord cu prelucrarea datelor mele biometrice (frecvență cardiacă,
                  temperatură corporală, mișcare) în scopul monitorizării antrenamentelor sportive,
                  conform Regulamentului General privind Protecția Datelor (GDPR). Pot solicita
                  oricând ștergerea integrală a datelor din pagina de setări.
                </span>
              </label>
            </div>

            <div className="pt-1">
              <button
                type="submit" disabled={isLoading || !role || !consentGiven}
                className="w-full h-11 rounded-xl bg-af-accent text-af-base font-display font-bold tracking-widest uppercase text-sm transition-all hover:brightness-110 hover:shadow-[0_0_20px_color-mix(in_srgb,var(--color-af-accent)_30%,transparent)] disabled:opacity-40 disabled:shadow-none cursor-pointer"
              >
                {isLoading ? <Spinner size="sm" /> : "Create Account"}
              </button>
            </div>
          </form>

          <p className="mt-6 text-center text-sm text-af-dim">
            Already have an account?{" "}
            <Link href="/sign-in" className="text-af-accent font-medium hover:opacity-80 transition-opacity">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
