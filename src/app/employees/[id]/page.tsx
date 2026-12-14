"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Upload, Trash2, FileText, Eye, Save, Camera } from "lucide-react";
import { formatCurrency, formatDate, getExpiryStatus } from "@/lib/format";
import { compressImageFile } from "@/lib/compressImage";
import { MediaViewerModal, type MediaPreview } from "@/components/MediaViewerModal";

type EmployeeDetail = {
  id: string;
  name: string;
  phone: string | null;
  photoUrl: string | null;
  role: string;
  salaryType: string;
  baseSalary: number;
  status: string;
  assignedJcbId: string | null;
  documents: {
    id: string;
    docType: string;
    title: string | null;
    fileUrl: string;
    expiryDate: string | null;
  }[];
  payrolls: {
    id: string;
    month: string;
    netPayable: number;
    status: string;
  }[];
};

export default function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [emp, setEmp] = useState<EmployeeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [role, setRole] = useState("OPERATOR");
  const [salaryType, setSalaryType] = useState("MONTHLY");
  const [baseSalary, setBaseSalary] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [assignedJcbId, setAssignedJcbId] = useState("");
  const [jcbs, setJcbs] = useState<{ id: string; name: string; registrationNumber: string }[]>([]);

  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docType, setDocType] = useState("DRIVING_LICENSE");
  const [docTitle, setDocTitle] = useState("");
  const [docExpiry, setDocExpiry] = useState("");
  const [preview, setPreview] = useState<MediaPreview | null>(null);

  const loadEmployee = async () => {
    setLoading(true);
    try {
      const [res, jRes] = await Promise.all([
        fetch(`/api/employees/${id}`),
        fetch("/api/jcbs"),
      ]);
      if (jRes.ok) setJcbs(await jRes.json());
      if (res.ok) {
        const data: EmployeeDetail = await res.json();
        setEmp(data);
        setRole(data.role);
        setSalaryType(data.salaryType);
        setBaseSalary(String(data.baseSalary));
        setStatus(data.status);
        setAssignedJcbId(data.assignedJcbId ?? "");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployee();
  }, [id]);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.files?.[0];
    if (!raw) return;
    setUploadingPhoto(true);
    try {
      const { file } = await compressImageFile(raw, "doc");
      const fd = new FormData();
      fd.append("file", file);
      const up = await fetch("/api/upload", { method: "POST", body: fd });
      if (up.ok) {
        const { url } = await up.json();
        await fetch(`/api/employees/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ photoUrl: url }),
        });
        await loadEmployee();
      }
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch(`/api/employees/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          salaryType,
          baseSalary: Number(baseSalary || 0),
          status,
          assignedJcbId: assignedJcbId || null,
        }),
      });
      await loadEmployee();
    } finally {
      setSaving(false);
    }
  };

  const handleDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setUploadingDoc(true);
    try {
      const { file } = await compressImageFile(rawFile, "doc");
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "employee-docs");
      const up = await fetch("/api/upload", { method: "POST", body: fd });
      if (!up.ok) return;
      const { url } = await up.json();
      await fetch(`/api/employees/${id}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docType,
          title: docTitle || null,
          fileUrl: url,
          expiryDate: docExpiry || null,
        }),
      });
      setDocTitle("");
      setDocExpiry("");
      await loadEmployee();
    } finally {
      setUploadingDoc(false);
      e.target.value = "";
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    await fetch(`/api/employees/${id}/documents?docId=${docId}`, { method: "DELETE" });
    await loadEmployee();
  };

  const handleDelete = async () => {
    if (!confirm("Delete this employee?")) return;
    await fetch(`/api/employees/${id}`, { method: "DELETE" });
    router.push("/employees");
  };

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading employee...</div>;
  if (!emp) return <div className="p-8 text-sm text-slate-500">Employee not found.</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/employees" className="p-2 rounded-lg border border-slate-200 bg-white">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="relative">
            {emp.photoUrl ? (
              <button
                type="button"
                onClick={() => setPreview({ url: emp.photoUrl!, title: emp.name })}
                className="block rounded-full hover:ring-2 hover:ring-amber-500 transition-all cursor-pointer"
                title="View / Download Photo"
              >
                <img
                  src={emp.photoUrl}
                  alt={emp.name}
                  className="w-14 h-14 rounded-full object-cover border-2 border-amber-400"
                />
              </button>
            ) : (
              <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-800 font-bold text-lg flex items-center justify-center border-2 border-amber-300">
                {emp.name
                  .split(" ")
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
            )}
            <label
              className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-slate-900 hover:bg-slate-700 text-white flex items-center justify-center shadow cursor-pointer"
              title="Change contact photo"
            >
              <Camera className="w-3 h-3" />
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
                disabled={uploadingPhoto}
              />
            </label>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{emp.name}</h1>
            <p className="text-sm text-slate-500">
              {emp.phone || "No phone"} {uploadingPhoto ? "• Uploading photo..." : ""}
            </p>
          </div>
        </div>
        <button
          onClick={handleDelete}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-sm font-medium"
        >
          <Trash2 className="w-4 h-4" />
          Delete
        </button>
      </div>

      <form
        onSubmit={handleUpdate}
        className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Role</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="OPERATOR">OPERATOR</option>
            <option value="HELPER">HELPER</option>
            <option value="MANAGER">MANAGER</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Salary Type</label>
          <select
            value={salaryType}
            onChange={(e) => setSalaryType(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="MONTHLY">MONTHLY</option>
            <option value="DAILY">DAILY</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Base Salary (₹)</label>
          <input
            type="number"
            min="0"
            value={baseSalary}
            onChange={(e) => setBaseSalary(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="ACTIVE">ACTIVE</option>
            <option value="INACTIVE">INACTIVE</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Assigned JCB</label>
          <select
            value={assignedJcbId}
            onChange={(e) => setAssignedJcbId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="">Not assigned</option>
            {jcbs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name} ({j.registrationNumber})
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Update"}
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="font-bold text-slate-900">Employee Documents ({emp.documents.length})</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="DRIVING_LICENSE">Driving License</option>
              <option value="AADHAAR">Aadhaar Card</option>
              <option value="PAN">PAN Card</option>
              <option value="OTHER">Other</option>
            </select>
            <input
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Doc # / Note"
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="date"
              value={docExpiry}
              onChange={(e) => setDocExpiry(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              title="Expiry Date"
            />
          </div>

          <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-dashed border-slate-300 hover:border-amber-400 text-slate-700 font-medium text-sm cursor-pointer">
            <Upload className="w-4 h-4" />
            {uploadingDoc ? "Uploading..." : "Upload Document (PDF / Image)"}
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={handleDocUpload}
              className="hidden"
              disabled={uploadingDoc}
            />
          </label>

          {emp.documents.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-4">No documents uploaded.</p>
          ) : (
            <div className="space-y-2">
              {emp.documents.map((doc) => {
                const exp = getExpiryStatus(doc.expiryDate);
                return (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-slate-50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-800 truncate">
                          {doc.docType} {doc.title ? `— ${doc.title}` : ""}
                        </div>
                        <div className="text-xs text-slate-500">
                          Expiry: {formatDate(doc.expiryDate)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {exp.tone !== "none" && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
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
                      <button
                        type="button"
                        onClick={() =>
                          setPreview({
                            url: doc.fileUrl,
                            title: `${emp.name} — ${doc.docType}`,
                          })
                        }
                        className="p-1.5 text-amber-700 hover:text-amber-900"
                        title="View document"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteDoc(doc.id)}
                        className="p-1.5 text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="font-bold text-slate-900">Recent Payroll History</h2>
          {emp.payrolls.length === 0 ? (
            <p className="text-sm text-slate-400">No payroll records yet.</p>
          ) : (
            <div className="space-y-2">
              {emp.payrolls.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-slate-200"
                >
                  <div className="font-medium text-sm">{p.month}</div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-sm">{formatCurrency(p.netPayable)}</span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                      {p.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <MediaViewerModal media={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
