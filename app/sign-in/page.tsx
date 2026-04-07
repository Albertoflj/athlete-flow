"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn, useSession } from "@/lib/auth-client";
import { Spinner } from "@/components/ui/spinner";

export default function SignInPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isPending && session?.user) router.push("/dashboard");
  }, [session, isPending, router]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    const formData = new FormData(e.currentTarget);
    const res = await signIn.email({
      email: formData.get("email") as string,
      password: formData.get("password") as string,
    });
    setIsLoading(false);
    if (res.error) setError(res.error.message || "Something went wrong.");
    else router.push("/dashboard");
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
        {/* Grid overlay */}
        <div className="absolute inset-0 pointer-events-none opacity-[0.07]" aria-hidden>
          <svg width="100%" height="100%">
            <defs>
              <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
                <path d="M 48 0 L 0 0 0 48" fill="none" stroke="var(--color-af-accent)" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>
        </div>

        {/* Diagonal accent stripe */}
        <div className="absolute pointer-events-none w-[160%] h-px bg-linear-to-r from-transparent via-af-accent/25 to-transparent top-[38%] -left-[30%] -rotate-12" aria-hidden />
        <div className="absolute pointer-events-none w-[160%] h-px bg-linear-to-r from-transparent via-af-accent/10 to-transparent -left-[30%] -rotate-12" style={{ top: "calc(38% + 20px)" }} aria-hidden />

        {/* Monogram */}
        <div className="relative z-10 text-center select-none">
          <div
            className="font-display font-extrabold leading-[0.85] tracking-tight relative inline-block"
            style={{ fontSize: "clamp(7rem,14vw,14rem)", color: "transparent", WebkitTextStroke: "1.5px var(--color-af-border)" }}
          >
            AF
            <span className="absolute bottom-2 -right-1 w-[40%] h-0.5 bg-af-accent shadow-[0_0_12px_color-mix(in_srgb,var(--color-af-accent)_50%,transparent)]" />
          </div>
          <p className="font-display font-bold text-lg tracking-[0.35em] text-af-accent uppercase mt-6">
            Athlete Flow
          </p>
          <p className="font-body text-sm tracking-wide text-af-dim mt-1">
            Performance monitoring platform
          </p>
        </div>

        {/* Stats ticker */}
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
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 lg:p-12 bg-af-surface border-l border-af-border">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="lg:hidden mb-10 text-center">
            <span className="font-display font-extrabold text-2xl tracking-tight text-af-text">
              athlete<span className="text-af-accent">flow</span>
            </span>
          </div>

          <div className="mb-8">
            <h1 className="font-display font-bold text-3xl tracking-tight text-af-text leading-none">
              Welcome back
            </h1>
            <p className="text-sm text-af-muted mt-1.5">Sign in to your account to continue</p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              name="email" type="email" placeholder="Email address" required
              disabled={isLoading} autoComplete="email"
              className="w-full h-11 px-4 bg-af-base border border-af-border rounded-xl text-sm text-af-text placeholder:text-af-dim transition-colors focus:outline-none focus:border-af-accent focus:ring-1 focus:ring-af-accent/30 disabled:opacity-40"
            />
            <input
              name="password" type="password" placeholder="Password" required
              disabled={isLoading} autoComplete="current-password"
              className="w-full h-11 px-4 bg-af-base border border-af-border rounded-xl text-sm text-af-text placeholder:text-af-dim transition-colors focus:outline-none focus:border-af-accent focus:ring-1 focus:ring-af-accent/30 disabled:opacity-40"
            />
            <div className="pt-1">
              <button
                type="submit" disabled={isLoading}
                className="w-full h-11 rounded-xl bg-af-accent text-af-base font-display font-bold tracking-widest uppercase text-sm transition-all hover:brightness-110 hover:shadow-[0_0_20px_color-mix(in_srgb,var(--color-af-accent)_30%,transparent)] disabled:opacity-40 disabled:shadow-none cursor-pointer"
              >
                {isLoading ? <Spinner size="sm" /> : "Sign In"}
              </button>
            </div>
          </form>

          <p className="mt-6 text-center text-sm text-af-dim">
            Don&apos;t have an account?{" "}
            <Link href="/sign-up" className="text-af-accent font-medium hover:opacity-80 transition-opacity">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
