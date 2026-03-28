"use client";

import { useRef, useState } from "react";
import {
  IconUpload, IconFileSpreadsheet, IconX, IconCheck,
  IconAlertTriangle, IconFileTypePdf, IconExternalLink, IconPlus,
} from "@tabler/icons-react";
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

type PdfResult = {
  imported: number;
  skipped: { filename: string; reason: string }[];
};

type UnmatchedFile = {
  filename: string;
  parsedName: string;
  parsedAge: number | null;
  blobUrl: string;
};

type AthleteOption = {
  id: number;
  name: string;
};

type ImportMode = "excel" | "pdf";
type Phase = "idle" | "dragging" | "ready" | "importing" | "resolving" | "done" | "error";

interface ImportSessionModalProps {
  open: boolean;
  onClose: () => void;
}

export default function ImportSessionModal({ open, onClose }: ImportSessionModalProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [mode, setMode] = useState<ImportMode>("excel");

  // Excel state
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  // PDF state
  const [pdfFiles, setPdfFiles] = useState<File[]>([]);
  const [pdfResult, setPdfResult] = useState<PdfResult | null>(null);
  const [unmatchedFiles, setUnmatchedFiles] = useState<UnmatchedFile[]>([]);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [allAthletes, setAllAthletes] = useState<AthleteOption[]>([]);

  const [creatingFor, setCreatingFor] = useState<string | null>(null); // filename being created for
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [creatingLoading, setCreatingLoading] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  function handleClose() {
    // Revoke blob URLs
    unmatchedFiles.forEach((u) => URL.revokeObjectURL(u.blobUrl));
    setPhase("idle");
    setMode("excel");
    setFile(null);
    setResult(null);
    setPdfFiles([]);
    setPdfResult(null);
    setUnmatchedFiles([]);
    setOverrides({});
    setAllAthletes([]);
    setCreatingFor(null);
    setNewFirstName("");
    setNewLastName("");
    setCreatingLoading(false);
    setErrorMsg("");
    onClose();
  }

  function switchMode(m: ImportMode) {
    setMode(m);
    setFile(null);
    setPdfFiles([]);
    setPhase("idle");
    setErrorMsg("");
  }

  function acceptFiles(fileList: File[]) {
    if (mode === "excel") {
      const f = fileList[0];
      if (!f?.name.endsWith(".xlsx")) {
        setErrorMsg("Only .xlsx files are supported.");
        setPhase("error");
        return;
      }
      setFile(f);
      setPhase("ready");
      setErrorMsg("");
    } else {
      const pdfs = fileList.filter((f) => f.name.endsWith(".pdf"));
      if (pdfs.length === 0) {
        setErrorMsg("Select at least one .pdf file.");
        setPhase("error");
        return;
      }
      setPdfFiles(pdfs);
      setPhase("ready");
      setErrorMsg("");
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setPhase(mode === "pdf" && pdfFiles.length > 0 ? "ready" : "idle");
    acceptFiles(Array.from(e.dataTransfer.files));
  }

  async function handleImport() {
    setPhase("importing");
    setResult(null);
    setPdfResult(null);
    setErrorMsg("");

    if (mode === "excel") {
      if (!file) return;
      const formData = new FormData();
      formData.append("file", file);
      try {
        const res = await fetch("/api/coach/sessions/import", { method: "POST", body: formData });
        const data = await res.json();
        if (!res.ok) { setErrorMsg(data.error ?? "Import failed."); setPhase("error"); return; }
        setResult(data);
        setPhase("done");
      } catch {
        setErrorMsg("Network error. Please try again.");
        setPhase("error");
      }
    } else {
      if (pdfFiles.length === 0) return;
      const formData = new FormData();
      for (const f of pdfFiles) formData.append("files[]", f);
      if (Object.keys(overrides).length > 0) {
        formData.append(
          "overrides",
          JSON.stringify(Object.entries(overrides).map(([filename, athleteId]) => ({ filename, athleteId })))
        );
      }
      try {
        const res = await fetch("/api/coach/body-composition/import", { method: "POST", body: formData });
        const data = await res.json();
        if (!res.ok) { setErrorMsg(data.error ?? "Import failed."); setPhase("error"); return; }

        if (data.status === "needs_resolution") {
          // Create blob URLs for the unmatched files so coach can open them
          const enriched: UnmatchedFile[] = data.unmatched.map((u: { filename: string; parsedName: string; parsedAge: number | null }) => ({
            ...u,
            blobUrl: URL.createObjectURL(pdfFiles.find((f) => f.name === u.filename)!),
          }));
          setUnmatchedFiles(enriched);

          // Fetch athlete list for dropdowns
          const athletesRes = await fetch("/api/coach/athletes");
          const athletesData = await athletesRes.json();
          setAllAthletes(athletesData.athletes ?? []);

          setPhase("resolving");
          return;
        }

        setPdfResult(data);
        setPhase("done");
      } catch {
        setErrorMsg("Network error. Please try again.");
        setPhase("error");
      }
    }
  }

  async function importWithOverrides(overrideEntries: { filename: string; athleteId: number }[]) {
    setPhase("importing");
    const formData = new FormData();
    for (const f of pdfFiles) formData.append("files[]", f);
    formData.append("overrides", JSON.stringify(overrideEntries));
    try {
      const res = await fetch("/api/coach/body-composition/import", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) { setErrorMsg(data.error ?? "Import failed."); setPhase("error"); return; }
      setPdfResult(data);
      setPhase("done");
    } catch {
      setErrorMsg("Network error. Please try again.");
      setPhase("error");
    }
  }

  async function handleCreateAthlete(filename: string, age: number | null) {
    if (!newFirstName.trim() || !newLastName.trim()) return;
    setCreatingLoading(true);
    try {
      const res = await fetch("/api/coach/athletes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName: newFirstName.trim(), lastName: newLastName.trim(), age }),
      });
      const data = await res.json();
      if (!res.ok) { setErrorMsg(data.error ?? "Failed to create athlete"); setCreatingLoading(false); return; }

      const newOverrides = { ...overrides, [filename]: data.athlete.id as number };
      setAllAthletes((prev) => [...prev, data.athlete]);
      setOverrides(newOverrides);
      setCreatingFor(null);
      setNewFirstName("");
      setNewLastName("");
      setCreatingLoading(false);

      // Check if all unmatched files are now resolved — if so, auto-import
      const allNowResolved = unmatchedFiles.every((u) => newOverrides[u.filename]);
      if (allNowResolved) {
        await importWithOverrides(
          Object.entries(newOverrides).map(([fn, athleteId]) => ({ filename: fn, athleteId }))
        );
      }
    } catch {
      setErrorMsg("Network error creating athlete.");
      setCreatingLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />

      {/* Modal */}
      <div className="relative z-10 bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-lg mx-4 p-6 shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Import</h2>
          <button onClick={handleClose} className="text-neutral-500 hover:text-white transition-colors">
            <IconX size={20} />
          </button>
        </div>

        {/* Mode toggle — shown before done/resolving/importing */}
        {(phase === "idle" || phase === "ready" || phase === "error") && (
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => switchMode("excel")}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${
                mode === "excel"
                  ? "bg-emerald-600 border-emerald-500 text-white"
                  : "bg-neutral-800 border-neutral-700 text-neutral-400 hover:text-white"
              }`}
            >
              Excel (.xlsx)
            </button>
            <button
              onClick={() => switchMode("pdf")}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${
                mode === "pdf"
                  ? "bg-red-700 border-red-600 text-white"
                  : "bg-neutral-800 border-neutral-700 text-neutral-400 hover:text-white"
              }`}
            >
              Body Comp PDF
            </button>
          </div>
        )}

        {/* Drop zone */}
        {(phase === "idle" || phase === "dragging" || phase === "ready") && (
          <div
            onDragOver={(e) => { e.preventDefault(); setPhase("dragging"); }}
            onDragLeave={() => setPhase(file || pdfFiles.length > 0 ? "ready" : "idle")}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            className={`
              border-2 border-dashed rounded-xl p-8 flex flex-col items-center gap-3 cursor-pointer transition-colors
              ${phase === "dragging"
                ? "border-blue-500 bg-blue-500/10"
                : phase === "ready"
                ? mode === "pdf" ? "border-red-500 bg-red-500/10" : "border-emerald-500 bg-emerald-500/10"
                : "border-neutral-700 hover:border-neutral-500 bg-neutral-800/50"}
            `}
          >
            <input
              ref={inputRef}
              type="file"
              accept={mode === "pdf" ? ".pdf" : ".xlsx"}
              multiple={mode === "pdf"}
              className="hidden"
              onChange={(e) => { if (e.target.files) acceptFiles(Array.from(e.target.files)); }}
            />

            {phase === "ready" && mode === "excel" && file ? (
              <>
                <IconFileSpreadsheet size={36} className="text-emerald-400" />
                <p className="text-emerald-300 font-medium text-sm">{file.name}</p>
                <p className="text-neutral-500 text-xs">Click or drop to replace</p>
              </>
            ) : phase === "ready" && mode === "pdf" && pdfFiles.length > 0 ? (
              <>
                <IconFileTypePdf size={36} className="text-red-400" />
                <div className="flex flex-col items-center gap-1">
                  {pdfFiles.map((f) => (
                    <p key={f.name} className="text-red-300 text-xs font-medium">{f.name}</p>
                  ))}
                </div>
                <p className="text-neutral-500 text-xs">Click or drop to replace</p>
              </>
            ) : (
              <>
                <IconUpload size={36} className="text-neutral-500" />
                <p className="text-neutral-300 text-sm font-medium">
                  {mode === "pdf" ? "Drop Tamita PDF files here (one per athlete)" : "Drop your .xlsx file here"}
                </p>
                <p className="text-neutral-600 text-xs">or click to browse</p>
              </>
            )}
          </div>
        )}

        {/* Importing */}
        {phase === "importing" && (
          <div className="flex flex-col items-center gap-3 py-10">
            <Spinner size="lg" className="text-blue-400" />
            <p className="text-neutral-400 text-sm">
              {mode === "pdf" ? "Parsing PDFs…" : "Importing sessions…"}
            </p>
          </div>
        )}

        {/* Resolving — unmatched athletes */}
        {phase === "resolving" && (
          <div className="space-y-3 max-h-80 overflow-y-auto">
            <p className="text-xs text-neutral-500 font-medium uppercase tracking-wide">Athlete resolution required</p>
            {unmatchedFiles.map((u) => (
              <div key={u.filename} className="p-3 bg-neutral-800 rounded-xl space-y-2">
                <div className="flex items-center gap-2">
                  <IconAlertTriangle size={14} className="text-amber-400 shrink-0" />
                  <span className="text-neutral-300 text-xs">Could not find athlete for </span>
                  <a
                    href={u.blobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-400 text-xs hover:underline flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {u.filename} <IconExternalLink size={11} />
                  </a>
                </div>
                {u.parsedName && (
                  <p className="text-neutral-500 text-xs">Detected name: <span className="text-neutral-300">{u.parsedName}</span></p>
                )}
                <div className="flex gap-2 items-center">
                  <select
                    className="flex-1 bg-neutral-700 border border-neutral-600 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500"
                    value={overrides[u.filename] ?? ""}
                    onChange={(e) => {
                      const id = parseInt(e.target.value, 10);
                      if (isNaN(id)) return;
                      const newOverrides = { ...overrides, [u.filename]: id };
                      setOverrides(newOverrides);
                      // Auto-import when all resolved
                      const allNowResolved = unmatchedFiles.every((um) => newOverrides[um.filename]);
                      if (allNowResolved) {
                        importWithOverrides(
                          Object.entries(newOverrides).map(([fn, aid]) => ({ filename: fn, athleteId: aid }))
                        );
                      }
                    }}
                  >
                    <option value="">Select athlete…</option>
                    {allAthletes.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => {
                      if (creatingFor === u.filename) {
                        setCreatingFor(null);
                      } else {
                        setCreatingFor(u.filename);
                        // Pre-fill from parsed name
                        const parts = u.parsedName.split(/\s+/);
                        if (parts.length >= 2) {
                          setNewFirstName(parts[0]);
                          setNewLastName(parts.slice(1).join(" "));
                        } else {
                          setNewFirstName(u.parsedName);
                          setNewLastName("");
                        }
                      }
                    }}
                    className="shrink-0 p-1.5 rounded-lg bg-neutral-700 border border-neutral-600 text-neutral-400 hover:text-white hover:border-blue-500 transition-colors"
                    title="Create new athlete"
                  >
                    <IconPlus size={16} />
                  </button>
                </div>

                {creatingFor === u.filename && (
                  <div className="flex gap-2 items-end mt-1">
                    <div className="flex-1">
                      <label className="text-neutral-500 text-[10px] uppercase tracking-wide">First name</label>
                      <input
                        type="text"
                        value={newFirstName}
                        onChange={(e) => setNewFirstName(e.target.value)}
                        className="w-full bg-neutral-700 border border-neutral-600 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="flex-1">
                      <label className="text-neutral-500 text-[10px] uppercase tracking-wide">Last name</label>
                      <input
                        type="text"
                        value={newLastName}
                        onChange={(e) => setNewLastName(e.target.value)}
                        className="w-full bg-neutral-700 border border-neutral-600 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <Button
                      size="sm"
                      onClick={() => handleCreateAthlete(u.filename, u.parsedAge)}
                      disabled={creatingLoading || !newFirstName.trim() || !newLastName.trim()}
                    >
                      {creatingLoading ? "…" : "Create"}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Done — Excel */}
        {phase === "done" && mode === "excel" && result && (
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

        {/* Done — PDF */}
        {phase === "done" && mode === "pdf" && pdfResult && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
              <IconCheck size={20} className="text-emerald-400 shrink-0" />
              <p className="text-emerald-300 font-medium text-sm">
                {pdfResult.imported} athlete measurement{pdfResult.imported !== 1 ? "s" : ""} saved
              </p>
            </div>
            {pdfResult.skipped.length > 0 && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                <p className="text-xs text-neutral-500 font-medium uppercase tracking-wide">Skipped files</p>
                {pdfResult.skipped.map((s, i) => (
                  <div key={i} className="flex items-start gap-2 p-2.5 bg-neutral-800 rounded-lg">
                    <IconAlertTriangle size={14} className="text-amber-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-neutral-300 text-xs font-medium">{s.filename}</p>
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

        {/* Footer */}
        <div className="flex items-center justify-between mt-6 gap-3">
          {mode === "excel" && phase !== "resolving" && (
            <a
              href="/api/coach/sessions/export-template"
              download
              className="text-xs text-neutral-500 hover:text-neutral-300 transition-colors underline underline-offset-2"
            >
              Download template
            </a>
          )}
          {mode === "pdf" && phase !== "resolving" && <span />}

          <div className="flex gap-2 ml-auto">
            {phase === "done" ? (
              <Button onClick={handleClose}>Done</Button>
            ) : phase === "resolving" ? (
              <Button variant="ghost" onClick={handleClose}>Cancel</Button>
            ) : (
              <>
                <Button variant="ghost" onClick={handleClose} disabled={phase === "importing"}>
                  Cancel
                </Button>
                <Button
                  onClick={handleImport}
                  disabled={
                    phase !== "ready" ||
                    (mode === "excel" ? !file : pdfFiles.length === 0)
                  }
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
