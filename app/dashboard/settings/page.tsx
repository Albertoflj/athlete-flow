"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { Spinner } from "@/components/ui/spinner";
import { useSession, signOut } from "@/lib/auth-client";
import { IconShieldLock, IconTrash, IconAlertTriangle } from "@tabler/icons-react";

// Pagină settings minimală — momentan doar secțiunea GDPR pentru atleți.
// Coach/Admin nu văd nimic util aici (vor fi redirecționați la dashboard).

export default function SettingsPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const role = session?.user ? (session.user as { role?: string }).role : undefined;

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      router.replace("/sign-in");
      return;
    }
    if (role !== "ATHLETE") {
      router.replace("/dashboard");
    }
  }, [session, isPending, role, router]);

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/athlete/me", { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error ?? "Ștergerea contului a eșuat. Încearcă din nou.");
        setDeleting(false);
        return;
      }
      // Best-effort: încercăm signOut (sesiunea e oricum invalidă în DB)
      try { await signOut(); } catch { /* ignore */ }
      router.replace("/sign-in");
    } catch (e) {
      console.error(e);
      setError("Eroare de rețea. Încearcă din nou.");
      setDeleting(false);
    }
  }

  if (isPending || !session?.user || role !== "ATHLETE") {
    return (
      <main className="min-h-screen flex items-center justify-center bg-af-base">
        <Spinner size="lg" className="text-af-accent" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-af-base font-body text-af-text">
      <DashboardHeader />

      <div className="max-w-screen-md mx-auto px-6 lg:px-10 py-8 space-y-8">
        <div>
          <h1 className="font-display font-bold text-4xl tracking-tight leading-none text-af-text">
            Settings
          </h1>
          <p className="text-af-muted text-sm mt-2">
            Manage your account preferences.
          </p>
        </div>

        {/* ── GDPR section ── */}
        <section className="bg-af-surface border border-af-border rounded-2xl p-6">
          <h2 className="flex items-center gap-2 text-xs font-semibold text-af-dim uppercase tracking-widest mb-4">
            <IconShieldLock size={13} />
            Personal data (GDPR)
          </h2>

          <p className="text-sm text-af-muted leading-relaxed mb-5">
            Under the General Data Protection Regulation, you have the right to
            request the complete deletion of your account and all associated
            biometric data (heart rate, body temperature, motion, anthropometric
            measurements, conditions and nutrition recommendations). This action
            is <strong>irreversible</strong>.
          </p>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest bg-rose-500/10 text-rose-400 border border-rose-500/30 px-5 py-2.5 rounded-xl hover:bg-rose-500/20 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <IconTrash size={14} />
            Delete account and data
          </button>

          {error && (
            <p className="mt-3 text-sm text-rose-400">{error}</p>
          )}
        </section>
      </div>

      {/* ── Modal de confirmare ── */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => !deleting && setConfirmOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-af-surface border border-af-border rounded-2xl p-6 shadow-2xl"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="size-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center">
                <IconAlertTriangle size={20} className="text-rose-400" />
              </div>
              <h3 className="font-display font-bold text-lg text-af-text">
                Confirm account deletion
              </h3>
            </div>

            <p className="text-sm text-af-muted leading-relaxed mb-6">
              This action is irreversible. The following will be permanently
              deleted: your profile, all training sessions, measurements,
              conditions, nutrition recommendations and notifications.
              <br /><br />
              Are you sure you want to continue?
            </p>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={deleting}
                className="px-5 py-2.5 rounded-xl border border-af-border bg-af-base text-sm font-medium text-af-text hover:border-af-border-strong transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-500 text-white text-sm font-bold uppercase tracking-widest hover:bg-rose-600 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {deleting ? <Spinner size="sm" /> : <IconTrash size={14} />}
                {deleting ? "Deleting…" : "Delete permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
