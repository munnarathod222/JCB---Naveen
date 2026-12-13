"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, FileText, Eye, Trash2, Upload } from "lucide-react";
import { formatDate, getExpiryStatus } from "@/lib/format";
import { compressImageFile, formatBytes } from "@/lib/compressImage";
import { MediaViewerModal, type MediaPreview } from "@/components/MediaViewerModal";

type TruckDoc = {
  id: string;
  jcbId: string;
  docType: string;
  title: string | null;
  fileUrl: string;
  expiryDate: string | null;
  jcb: { id: string; name: string; registrationNumber: string };
};

type JcbOpt = { id: string; name: string; registrationNumber: string };

export default function TruckDocsPage() {
  const [docs, setDocs] = useState<TruckDoc[]>([]);
  const [jcbs, setJcbs] = useState<JcbOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterJcb, setFilterJcb] = useState("");
  const [filterType, setFilterType] = useState("");
  const [preview, setPreview] = useState<MediaPreview | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [jcbId, setJcbId] = useState("");
  const [docType, setDocType] = useState("RC");
  const [title, setTitle] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [uploading, setUploading] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dRes, jRes] = await Promise.all([fetch("/api/truck-docs"), fetch("/api/jcbs")]);
      if (dRes.ok) setDocs(await dRes.json());
      if (jRes.ok) {
        const jData = await jRes.json();
        setJcbs(jData);
        if (!jcbId && jData[0]) setJcbId(jData[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile || !jcbId) return;
    setUploading(true);
    setError("");
    setNote("");
    try {
      const { file, originalSize, compressedSize } = await compressImageFile(rawFile, "doc");
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "jcb-docs");
      const up = await fetch("/api/upload", { method: "POST", body: fd });
      const upData = await up.json();
      if (!up.ok) {
        setError(upData.error || "Upload failed");
        return;
      }
      const res = await fetch(`/api/jcbs/${jcbId}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docType,
          title: title || null,
          fileUrl: upData.url,
          expiryDate: expiryDate || null,
        }),
      });
      if (!res.ok) {
        setError("Failed to save document record");
        return;
      }
      if (compressedSize < originalSize) {
        setNote(`Saved (${formatBytes(originalSize)} → ${formatBytes(compressedSize)})`);
      }
      setShowAdd(false);
      setTitle("");
      setExpiryDate("");
      await loadAll();
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleDelete = async (doc: TruckDoc) => {
    if (!confirm(`Delete ${doc.docType} for ${doc.jcb.name}?`)) return;
    await fetch(`/api/jcbs/${doc.jcbId}/documents?docId=${doc.id}`, { method: "DELETE" });
    await loadAll();
  };

  const filtered = docs.filter((d) => {
    if (filterJcb && d.jcbId !== filterJcb) return false;
    if (filterType && d.docType !== filterType) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Truck Docs</h1>
          <p className="text-sm text-slate-500">
            All RC books, Insurance, Fitness, Permit, and PUC documents across your fleet.
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Upload Truck Doc
        </button>
      </div>

      {note && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
          {note}
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white border border-slate-200 rounded-2xl p-4">
        <select
          value={filterJcb}
          onChange={(e) => setFilterJcb(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50"
        >
          <option value="">All JCB Machines</option>
          {jcbs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.name} ({j.registrationNumber})
            </option>
          ))}
        </select>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50"
        >
          <option value="">All Document Types</option>
          <option value="RC">RC Book</option>
          <option value="INSURANCE">Insurance</option>
          <option value="FITNESS">Fitness</option>
          <option value="PERMIT">Permit</option>
          <option value="PUC">PUC</option>
          <option value="OTHER">Other</option>
        </select>
      </div>

      {/* List */}
      {loading ? (
        <div className="p-8 text-sm text-slate-500">Loading truck documents...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <FileText className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-sm text-slate-500">No truck documents found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((doc) => {
            const exp = getExpiryStatus(doc.expiryDate);
            return (
              <div
                key={doc.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
                      {doc.docType}
                    </span>
                    <Link
                      href={`/jcbs/${doc.jcb.id}`}
                      className="block font-bold text-slate-900 mt-2 hover:text-amber-600"
                    >
                      {doc.jcb.name}
                    </Link>
                    <div className="text-xs text-slate-500 font-mono">
                      {doc.jcb.registrationNumber} {doc.title ? `• ${doc.title}` : ""}
                    </div>
                  </div>
                  {exp.tone !== "none" && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                        exp.tone === "expired"
                          ? "bg-red-100 text-red-700"
                          : exp.tone === "warning"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {exp.label}
                    </span>
                  )}
                </div>

                <div className="text-xs text-slate-500">
                  Expiry Date: <strong className="text-slate-700">{formatDate(doc.expiryDate)}</strong>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      setPreview({
                        url: doc.fileUrl,
                        title: `${doc.jcb.name} — ${doc.docType}`,
                      })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View Doc
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(doc)}
                    className="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50"
                    title="Delete document"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Upload Truck Document</h2>
            {error && <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">{error}</div>}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">JCB Machine *</label>
                <select
                  value={jcbId}
                  onChange={(e) => setJcbId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                >
                  {jcbs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name} ({j.registrationNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Doc Type</label>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="RC">RC Book</option>
                    <option value="INSURANCE">Insurance</option>
                    <option value="FITNESS">Fitness</option>
                    <option value="PERMIT">Permit</option>
                    <option value="PUC">PUC</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Title / Policy #
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm cursor-pointer">
                <Upload className="w-4 h-4" />
                {uploading ? "Compressing & Uploading..." : "Choose Photo / PDF to Upload"}
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleUpload}
                  className="hidden"
                  disabled={uploading}
                />
              </label>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <MediaViewerModal media={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
