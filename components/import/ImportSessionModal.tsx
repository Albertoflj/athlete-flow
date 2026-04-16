"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  IconUpload, IconFileSpreadsheet, IconX, IconCheck,
  IconAlertTriangle, IconFileTypePdf, IconExternalLink, IconPlus,
} from "@tabler/icons-react";
import { Spinner } from "@/components/ui/spinner";
import JSZip from "jszip";

type SkippedRow = { athleteId: number | null; name: string; reason: string };
type ImportResult = { importedSessions: number; sessionIds: number[]; newAthletes: number; skippedRows: number; skipped: SkippedRow[] };
type PdfResult = { imported: number; skipped: { filename: string; reason: string }[] };
type UnmatchedFile = { filename: string; parsedName: string; parsedAge: number | null; blobUrl: string };
type AthleteOption = { id: number; name: string };
type Phase = "idle" | "dragging" | "ready" | "importing" | "resolving" | "done" | "error";

interface ImportSessionModalProps { open: boolean; onClose: () => void; }

const inputCls = "w-full bg-af-base border border-af-border rounded-xl px-3 py-2 text-sm text-af-text placeholder:text-af-dim focus:outline-none focus:border-af-accent focus:ring-1 focus:ring-af-accent/30 transition-colors";

async function extractFilesFromZip(zipFile: File): Promise<File[]> {
  const zip = await JSZip.loadAsync(await zipFile.arrayBuffer());
  const files: File[] = [];
  for (const [path, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue;
    const name = path.split("/").pop() ?? path;
    if (name.startsWith(".") || name.startsWith("__")) continue;
    const lower = name.toLowerCase();
    if (!lower.endsWith(".pdf") && !lower.endsWith(".xlsx")) continue;
    const blob = await entry.async("blob");
    files.push(new File([blob], name, { type: lower.endsWith(".pdf") ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  }
  return files;
}

export default function ImportSessionModal({ open, onClose }: ImportSessionModalProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [excelFiles, setExcelFiles] = useState<File[]>([]);
  const [pdfFiles, setPdfFiles] = useState<File[]>([]);
  const [excelResult, setExcelResult] = useState<ImportResult | null>(null);
  const [pdfResult, setPdfResult] = useState<PdfResult | null>(null);
  const [unmatchedFiles, setUnmatchedFiles] = useState<UnmatchedFile[]>([]);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [allAthletes, setAllAthletes] = useState<AthleteOption[]>([]);
  const [creatingFor, setCreatingFor] = useState<string | null>(null);
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [creatingLoading, setCreatingLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  function handleClose() {
    unmatchedFiles.forEach((u) => URL.revokeObjectURL(u.blobUrl));
    setPhase("idle"); setExcelFiles([]); setPdfFiles([]);
    setExcelResult(null); setPdfResult(null); setUnmatchedFiles([]);
    setOverrides({}); setAllAthletes([]); setCreatingFor(null);
    setNewFirstName(""); setNewLastName(""); setCreatingLoading(false); setErrorMsg("");
    onClose();
  }

  async function acceptFiles(fileList: File[]) {
    const xlsxFiles: File[] = [], pdfs: File[] = [];
    for (const f of fileList) {
      const lower = f.name.toLowerCase();
      if (lower.endsWith(".zip")) {
        const extracted = await extractFilesFromZip(f);
        for (const ef of extracted) {
          if (ef.name.toLowerCase().endsWith(".xlsx")) xlsxFiles.push(ef);
          else if (ef.name.toLowerCase().endsWith(".pdf")) pdfs.push(ef);
        }
      } else if (lower.endsWith(".xlsx")) xlsxFiles.push(f);
      else if (lower.endsWith(".pdf")) pdfs.push(f);
    }
    if (xlsxFiles.length === 0 && pdfs.length === 0) {
      setErrorMsg("No supported files found. Upload .xlsx, .pdf, or .zip files.");
      setPhase("error"); return;
    }
    setExcelFiles(xlsxFiles); setPdfFiles(pdfs); setPhase("ready"); setErrorMsg("");
  }

  function onDrop(e: React.DragEvent) { e.preventDefault(); acceptFiles(Array.from(e.dataTransfer.files)); }

  async function importExcel(file: File): Promise<ImportResult> {
    const fd = new FormData(); fd.append("file", file);
    const res = await fetch("/api/coach/sessions/import", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Excel import failed.");
    return data;
  }

  async function importPdfs(pdfs: File[], overrideEntries?: { filename: string; athleteId: number }[]) {
    const fd = new FormData();
    for (const f of pdfs) fd.append("files[]", f);
    if (overrideEntries?.length) fd.append("overrides", JSON.stringify(overrideEntries));
    const res = await fetch("/api/coach/body-composition/import", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "PDF import failed.");
    return data;
  }

  async function handleImport() {
    setPhase("importing"); setExcelResult(null); setPdfResult(null); setErrorMsg("");
    try {
      if (excelFiles.length > 0) { const r = await importExcel(excelFiles[0]); setExcelResult(r); }
      if (pdfFiles.length > 0) {
        const overrideEntries = Object.keys(overrides).length > 0
          ? Object.entries(overrides).map(([filename, athleteId]) => ({ filename, athleteId })) : undefined;
        const pdfData = await importPdfs(pdfFiles, overrideEntries);
        if (pdfData.status === "needs_resolution") {
          const enriched: UnmatchedFile[] = (pdfData.unmatched ?? []).map((u: any) => ({
            ...u, blobUrl: URL.createObjectURL(pdfFiles.find((f) => f.name === u.filename)!),
          }));
          setUnmatchedFiles(enriched);
          const ar = await fetch("/api/coach/athletes"); const ad = await ar.json();
          setAllAthletes(ad.athletes ?? []);
          setPhase("resolving"); return;
        }
        setPdfResult({ imported: pdfData.imported ?? 0, skipped: pdfData.skipped ?? [] });
      }
      setPhase("done");
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : "Import failed."); setPhase("error"); }
  }

  async function importWithOverrides(overrideEntries: { filename: string; athleteId: number }[]) {
    setPhase("importing");
    try {
      const pdfData = await importPdfs(pdfFiles, overrideEntries);
      setPdfResult({ imported: pdfData.imported ?? 0, skipped: pdfData.skipped ?? [] });
      setPhase("done");
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : "Import failed."); setPhase("error"); }
  }

  async function handleCreateAthlete(filename: string, age: number | null) {
    if (!newFirstName.trim() || !newLastName.trim()) return;
    setCreatingLoading(true);
    try {
      const res = await fetch("/api/coach/athletes", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName: newFirstName.trim(), lastName: newLastName.trim(), age }),
      });
      const data = await res.json();
      if (!res.ok) { setErrorMsg(data.error ?? "Failed to create athlete"); setCreatingLoading(false); return; }
      const newOverrides = { ...overrides, [filename]: data.athlete.id as number };
      setAllAthletes((prev) => [...prev, data.athlete]);
      setOverrides(newOverrides); setCreatingFor(null); setNewFirstName(""); setNewLastName(""); setCreatingLoading(false);
      if (unmatchedFiles.every((u) => newOverrides[u.filename])) {
        await importWithOverrides(Object.entries(newOverrides).map(([fn, aid]) => ({ filename: fn, athleteId: aid })));
      }
    } catch { setErrorMsg("Network error creating athlete."); setCreatingLoading(false); }
  }

  const totalFiles = excelFiles.length + pdfFiles.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={handleClose} />

      {/* Modal */}
      <div className="relative z-10 bg-af-surface border border-af-border rounded-2xl w-full max-w-lg mx-4 p-6 shadow-2xl font-body">

        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display font-bold text-xl tracking-tight text-af-text">Import Session</h2>
          <button onClick={handleClose} className="text-af-muted hover:text-af-text transition-colors cursor-pointer">
            <IconX size={20} />
          </button>
        </div>

        {/* Drop zone */}
        {(phase === "idle" || phase === "dragging" || phase === "ready") && (
          <div
            onDragOver={(e) => { e.preventDefault(); setPhase("dragging"); }}
            onDragLeave={() => setPhase(totalFiles > 0 ? "ready" : "idle")}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center gap-3 cursor-pointer transition-colors ${
              phase === "dragging" ? "border-af-accent bg-af-accent/5"
              : phase === "ready"   ? "border-emerald-500 bg-emerald-500/5"
              : "border-af-border hover:border-af-border-strong bg-af-base/50"
            }`}
          >
            <input ref={inputRef} type="file" accept=".xlsx,.pdf,.zip" multiple className="hidden"
              onChange={(e) => { if (e.target.files) acceptFiles(Array.from(e.target.files)); }} />

            {phase === "ready" && totalFiles > 0 ? (
              <>
                <div className="flex items-center gap-2">
                  {excelFiles.length > 0 && <IconFileSpreadsheet size={28} className="text-emerald-400" />}
                  {pdfFiles.length  > 0 && <IconFileTypePdf      size={28} className="text-rose-400" />}
                </div>
                <div className="flex flex-col items-center gap-0.5">
                  {excelFiles.map((f) => <p key={f.name} className="text-emerald-400 text-xs font-medium">{f.name}</p>)}
                  {pdfFiles.map((f)   => <p key={f.name} className="text-rose-400   text-xs font-medium">{f.name}</p>)}
                </div>
                <p className="text-af-dim text-xs">Click or drop to replace</p>
              </>
            ) : (
              <>
                <IconUpload size={36} className="text-af-dim" />
                <p className="text-af-muted text-sm font-medium">Drop files here</p>
                <p className="text-af-dim text-xs">.xlsx, .pdf, or .zip — multiple files supported</p>
              </>
            )}
          </div>
        )}

        {/* Importing */}
        {phase === "importing" && (
          <div className="flex flex-col items-center gap-3 py-10">
            <Spinner size="lg" className="text-af-accent" />
            <p className="text-af-muted text-sm">Importing…</p>
          </div>
        )}

        {/* Resolving */}
        {phase === "resolving" && (
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {excelResult && (
              <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                <IconCheck size={16} className="text-emerald-400 shrink-0" />
                <p className="text-emerald-300 text-xs font-medium">
                  {excelResult.importedSessions} session{excelResult.importedSessions !== 1 ? "s" : ""} imported from Excel
                </p>
              </div>
            )}
            <p className="text-[0.65rem] text-af-dim uppercase tracking-widest font-semibold">Athlete resolution required</p>
            {unmatchedFiles.map((u) => (
              <div key={u.filename} className="p-3 bg-af-base border border-af-border rounded-xl space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <IconAlertTriangle size={14} className="text-amber-400 shrink-0" />
                  <span className="text-af-muted text-xs">Could not find athlete for</span>
                  <a href={u.blobUrl} target="_blank" rel="noopener noreferrer"
                    className="text-blue-400 text-xs hover:underline flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}>
                    {u.filename} <IconExternalLink size={11} />
                  </a>
                </div>
                {u.parsedName && (
                  <p className="text-af-dim text-xs">Detected: <span className="text-af-muted">{u.parsedName}</span></p>
                )}
                <div className="flex gap-2 items-center">
                  <select
                    className="flex-1 bg-af-base border border-af-border rounded-xl px-3 py-2 text-sm text-af-text focus:outline-none focus:border-af-accent transition-colors"
                    value={overrides[u.filename] ?? ""}
                    onChange={(e) => {
                      const id = parseInt(e.target.value, 10);
                      if (isNaN(id)) return;
                      const newOverrides = { ...overrides, [u.filename]: id };
                      setOverrides(newOverrides);
                      if (unmatchedFiles.every((um) => newOverrides[um.filename])) {
                        importWithOverrides(Object.entries(newOverrides).map(([fn, aid]) => ({ filename: fn, athleteId: aid })));
                      }
                    }}
                  >
                    <option value="">Select athlete…</option>
                    {allAthletes.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                  <button
                    onClick={() => {
                      if (creatingFor === u.filename) { setCreatingFor(null); } else {
                        setCreatingFor(u.filename);
                        const parts = u.parsedName.split(/\s+/);
                        setNewFirstName(parts[0] ?? u.parsedName);
                        setNewLastName(parts.length >= 2 ? parts.slice(1).join(" ") : "");
                      }
                    }}
                    className="shrink-0 p-2 rounded-xl bg-af-base border border-af-border text-af-muted hover:text-af-text hover:border-af-accent transition-colors cursor-pointer"
                    title="Create new athlete"
                  >
                    <IconPlus size={16} />
                  </button>
                </div>

                {creatingFor === u.filename && (
                  <div className="flex gap-2 items-end mt-1">
                    <div className="flex-1">
                      <label className="text-[0.6rem] text-af-dim uppercase tracking-widest">First name</label>
                      <input type="text" value={newFirstName} onChange={(e) => setNewFirstName(e.target.value)} className={inputCls} />
                    </div>
                    <div className="flex-1">
                      <label className="text-[0.6rem] text-af-dim uppercase tracking-widest">Last name</label>
                      <input type="text" value={newLastName} onChange={(e) => setNewLastName(e.target.value)} className={inputCls} />
                    </div>
                    <button
                      onClick={() => handleCreateAthlete(u.filename, u.parsedAge)}
                      disabled={creatingLoading || !newFirstName.trim() || !newLastName.trim()}
                      className="h-9 px-3 rounded-xl bg-af-accent text-af-base font-display font-bold text-sm tracking-wider uppercase transition-all hover:brightness-110 disabled:opacity-40 cursor-pointer"
                    >
                      {creatingLoading ? "…" : "Create"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Done */}
        {phase === "done" && (
          <div className="space-y-4">
            {excelResult && (
              <div className="flex items-center gap-3 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                <IconCheck size={20} className="text-emerald-400 shrink-0" />
                <div>
                  <p className="text-emerald-300 font-medium text-sm">
                    {excelResult.importedSessions} session{excelResult.importedSessions !== 1 ? "s" : ""} imported
                  </p>
                  {excelResult.newAthletes  > 0 && <p className="text-sky-400 text-xs mt-0.5">{excelResult.newAthletes} new athlete{excelResult.newAthletes !== 1 ? "s" : ""} created</p>}
                  {excelResult.skippedRows  > 0 && <p className="text-af-muted text-xs mt-0.5">{excelResult.skippedRows} row{excelResult.skippedRows !== 1 ? "s" : ""} skipped</p>}
                </div>
              </div>
            )}
            {excelResult && excelResult.sessionIds.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {excelResult.sessionIds.map((sid) => (
                  <Link
                    key={sid}
                    href={`/dashboard/sessions/${sid}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest border border-af-border hover:border-af-accent/40 text-af-muted hover:text-af-accent px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <IconExternalLink size={12} />
                    View session #{sid}
                  </Link>
                ))}
              </div>
            )}
            {excelResult && excelResult.skipped.length > 0 && (
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                <p className="text-[0.65rem] text-af-dim uppercase tracking-widest font-semibold">Skipped rows</p>
                {excelResult.skipped.map((s, i) => (
                  <div key={i} className="flex items-start gap-2 p-2.5 bg-af-base border border-af-border rounded-xl">
                    <IconAlertTriangle size={14} className="text-amber-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-af-muted text-xs font-medium">{s.name || `ID ${s.athleteId}`}</p>
                      <p className="text-af-dim text-xs">{s.reason}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {pdfResult && (
              <div className="flex items-center gap-3 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                <IconCheck size={20} className="text-emerald-400 shrink-0" />
                <p className="text-emerald-300 font-medium text-sm">
                  {pdfResult.imported} body comp measurement{pdfResult.imported !== 1 ? "s" : ""} saved
                </p>
              </div>
            )}
            {pdfResult && pdfResult.skipped.length > 0 && (
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                <p className="text-[0.65rem] text-af-dim uppercase tracking-widest font-semibold">Skipped files</p>
                {pdfResult.skipped.map((s, i) => (
                  <div key={i} className="flex items-start gap-2 p-2.5 bg-af-base border border-af-border rounded-xl">
                    <IconAlertTriangle size={14} className="text-amber-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-af-muted text-xs font-medium">{s.filename}</p>
                      <p className="text-af-dim text-xs">{s.reason}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {!excelResult && !pdfResult && (
              <div className="p-4 bg-af-base border border-af-border rounded-xl">
                <p className="text-af-muted text-sm">No data was imported.</p>
              </div>
            )}
          </div>
        )}

        {/* Error */}
        {phase === "error" && (
          <div className="flex items-start gap-3 p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl">
            <IconAlertTriangle size={20} className="text-rose-400 shrink-0 mt-0.5" />
            <p className="text-rose-300 text-sm">{errorMsg}</p>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between mt-6 gap-3">
          {excelFiles.length > 0 && !["resolving", "importing", "done"].includes(phase) ? (
            <a href="/api/coach/sessions/export-template" download
              className="text-xs text-af-dim hover:text-af-muted transition-colors underline underline-offset-2">
              Download template
            </a>
          ) : <span />}

          <div className="flex gap-2 ml-auto">
            {phase === "done" ? (
              <button onClick={handleClose}
                className="px-4 py-2 rounded-xl bg-af-accent text-af-base font-display font-bold text-sm tracking-widest uppercase hover:brightness-110 transition-all cursor-pointer">
                Done
              </button>
            ) : phase === "resolving" ? (
              <button onClick={handleClose}
                className="px-4 py-2 rounded-xl border border-af-border text-af-muted text-sm hover:text-af-text hover:border-af-border-strong transition-colors cursor-pointer">
                Cancel
              </button>
            ) : (
              <>
                <button onClick={handleClose} disabled={phase === "importing"}
                  className="px-4 py-2 rounded-xl border border-af-border text-af-muted text-sm hover:text-af-text hover:border-af-border-strong transition-colors disabled:opacity-40 cursor-pointer">
                  Cancel
                </button>
                <button onClick={handleImport} disabled={phase !== "ready" || totalFiles === 0}
                  className="px-4 py-2 rounded-xl bg-af-accent text-af-base font-display font-bold text-sm tracking-widest uppercase hover:brightness-110 hover:shadow-[0_0_16px_color-mix(in_srgb,var(--color-af-accent)_25%,transparent)] transition-all disabled:opacity-40 disabled:shadow-none cursor-pointer">
                  {phase === "importing" ? "Importing…" : "Import"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
