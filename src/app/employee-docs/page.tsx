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
} from "lucide-react";
import { formatDate, getExpiryStatus } from "@/lib/format";
import {
  compressImageFile,
  combineFrontBackImages,
  formatBytes,
} from "@/lib/compressImage";
import { MediaViewerModal, type MediaPreview } from "@/components/MediaViewerModal";

type EmpDoc = {
  id: string;
  employeeId: string;
  docType: string;
  title: string | null;
  fileUrl: string;
  expiryDate: string | null;
  employee: { id: string; name: string; role: string };
};

type EmpOpt = { id: string; name: string; role: string; photoUrl?: string | null };

export default function EmployeeDocsPage() {
  const [docs, setDocs] = useState<EmpDoc[]>([]);
  const [employees, setEmployees] = useState<EmpOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState("");
  const [preview, setPreview] = useState<MediaPreview | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [employeeId, setEmployeeId] = useState("");
  const [docType, setDocType] = useState("DRIVING_LICENSE");
  const [title, setTitle] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dRes, eRes] = await Promise.all([
        fetch("/api/employee-docs"),
        fetch("/api/employees"),
      ]);
      if (dRes.ok) setDocs(await dRes.json());
      if (eRes.ok) {
        const eData = await eRes.json();
        setEmployees(eData);
        if (!employeeId && eData[0]) setEmployeeId(eData[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openUploadModal = (preselectEmpId?: string) => {
    if (preselectEmpId) setEmployeeId(preselectEmpId);
    else if (activeFolderId) setEmployeeId(activeFolderId);
    setFrontFile(null);
    setBackFile(null);
    setError("");
    setShowAdd(true);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!frontFile || !employeeId) {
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
      const up = await fetch("/api/upload", { method: "POST", body: fd });
      const upData = await up.json();
      if (!up.ok) {
        setError(upData.error || "Upload failed");
        return;
      }

      const res = await fetch(`/api/employees/${employeeId}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docType,
          title: title || (backFile ? `${docType.replace("_", " ")} (Front & Back)` : null),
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

  const handleDelete = async (doc: EmpDoc) => {
    if (!confirm(`Delete ${doc.docType} for ${doc.employee.name}?`)) return;
    await fetch(`/api/employees/${doc.employeeId}/documents?docId=${doc.id}`, {
      method: "DELETE",
    });
    await loadAll();
  };

  const activeEmp = employees.find((e) => e.id === activeFolderId) || null;
  const folderDocs = docs.filter((d) => {
    if (d.employeeId !== activeFolderId) return false;
    if (filterType && d.docType !== filterType) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Employee Docs</h1>
          <p className="text-sm text-slate-500">
            Organized by employee folder — supports Front &amp; Back combined uploads.
          </p>
        </div>
        <button
          onClick={() => openUploadModal()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Upload Employee Doc
        </button>
      </div>

      {note && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
          {note}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-sm text-slate-500">Loading employee folders...</div>
      ) : !activeFolderId ? (
        employees.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
            <Folder className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <p className="text-sm text-slate-500">No employees added yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
            {employees.map((emp) => {
              const empDocs = docs.filter((d) => d.employeeId === emp.id);
              const alertCount = empDocs.filter((d) => {
                const st = getExpiryStatus(d.expiryDate);
                return st.tone === "expired" || st.tone === "warning";
              }).length;

              return (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => {
                    setActiveFolderId(emp.id);
                    setFilterType("");
                  }}
                  className="group text-left bg-white border border-slate-200 hover:border-amber-400 hover:shadow-md rounded-xl p-3 sm:p-4 transition-all cursor-pointer flex flex-col justify-between space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    {emp.photoUrl ? (
                      <img
                        src={emp.photoUrl}
                        alt={emp.name}
                        className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-amber-50 text-amber-500 group-hover:bg-amber-400 group-hover:text-slate-950 flex items-center justify-center transition-colors shrink-0">
                        <Folder className="w-4 h-4 sm:w-5 sm:h-5" />
                      </div>
                    )}
                    {alertCount > 0 && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-100 text-red-700">
                        <AlertTriangle className="w-2.5 h-2.5" />
                        {alertCount}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <h2 className="font-bold text-slate-900 text-xs sm:text-sm group-hover:text-amber-700 truncate">
                      {emp.name}
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">{emp.role}</p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      <strong className="text-slate-800">{empDocs.length}</strong> doc
                      {empDocs.length === 1 ? "" : "s"}
                    </span>
                    <span className="font-semibold text-amber-700 group-hover:underline">
                      Open →
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : (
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
                  <div className="font-bold text-slate-900 text-sm">{activeEmp?.name}</div>
                  <div className="text-xs text-slate-500">{activeEmp?.role}</div>
                </div>
              </div>
            </div>

            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50"
            >
              <option value="">All Document Types</option>
              <option value="DRIVING_LICENSE">Driving License</option>
              <option value="AADHAAR">Aadhaar Card</option>
              <option value="PAN">PAN Card</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          {folderDocs.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <FileText className="w-10 h-10 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-500">No documents in this folder yet.</p>
              <button
                type="button"
                onClick={() => openUploadModal(activeFolderId)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Upload to {activeEmp?.name}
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
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-800">
                          {doc.docType.replace("_", " ")}
                        </span>
                        <div className="font-bold text-slate-900 mt-2 text-sm">
                          {doc.title || `${doc.docType.replace("_", " ")} Document`}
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
                      Expiry Date:{" "}
                      <strong className="text-slate-700">{formatDate(doc.expiryDate)}</strong>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() =>
                          setPreview({
                            url: doc.fileUrl,
                            title: `${doc.employee.name} — ${doc.docType}`,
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
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Upload Employee Document</h2>
            {error && <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">{error}</div>}
            <form onSubmit={handleUploadSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Employee *</label>
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.role})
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
                    <option value="DRIVING_LICENSE">Driving License</option>
                    <option value="AADHAAR">Aadhaar Card</option>
                    <option value="PAN">PAN Card</option>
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
                  Document # / Note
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

      <MediaViewerModal media={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
