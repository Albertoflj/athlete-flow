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
            Setări
          </h1>
          <p className="text-af-muted text-sm mt-2">
            Gestionează preferințele contului tău.
          </p>
        </div>

        {/* ── Secțiune GDPR ── */}
        <section className="bg-af-surface border border-af-border rounded-2xl p-6">
          <h2 className="flex items-center gap-2 text-xs font-semibold text-af-dim uppercase tracking-widest mb-4">
            <IconShieldLock size={13} />
            Date personale (GDPR)
          </h2>

          <p className="text-sm text-af-muted leading-relaxed mb-5">
            Conform Regulamentului General privind Protecția Datelor, ai dreptul
            să soliciți ștergerea integrală a contului tău și a tuturor datelor
            biometrice asociate (frecvență cardiacă, temperatură corporală,
            mișcare, măsurători antropometrice, condiții și recomandări
            nutriționale). Această acțiune este <strong>ireversibilă</strong>.
          </p>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest bg-rose-500/10 text-rose-400 border border-rose-500/30 px-5 py-2.5 rounded-xl hover:bg-rose-500/20 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <IconTrash size={14} />
            Șterge contul și datele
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
                Confirmare ștergere cont
              </h3>
            </div>

            <p className="text-sm text-af-muted leading-relaxed mb-6">
              Această acțiune este ireversibilă. Vor fi șterse permanent:
              profilul tău, toate sesiunile de antrenament, măsurătorile,
              condițiile, recomandările nutriționale și notificările.
              <br /><br />
              Ești sigur că vrei să continui?
            </p>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={deleting}
                className="px-5 py-2.5 rounded-xl border border-af-border bg-af-base text-sm font-medium text-af-text hover:border-af-border-strong transition-colors disabled:opacity-50 cursor-pointer"
              >
                Anulează
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-500 text-white text-sm font-bold uppercase tracking-widest hover:bg-rose-600 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {deleting ? <Spinner size="sm" /> : <IconTrash size={14} />}
                {deleting ? "Se șterge…" : "Șterge definitiv"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
