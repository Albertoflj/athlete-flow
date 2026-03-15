"use client";

import { useRef, useState } from "react";
import { IconUpload, IconFileSpreadsheet, IconX, IconCheck, IconAlertTriangle } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

type SkippedRow = {
  athleteId: number | null;
  name: string;
  reason: string;
};

type ImportResult = {
  importedSessions: number;
  sessionIds: number[];
  newAthletes: number;
  skippedRows: number;
  skipped: SkippedRow[];
};

type Phase = "idle" | "dragging" | "ready" | "importing" | "done" | "error";

interface ImportSessionModalProps {
  open: boolean;
  onClose: () => void;
}

export default function ImportSessionModal({ open, onClose }: ImportSessionModalProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  function handleClose() {
    setPhase("idle");
    setFile(null);
    setResult(null);
    setErrorMsg("");
    onClose();
  }

  function acceptFile(f: File) {
    if (!f.name.endsWith(".xlsx")) {
      setErrorMsg("Only .xlsx files are supported.");
      setPhase("error");
      return;
    }
    setFile(f);
    setPhase("ready");
    setErrorMsg("");
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setPhase("idle");
    const f = e.dataTransfer.files[0];
    if (f) acceptFile(f);
  }

  async function handleImport() {
    if (!file) return;
    setPhase("importing");
    setResult(null);
    setErrorMsg("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/coach/sessions/import", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Import failed.");
        setPhase("error");
        return;
      }
      setResult(data);
      setPhase("done");
    } catch {
      setErrorMsg("Network error. Please try again.");
      setPhase("error");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />

      {/* Modal */}
      <div className="relative z-10 bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-lg mx-4 p-6 shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-white">Import Training Session</h2>
          <button onClick={handleClose} className="text-neutral-500 hover:text-white transition-colors">
            <IconX size={20} />
          </button>
        </div>

        {/* Drop zone — shown when idle / dragging / ready */}
        {(phase === "idle" || phase === "dragging" || phase === "ready") && (
          <div
            onDragOver={(e) => { e.preventDefault(); setPhase("dragging"); }}
            onDragLeave={() => setPhase(file ? "ready" : "idle")}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            className={`
              border-2 border-dashed rounded-xl p-10 flex flex-col items-center gap-3 cursor-pointer transition-colors
              ${phase === "dragging"
                ? "border-blue-500 bg-blue-500/10"
                : phase === "ready"
                ? "border-emerald-500 bg-emerald-500/10"
                : "border-neutral-700 hover:border-neutral-500 bg-neutral-800/50"}
            `}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) acceptFile(f); }}
            />
            {phase === "ready" && file ? (
              <>
                <IconFileSpreadsheet size={36} className="text-emerald-400" />
                <p className="text-emerald-300 font-medium text-sm">{file.name}</p>
                <p className="text-neutral-500 text-xs">Click or drop to replace</p>
              </>
            ) : (
              <>
                <IconUpload size={36} className="text-neutral-500" />
                <p className="text-neutral-300 text-sm font-medium">Drop your .xlsx file here</p>
                <p className="text-neutral-600 text-xs">or click to browse</p>
              </>
            )}
          </div>
        )}

        {/* Importing */}
        {phase === "importing" && (
          <div className="flex flex-col items-center gap-3 py-10">
            <Spinner size="lg" className="text-blue-400" />
            <p className="text-neutral-400 text-sm">Importing sessions…</p>
          </div>
        )}

        {/* Done */}
        {phase === "done" && result && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
              <IconCheck size={20} className="text-emerald-400 shrink-0" />
              <div>
                <p className="text-emerald-300 font-medium text-sm">
                  {result.importedSessions} session{result.importedSessions !== 1 ? "s" : ""} imported
                </p>
                {result.newAthletes > 0 && (
                  <p className="text-sky-400 text-xs mt-0.5">{result.newAthletes} new athlete{result.newAthletes !== 1 ? "s" : ""} created</p>
                )}
                {result.skippedRows > 0 && (
                  <p className="text-neutral-400 text-xs mt-0.5">{result.skippedRows} row{result.skippedRows !== 1 ? "s" : ""} skipped</p>
                )}
              </div>
            </div>

            {result.skipped.length > 0 && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                <p className="text-xs text-neutral-500 font-medium uppercase tracking-wide">Skipped rows</p>
                {result.skipped.map((s, i) => (
                  <div key={i} className="flex items-start gap-2 p-2.5 bg-neutral-800 rounded-lg">
                    <IconAlertTriangle size={14} className="text-amber-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-neutral-300 text-xs font-medium">{s.name || `ID ${s.athleteId}`}</p>
                      <p className="text-neutral-500 text-xs">{s.reason}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Error */}
        {phase === "error" && (
          <div className="flex items-start gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-xl">
            <IconAlertTriangle size={20} className="text-red-400 shrink-0 mt-0.5" />
            <p className="text-red-300 text-sm">{errorMsg}</p>
          </div>
        )}

        {/* Footer actions */}
        <div className="flex items-center justify-between mt-6 gap-3">
          {/* Export template link — always visible */}
          <a
            href="/api/coach/sessions/export-template"
            download
            className="text-xs text-neutral-500 hover:text-neutral-300 transition-colors underline underline-offset-2"
          >
            Download template
          </a>

          <div className="flex gap-2">
            {phase === "done" ? (
              <Button onClick={handleClose}>Done</Button>
            ) : (
              <>
                <Button variant="ghost" onClick={handleClose} disabled={phase === "importing"}>
                  Cancel
                </Button>
                <Button
                  onClick={handleImport}
                  disabled={phase !== "ready" || !file}
                >
                  {phase === "importing" ? "Importing…" : "Import"}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
