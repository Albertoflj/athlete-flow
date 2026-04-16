"use client";

import { useEffect, useState } from "react";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { Spinner } from "@/components/ui/spinner";
import { IconUser, IconRuler, IconDeviceFloppy, IconPlus, IconLock } from "@tabler/icons-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type UserProfile = {
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  gender: string | null;
};

type Measurement = {
  id: number;
  date: string;
  height: number | null;
  weight: number | null;
  fatPercent: number | null;
  fatMass: number | null;
  fatFreeMass: number | null;
  muscleMass: number | null;
  bmi: number | null;
  metabolicAge: number | null;
};

type AthleteData = {
  measurements: Measurement[];
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(v: number | null | undefined, unit = "", dec = 0): string {
  if (v == null) return "—";
  return `${v.toFixed(dec)}${unit}`;
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toISOString().slice(0, 10);
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionHeading({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 text-xs font-semibold text-af-dim uppercase tracking-widest mb-4">
      {icon}
      {children}
    </h2>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-af-elevated border border-af-border rounded-xl px-4 py-4">
      <p className="text-[0.65rem] text-af-dim uppercase tracking-widest mb-1.5">{label}</p>
      <p className="font-display font-bold text-2xl tracking-tight leading-none text-af-text">{value}</p>
    </div>
  );
}

const inputCls =
  "w-full bg-af-elevated border border-af-border rounded-xl px-3 py-2.5 text-sm text-af-text placeholder:text-af-dim focus:outline-none focus:border-af-accent/50 focus:ring-1 focus:ring-af-accent/20 transition-colors";

const labelCls = "block text-xs font-semibold text-af-dim uppercase tracking-widest mb-1.5";

// ─── Component ────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [athlete, setAthlete] = useState<AthleteData | null>(null);
  const [loading, setLoading] = useState(true);

  // Edit form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName]   = useState("");
  const [phone, setPhone]         = useState("");
  const [dob, setDob]             = useState("");
  const [gender, setGender]       = useState("");
  const [saving, setSaving]       = useState(false);
  const [saveMsg, setSaveMsg]     = useState<{ ok: boolean; text: string } | null>(null);

  // Measurement form state
  const [mDate, setMDate]           = useState(new Date().toISOString().slice(0, 10));
  const [mWeight, setMWeight]       = useState("");
  const [mHeight, setMHeight]       = useState("");
  const [mFatPct, setMFatPct]       = useState("");
  const [mFatMass, setMFatMass]     = useState("");
  const [mFFM, setMFFM]             = useState("");
  const [mMuscle, setMMuscleMass]   = useState("");
  const [mBmi, setMBmi]             = useState("");
  const [mMetAge, setMMetAge]       = useState("");
  const [mSaving, setMSaving]       = useState(false);
  const [mMsg, setMMsg]             = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/profile").then((r) => r.json()),
      fetch("/api/athlete/me").then((r) => r.json()),
    ]).then(([profileData, athleteData]) => {
      if (profileData && !profileData.error) {
        setProfile(profileData);
        setFirstName(profileData.firstName ?? "");
        setLastName(profileData.lastName ?? "");
        setPhone(profileData.phone ?? "");
        setDob(toDateInputValue(profileData.dateOfBirth));
        setGender(profileData.gender ?? "");
      }
      if (athleteData?.athlete) {
        setAthlete({
          measurements: athleteData.athlete.measurements ?? [],
        });
      }
    }).finally(() => setLoading(false));
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: firstName || null,
          lastName: lastName || null,
          phone: phone || null,
          dateOfBirth: dob || null,
          gender: gender || null,
        }),
      });
      if (res.ok) {
        setSaveMsg({ ok: true, text: "Profile updated." });
        setProfile((p) => p ? { ...p, firstName, lastName, phone, dateOfBirth: dob, gender } : p);
      } else {
        const d = await res.json();
        setSaveMsg({ ok: false, text: d.error ?? "Failed to save." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleLogMeasurement(e: React.FormEvent) {
    e.preventDefault();
    setMSaving(true);
    setMMsg(null);

    const numOrNull = (s: string) => {
      const n = parseFloat(s);
      return isNaN(n) ? null : n;
    };
    const intOrNull = (s: string) => {
      const n = parseInt(s, 10);
      return isNaN(n) ? null : n;
    };

    try {
      const res = await fetch("/api/athlete/measurements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date:        mDate || undefined,
          weight:      numOrNull(mWeight),
          height:      numOrNull(mHeight),
          fatPercent:  numOrNull(mFatPct),
          fatMass:     numOrNull(mFatMass),
          fatFreeMass: numOrNull(mFFM),
          muscleMass:  numOrNull(mMuscle),
          bmi:         numOrNull(mBmi),
          metabolicAge: intOrNull(mMetAge),
        }),
      });
      if (res.ok) {
        const { measurement } = await res.json();
        setAthlete((a) => a ? { measurements: [measurement, ...a.measurements] } : a);
        setMMsg({ ok: true, text: "Measurement logged." });
        // Reset form
        setMWeight(""); setMHeight(""); setMFatPct(""); setMFatMass("");
        setMFFM(""); setMMuscleMass(""); setMBmi(""); setMMetAge("");
        setMDate(new Date().toISOString().slice(0, 10));
      } else {
        const d = await res.json();
        setMMsg({ ok: false, text: d.error ?? "Failed to save measurement." });
      }
    } finally {
      setMSaving(false);
    }
  }

  // Password change state
  const [curPw, setCurPw]     = useState("");
  const [newPw, setNewPw]     = useState("");
  const [confPw, setConfPw]   = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg]     = useState<{ ok: boolean; text: string } | null>(null);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    if (newPw !== confPw) { setPwMsg({ ok: false, text: "Passwords do not match." }); return; }
    if (newPw.length < 8) { setPwMsg({ ok: false, text: "New password must be at least 8 characters." }); return; }
    setPwSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: curPw, newPassword: newPw }),
      });
      const d = await res.json();
      if (res.ok) {
        setPwMsg({ ok: true, text: "Password changed." });
        setCurPw(""); setNewPw(""); setConfPw("");
      } else {
        setPwMsg({ ok: false, text: d.error ?? "Failed to change password." });
      }
    } finally {
      setPwSaving(false);
    }
  }

  const latestMeasurement = athlete?.measurements?.[0] ?? null;

  return (
    <main className="min-h-screen bg-af-base font-body text-af-text">
      <DashboardHeader />

      <div className="max-w-screen-lg mx-auto px-6 lg:px-10 py-8 space-y-8">

        {loading ? (
          <div className="flex items-center justify-center py-32">
            <Spinner size="lg" className="text-af-border" />
          </div>
        ) : (
          <>
            {/* ── Page heading ── */}
            <div>
              <h1 className="font-display font-bold text-4xl tracking-tight leading-none text-af-text">
                My Profile
              </h1>
              {profile?.email && (
                <p className="text-af-muted text-sm mt-2">{profile.email}</p>
              )}
            </div>

            {/* ── Personal info form ── */}
            <section className="bg-af-surface border border-af-border rounded-2xl p-6">
              <SectionHeading icon={<IconUser size={13} />}>Personal Info</SectionHeading>
              <form onSubmit={handleSaveProfile} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>First name</label>
                    <input className={inputCls} value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" />
                  </div>
                  <div>
                    <label className={labelCls}>Last name</label>
                    <input className={inputCls} value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" />
                  </div>
                  <div>
                    <label className={labelCls}>Phone</label>
                    <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+40 700 000 000" type="tel" />
                  </div>
                  <div>
                    <label className={labelCls}>Date of birth</label>
                    <input className={inputCls} value={dob} onChange={(e) => setDob(e.target.value)} type="date" />
                  </div>
                  <div>
                    <label className={labelCls}>Gender</label>
                    <select className={inputCls} value={gender} onChange={(e) => setGender(e.target.value)}>
                      <option value="">— select —</option>
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Email</label>
                    <input className={`${inputCls} opacity-50 cursor-not-allowed`} value={profile?.email ?? ""} readOnly />
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest bg-af-accent text-af-base px-5 py-2.5 rounded-xl hover:bg-af-accent/90 transition-colors disabled:opacity-50"
                  >
                    <IconDeviceFloppy size={14} />
                    {saving ? "Saving…" : "Save changes"}
                  </button>
                  {saveMsg && (
                    <span className={`text-xs font-medium ${saveMsg.ok ? "text-emerald-400" : "text-rose-400"}`}>
                      {saveMsg.text}
                    </span>
                  )}
                </div>
              </form>
            </section>

            {/* ── Change password ── */}
            <section className="bg-af-surface border border-af-border rounded-2xl p-6">
              <SectionHeading icon={<IconLock size={13} />}>Change Password</SectionHeading>
              <form onSubmit={handleChangePassword} className="space-y-4 max-w-sm">
                <div>
                  <label className={labelCls}>Current Password</label>
                  <input className={inputCls} type="password" value={curPw} onChange={(e) => setCurPw(e.target.value)} required placeholder="••••••••" />
                </div>
                <div>
                  <label className={labelCls}>New Password</label>
                  <input className={inputCls} type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} required placeholder="Min. 8 characters" />
                </div>
                <div>
                  <label className={labelCls}>Confirm New Password</label>
                  <input className={inputCls} type="password" value={confPw} onChange={(e) => setConfPw(e.target.value)} required placeholder="Repeat new password" />
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={pwSaving}
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest bg-af-accent text-af-base px-5 py-2.5 rounded-xl hover:bg-af-accent/90 transition-colors disabled:opacity-50"
                  >
                    <IconLock size={14} />
                    {pwSaving ? "Saving…" : "Update password"}
                  </button>
                  {pwMsg && (
                    <span className={`text-xs font-medium ${pwMsg.ok ? "text-emerald-400" : "text-rose-400"}`}>
                      {pwMsg.text}
                    </span>
                  )}
                </div>
              </form>
            </section>

            {/* ── Current measurements ── */}
            <section>
              <SectionHeading icon={<IconRuler size={13} />}>Latest Measurements</SectionHeading>
              {latestMeasurement ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <StatCard label="Height"      value={fmt(latestMeasurement.height,      " cm")} />
                  <StatCard label="Weight"      value={fmt(latestMeasurement.weight,      " kg",  1)} />
                  <StatCard label="BMI"         value={fmt(latestMeasurement.bmi,         "",     1)} />
                  <StatCard label="Body Fat"    value={fmt(latestMeasurement.fatPercent,  "%",    1)} />
                  <StatCard label="Fat Mass"    value={fmt(latestMeasurement.fatMass,     " kg",  1)} />
                  <StatCard label="Fat-free"    value={fmt(latestMeasurement.fatFreeMass, " kg",  1)} />
                  <StatCard label="Muscle Mass" value={fmt(latestMeasurement.muscleMass,  " kg",  1)} />
                  <StatCard label="Met. Age"    value={fmt(latestMeasurement.metabolicAge, " yr")} />
                </div>
              ) : (
                <p className="text-af-dim text-sm">No measurements logged yet.</p>
              )}
            </section>

            {/* ── Log new measurement ── */}
            <section className="bg-af-surface border border-af-border rounded-2xl p-6">
              <SectionHeading icon={<IconPlus size={13} />}>Log New Measurement</SectionHeading>
              <form onSubmit={handleLogMeasurement} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className={labelCls}>Date</label>
                    <input className={inputCls} type="date" value={mDate} onChange={(e) => setMDate(e.target.value)} />
                  </div>
                  <div>
                    <label className={labelCls}>Weight (kg)</label>
                    <input className={inputCls} type="number" step="0.1" value={mWeight} onChange={(e) => setMWeight(e.target.value)} placeholder="e.g. 72.5" />
                  </div>
                  <div>
                    <label className={labelCls}>Height (cm)</label>
                    <input className={inputCls} type="number" step="0.1" value={mHeight} onChange={(e) => setMHeight(e.target.value)} placeholder="e.g. 178" />
                  </div>
                  <div>
                    <label className={labelCls}>Body Fat %</label>
                    <input className={inputCls} type="number" step="0.1" value={mFatPct} onChange={(e) => setMFatPct(e.target.value)} placeholder="e.g. 12.3" />
                  </div>
                  <div>
                    <label className={labelCls}>Fat Mass (kg)</label>
                    <input className={inputCls} type="number" step="0.1" value={mFatMass} onChange={(e) => setMFatMass(e.target.value)} placeholder="optional" />
                  </div>
                  <div>
                    <label className={labelCls}>Fat-free Mass (kg)</label>
                    <input className={inputCls} type="number" step="0.1" value={mFFM} onChange={(e) => setMFFM(e.target.value)} placeholder="optional" />
                  </div>
                  <div>
                    <label className={labelCls}>Muscle Mass (kg)</label>
                    <input className={inputCls} type="number" step="0.1" value={mMuscle} onChange={(e) => setMMuscleMass(e.target.value)} placeholder="optional" />
                  </div>
                  <div>
                    <label className={labelCls}>BMI</label>
                    <input className={inputCls} type="number" step="0.01" value={mBmi} onChange={(e) => setMBmi(e.target.value)} placeholder="optional" />
                  </div>
                  <div>
                    <label className={labelCls}>Metabolic Age</label>
                    <input className={inputCls} type="number" step="1" value={mMetAge} onChange={(e) => setMMetAge(e.target.value)} placeholder="optional" />
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={mSaving}
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest bg-af-accent text-af-base px-5 py-2.5 rounded-xl hover:bg-af-accent/90 transition-colors disabled:opacity-50"
                  >
                    <IconPlus size={14} />
                    {mSaving ? "Saving…" : "Log measurement"}
                  </button>
                  {mMsg && (
                    <span className={`text-xs font-medium ${mMsg.ok ? "text-emerald-400" : "text-rose-400"}`}>
                      {mMsg.text}
                    </span>
                  )}
                </div>
              </form>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
