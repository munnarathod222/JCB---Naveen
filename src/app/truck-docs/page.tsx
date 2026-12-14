"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  FileText,
  Eye,
  Trash2,
  Upload,
  Folder,
  FolderOpen,
  ArrowLeft,
  AlertTriangle,
  Pencil,
} from "lucide-react";
import { formatDate, getExpiryStatus } from "@/lib/format";
import {
  compressImageFile,
  combineFrontBackImages,
  formatBytes,
} from "@/lib/compressImage";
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
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState("");
  const [preview, setPreview] = useState<MediaPreview | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [jcbId, setJcbId] = useState("");
  const [docType, setDocType] = useState("RC");
  const [title, setTitle] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  // Edit Document state
  const [editingDoc, setEditingDoc] = useState<TruckDoc | null>(null);
  const [editJcbId, setEditJcbId] = useState("");
  const [editDocType, setEditDocType] = useState("RC");
  const [editTitle, setEditTitle] = useState("");
  const [editExpiryDate, setEditExpiryDate] = useState("");
  const [editFrontFile, setEditFrontFile] = useState<File | null>(null);
  const [editBackFile, setEditBackFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");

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

  const openUploadModal = (preselectJcbId?: string) => {
    if (preselectJcbId) setJcbId(preselectJcbId);
    else if (activeFolderId) setJcbId(activeFolderId);
    setFrontFile(null);
    setBackFile(null);
    setError("");
    setShowAdd(true);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!frontFile || !jcbId) {
      setError("Please select a front file.");
      return;
    }
    setUploading(true);
    setError("");
    setNote("");
    try {
      const result =
        backFile && frontFile.type.startsWith("image/") && backFile.type.startsWith("image/")
          ? await combineFrontBackImages(frontFile, backFile)
          : await compressImageFile(frontFile, "doc");
      const fd = new FormData();
      fd.append("file", result.file);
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
          title: title || (backFile ? `${docType} (Front & Back)` : null),
          fileUrl: upData.url,
          expiryDate: expiryDate || null,
        }),
      });
      if (!res.ok) {
        setError("Failed to save document record");
        return;
      }
      setNote(
        `Saved ${backFile ? "combined Front & Back " : ""}(${formatBytes(result.originalSize)} → ${formatBytes(result.compressedSize)})`
      );
      setShowAdd(false);
      setTitle("");
      setExpiryDate("");
      setFrontFile(null);
      setBackFile(null);
      await loadAll();
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (doc: TruckDoc) => {
    if (!confirm(`Delete ${doc.docType} for ${doc.jcb.name}?`)) return;
    await fetch(`/api/jcbs/${doc.jcbId}/documents?docId=${doc.id}`, { method: "DELETE" });
    await loadAll();
  };

  const openEditModal = (doc: TruckDoc) => {
    setEditingDoc(doc);
    setEditJcbId(doc.jcbId);
    setEditDocType(doc.docType);
    setEditTitle(doc.title || "");
    setEditExpiryDate(doc.expiryDate ? doc.expiryDate.slice(0, 10) : "");
    setEditFrontFile(null);
    setEditBackFile(null);
    setEditError("");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoc) return;
    setSavingEdit(true);
    setEditError("");
    setNote("");
    try {
      let newFileUrl: string | undefined;
      if (editFrontFile) {
        const result =
          editBackFile &&
          editFrontFile.type.startsWith("image/") &&
          editBackFile.type.startsWith("image/")
            ? await combineFrontBackImages(editFrontFile, editBackFile)
            : await compressImageFile(editFrontFile, "doc");
        const fd = new FormData();
        fd.append("file", result.file);
        fd.append("folder", "jcb-docs");
        const up = await fetch("/api/upload", { method: "POST", body: fd });
        const upData = await up.json();
        if (!up.ok) {
          setEditError(upData.error || "File upload failed");
          return;
        }
        newFileUrl = upData.url;
      }

      const res = await fetch(`/api/jcbs/${editingDoc.jcbId}/documents`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docId: editingDoc.id,
          jcbId: editJcbId,
          docType: editDocType,
          title: editTitle.trim() || null,
          expiryDate: editExpiryDate || null,
          ...(newFileUrl ? { fileUrl: newFileUrl } : {}),
        }),
      });
      if (!res.ok) {
        setEditError("Failed to update document");
        return;
      }
      setEditingDoc(null);
      setNote("Document updated.");
      await loadAll();
    } finally {
      setSavingEdit(false);
    }
  };

  const activeTruck = jcbs.find((j) => j.id === activeFolderId) || null;
  const folderDocs = docs.filter((d) => {
    if (d.jcbId !== activeFolderId) return false;
    if (filterType && d.docType !== filterType) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Truck Docs</h1>
          <p className="text-sm text-slate-500">
            Organized by truck folder — open any machine folder to view or upload its documents.
          </p>
        </div>
        <button
          onClick={() => openUploadModal()}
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

      {loading ? (
        <div className="p-8 text-sm text-slate-500">Loading truck folders...</div>
      ) : !activeFolderId ? (
        /* Folder Grid View (1 folder per JCB) */
        jcbs.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
            <Folder className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <p className="text-sm text-slate-500">No JCB machines added yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {jcbs.map((jcb) => {
              const truckDocs = docs.filter((d) => d.jcbId === jcb.id);
              const alertCount = truckDocs.filter((d) => {
                const st = getExpiryStatus(d.expiryDate);
                return st.tone === "expired" || st.tone === "warning";
              }).length;

              return (
                <button
                  key={jcb.id}
                  type="button"
                  onClick={() => {
                    setActiveFolderId(jcb.id);
                    setFilterType("");
                  }}
                  className="group text-left bg-white border border-slate-200 hover:border-amber-400 hover:shadow-md rounded-2xl p-5 transition-all cursor-pointer flex flex-col justify-between space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-500 group-hover:bg-amber-400 group-hover:text-slate-950 flex items-center justify-center transition-colors">
                      <Folder className="w-6 h-6" />
                    </div>
                    {alertCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-700">
                        <AlertTriangle className="w-3 h-3" />
                        {alertCount} alert
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="font-bold text-slate-900 text-base group-hover:text-amber-700">
                      {jcb.name}
                    </h2>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">
                      {jcb.registrationNumber}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      <strong className="text-slate-800">{truckDocs.length}</strong>{" "}
                      document{truckDocs.length === 1 ? "" : "s"}
                    </span>
                    <span className="font-semibold text-amber-700 group-hover:underline">
                      Open Folder →
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : (
        /* Inside Selected Truck Folder */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveFolderId(null)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                All Folders
              </button>
              <div className="flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-amber-500" />
                <div>
                  <div className="font-bold text-slate-900 text-sm">
                    {activeTruck?.name}
                  </div>
                  <div className="text-xs font-mono text-slate-500">
                    {activeTruck?.registrationNumber}
                  </div>
                </div>
              </div>
            </div>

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

          {folderDocs.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <FileText className="w-10 h-10 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-500">
                No documents in this folder yet.
              </p>
              <button
                type="button"
                onClick={() => openUploadModal(activeFolderId)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Upload to {activeTruck?.name}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {folderDocs.map((doc) => {
                const exp = getExpiryStatus(doc.expiryDate);
                return (
                  <div
                    key={doc.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
                            {doc.docType}
                          </span>
                          <div className="font-bold text-slate-900 mt-2 text-sm">
                            {doc.title || `${doc.docType} Document`}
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

                      <button
                        type="button"
                        onClick={() =>
                          setPreview({
                            url: doc.fileUrl,
                            title: `${doc.jcb.name} — ${doc.title || doc.docType}`,
                          })
                        }
                        className="relative w-full h-36 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center group cursor-pointer"
                        title="Click to open full viewer"
                      >
                        {doc.fileUrl.toLowerCase().endsWith(".pdf") ? (
                          <div className="flex flex-col items-center gap-1 text-slate-500">
                            <FileText className="w-8 h-8 text-amber-500" />
                            <span className="text-[11px] font-medium">PDF Document</span>
                          </div>
                        ) : (
                          <>
                            <img
                              src={doc.fileUrl}
                              alt={doc.title || doc.docType}
                              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
                            />
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[10px] font-medium backdrop-blur-xs">
                              Front View
                            </span>
                          </>
                        )}
                      </button>

                      <div className="text-xs text-slate-500">
                        Expiry Date:{" "}
                        <strong className="text-slate-700">{formatDate(doc.expiryDate)}</strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() =>
                          setPreview({
                            url: doc.fileUrl,
                            title: `${doc.jcb.name} — ${doc.title || doc.docType}`,
                          })
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(doc)}
                        className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                        title="Edit document"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(doc)}
                        className="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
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
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Upload Truck Document</h2>
            {error && <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">{error}</div>}
            <form onSubmit={handleUpload} className="space-y-3">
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

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col items-center justify-center gap-1 p-3 rounded-xl border border-dashed border-slate-300 hover:border-amber-400 text-xs font-medium text-slate-700 cursor-pointer text-center">
                  <Upload className="w-4 h-4 text-amber-600" />
                  <span>{frontFile ? `Front: ${frontFile.name}` : "Front Image / PDF *"}</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setFrontFile(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                </label>
                <label className="flex flex-col items-center justify-center gap-1 p-3 rounded-xl border border-dashed border-slate-300 hover:border-amber-400 text-xs font-medium text-slate-700 cursor-pointer text-center">
                  <Upload className="w-4 h-4 text-slate-500" />
                  <span>{backFile ? `Back: ${backFile.name}` : "Back Image (Optional)"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setBackFile(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                </label>
              </div>
              <p className="text-[11px] text-slate-400">
                Picking both Front &amp; Back images automatically combines them into one single file.
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || !frontFile}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm disabled:opacity-50"
                >
                  {uploading ? "Combining & Uploading..." : "Upload Document"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Edit Truck Document</h2>
            {editError && (
              <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">{editError}</div>
            )}
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">JCB Machine *</label>
                <select
                  value={editJcbId}
                  onChange={(e) => setEditJcbId(e.target.value)}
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
                    value={editDocType}
                    onChange={(e) => setEditDocType(e.target.value)}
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
                    value={editExpiryDate}
                    onChange={(e) => setEditExpiryDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Title / Policy #
                </label>
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div>
                <div className="text-xs font-medium text-slate-700 mb-1.5">
                  Replace File (Optional)
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col items-center justify-center gap-1 p-3 rounded-xl border border-dashed border-slate-300 hover:border-amber-400 text-xs font-medium text-slate-700 cursor-pointer text-center">
                    <Upload className="w-4 h-4 text-amber-600" />
                    <span>{editFrontFile ? `Front: ${editFrontFile.name}` : "New Front File"}</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => setEditFrontFile(e.target.files?.[0] ?? null)}
                      className="hidden"
                    />
                  </label>
                  <label className="flex flex-col items-center justify-center gap-1 p-3 rounded-xl border border-dashed border-slate-300 hover:border-amber-400 text-xs font-medium text-slate-700 cursor-pointer text-center">
                    <Upload className="w-4 h-4 text-slate-500" />
                    <span>{editBackFile ? `Back: ${editBackFile.name}` : "New Back Image"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setEditBackFile(e.target.files?.[0] ?? null)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingDoc(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm disabled:opacity-50 cursor-pointer"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <MediaViewerModal media={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
