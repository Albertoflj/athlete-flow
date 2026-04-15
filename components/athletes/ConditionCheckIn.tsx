"use client";

import { useState } from "react";
import BodyMap, { type MuscleData } from "./BodyMap";

interface Props {
  athleteId: number;
  onSubmitted?: () => void;
}

export default function ConditionCheckIn({ athleteId, onSubmitted }: Props) {
  const [muscles, setMuscles]       = useState<MuscleData>({});
  const [fatigue, setFatigue]       = useState<number>(3);
  const [notes, setNotes]           = useState("");
  const [saving, setSaving]         = useState(false);
  const [success, setSuccess]       = useState(false);
  const [error, setError]           = useState<string | null>(null);

  const soreCount    = Object.values(muscles).filter((v) => v === "sore").length;
  const injuredCount = Object.values(muscles).filter((v) => v === "injured").length;
  const hasFlags     = soreCount + injuredCount > 0;

  const handleSubmit = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/athlete/condition", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ athleteId, muscleData: muscles, fatigueLevel: fatigue, notes: notes.trim() || undefined }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error ?? "Failed to submit");
      }
      setSuccess(true);
      setMuscles({});
      setNotes("");
      setFatigue(3);
      onSubmitted?.();
      setTimeout(() => setSuccess(false), 4000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const fatigueLabels = ["", "Fresh", "Good", "Moderate", "Tired", "Exhausted"];
  const fatigueColors = ["", "text-af-accent", "text-emerald-400", "text-amber-400", "text-orange-400", "text-rose-400"];

  return (
    <div className="flex flex-col gap-6">
      {/* Body map */}
      <BodyMap value={muscles} onChange={setMuscles} />

      {/* Summary chips */}
      {hasFlags && (
        <div className="flex flex-wrap gap-2 justify-center">
          {Object.entries(muscles).map(([id, state]) => (
            <span
              key={id}
              className={`text-[0.65rem] font-bold uppercase tracking-widest px-2.5 py-1 rounded-md border ${
                state === "sore"
                  ? "text-amber-400 bg-amber-400/10 border-amber-400/20"
                  : "text-rose-400 bg-rose-400/10 border-rose-400/20"
              }`}
            >
              {id.replace(/-/g, " ")} — {state}
            </span>
          ))}
        </div>
      )}

      {/* Fatigue slider */}
      <div className="bg-af-surface border border-af-border rounded-xl px-5 py-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-widest text-af-muted">Fatigue level</span>
          <span className={`text-sm font-bold ${fatigueColors[fatigue]}`}>
            {fatigue} — {fatigueLabels[fatigue]}
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={5}
          value={fatigue}
          onChange={(e) => setFatigue(Number(e.target.value))}
          className="w-full accent-af-accent"
        />
        <div className="flex justify-between text-[0.6rem] text-af-dim uppercase tracking-widest">
          <span>Fresh</span>
          <span>Exhausted</span>
        </div>
      </div>

      {/* Notes */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold uppercase tracking-widest text-af-muted">
          Notes <span className="font-normal normal-case text-af-dim">(optional)</span>
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Describe how you're feeling..."
          rows={3}
          className="w-full bg-af-surface border border-af-border rounded-xl px-4 py-3 text-sm text-af-text placeholder:text-af-dim resize-none focus:outline-none focus:border-af-border-strong transition-colors"
        />
      </div>

      {/* Error */}
      {error && (
        <p className="text-sm text-rose-400 bg-rose-400/10 border border-rose-400/20 rounded-xl px-4 py-3">{error}</p>
      )}

      {/* Success */}
      {success && (
        <p className="text-sm text-af-accent bg-af-accent/10 border border-af-accent/20 rounded-xl px-4 py-3">
          ✓ Condition report sent to your coach.
        </p>
      )}

      {/* Submit */}
      <button
        onClick={handleSubmit}
        disabled={saving}
        className="w-full font-display font-bold text-base uppercase tracking-widest bg-af-accent text-af-base py-3.5 rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {saving ? "Sending…" : "Send to Coach"}
      </button>
    </div>
  );
}
