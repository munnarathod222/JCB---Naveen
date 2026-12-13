"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Upload,
  Trash2,
  FileText,
  Clock,
  Save,
  Eye,
} from "lucide-react";
import { formatCurrency, formatDate, formatHours, getExpiryStatus } from "@/lib/format";
import { compressImageFile, formatBytes } from "@/lib/compressImage";
import { MediaViewerModal, type MediaPreview } from "@/components/MediaViewerModal";

type JcbDetail = {
  id: string;
  name: string;
  registrationNumber: string;
  model: string | null;
  runningHours: number;
  status: string;
  emiAmount: number | null;
  emiDueDay: number | null;
  images: { id: string; url: string; caption: string | null; createdAt: string }[];
  documents: {
    id: string;
    docType: string;
    title: string | null;
    fileUrl: string;
    expiryDate: string | null;
    notes: string | null;
  }[];
  tripLogs: {
    id: string;
    date: string;
    workedHours: number;
    totalRevenue: number;
    paymentStatus: string;
    client: { name: string };
    employee: { name: string } | null;
  }[];
};

export default function JcbDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [jcb, setJcb] = useState<JcbDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editHours, setEditHours] = useState("");
  const [editStatus, setEditStatus] = useState("ACTIVE");
  const [editEmi, setEditEmi] = useState("");
  const [editEmiDay, setEditEmiDay] = useState("");

  const [uploadingImg, setUploadingImg] = useState(false);
  const [imgCaption, setImgCaption] = useState("");
  const [imgNote, setImgNote] = useState("");

  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docType, setDocType] = useState("RC");
  const [docTitle, setDocTitle] = useState("");
  const [docExpiry, setDocExpiry] = useState("");
  const [preview, setPreview] = useState<MediaPreview | null>(null);

  const loadJcb = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/jcbs/${id}`);
      if (res.ok) {
        const data: JcbDetail = await res.json();
        setJcb(data);
        setEditHours(String(data.runningHours));
        setEditStatus(data.status);
        setEditEmi(data.emiAmount ? String(data.emiAmount) : "");
        setEditEmiDay(data.emiDueDay ? String(data.emiDueDay) : "");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJcb();
  }, [id]);

  const handleUpdateMachine = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch(`/api/jcbs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          runningHours: Number(editHours || 0),
          status: editStatus,
          emiAmount: editEmi ? Number(editEmi) : null,
          emiDueDay: editEmiDay ? Number(editEmiDay) : null,
        }),
      });
      await loadJcb();
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setUploadingImg(true);
    setImgNote("");
    try {
      const { file, originalSize, compressedSize } = await compressImageFile(rawFile, "jcb");
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "jcbs");
      const up = await fetch("/api/upload", { method: "POST", body: fd });
      if (!up.ok) return;
      const { url } = await up.json();
      await fetch(`/api/jcbs/${id}/images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, caption: imgCaption || null }),
      });
      if (compressedSize < originalSize) {
        setImgNote(`Compressed ${formatBytes(originalSize)} → ${formatBytes(compressedSize)}`);
      }
      setImgCaption("");
      await loadJcb();
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    await fetch(`/api/jcbs/${id}/images?imageId=${imageId}`, { method: "DELETE" });
    await loadJcb();
  };

  const handleDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setUploadingDoc(true);
    try {
      const { file } = await compressImageFile(rawFile, "doc");
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "jcb-docs");
      const up = await fetch("/api/upload", { method: "POST", body: fd });
      if (!up.ok) return;
      const { url } = await up.json();
      await fetch(`/api/jcbs/${id}/documents`, {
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
      await loadJcb();
    } finally {
      setUploadingDoc(false);
      e.target.value = "";
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    await fetch(`/api/jcbs/${id}/documents?docId=${docId}`, { method: "DELETE" });
    await loadJcb();
  };

  const handleDeleteMachine = async () => {
    if (!confirm("Delete this JCB machine and all its photos/docs?")) return;
    await fetch(`/api/jcbs/${id}`, { method: "DELETE" });
    router.push("/jcbs");
  };

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Loading JCB details...</div>;
  }

  if (!jcb) {
    return (
      <div className="p-8">
        <p className="text-slate-600">JCB machine not found.</p>
        <Link href="/jcbs" className="text-amber-600 text-sm font-medium">
          Back to JCB Manager
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/jcbs"
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{jcb.name}</h1>
            <p className="text-sm text-slate-500 font-mono">
              {jcb.registrationNumber} {jcb.model ? `• ${jcb.model}` : ""}
            </p>
          </div>
        </div>
        <button
          onClick={handleDeleteMachine}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-sm font-medium"
        >
          <Trash2 className="w-4 h-4" />
          Delete JCB
        </button>
      </div>

      {/* Running Hours & Machine Settings */}
      <form
        onSubmit={handleUpdateMachine}
        className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Running Hours (hrs)
          </label>
          <input
            type="number"
            step="0.1"
            min="0"
            value={editHours}
            onChange={(e) => setEditHours(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
          <select
            value={editStatus}
            onChange={(e) => setEditStatus(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="ACTIVE">ACTIVE</option>
            <option value="MAINTENANCE">MAINTENANCE</option>
            <option value="INACTIVE">INACTIVE</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Monthly EMI (₹)
          </label>
          <input
            type="number"
            min="0"
            value={editEmi}
            onChange={(e) => setEditEmi(e.target.value)}
            placeholder="None"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            EMI Due Day (1-31)
          </label>
          <input
            type="number"
            min="1"
            max="31"
            value={editEmiDay}
            onChange={(e) => setEditEmiDay(e.target.value)}
            placeholder="Day"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Update Machine"}
        </button>
      </form>

      {/* Images & Truck Docs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Photo Gallery */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Machine Photos ({jcb.images.length})</h2>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={imgCaption}
              onChange={(e) => setImgCaption(e.target.value)}
              placeholder="Optional caption..."
              className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm cursor-pointer shrink-0">
              <Upload className="w-4 h-4" />
              {uploadingImg ? "Uploading..." : "Upload Photo"}
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
                disabled={uploadingImg}
              />
            </label>
          </div>

          {imgNote && (
            <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
              {imgNote}
            </div>
          )}

          {jcb.images.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">No photos uploaded yet.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {jcb.images.map((img) => (
                <div
                  key={img.id}
                  className="relative group rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setPreview({ url: img.url, title: img.caption || jcb.name })
                    }
                    className="block w-full text-left cursor-pointer"
                  >
                    <img
                      src={img.url}
                      alt={img.caption || jcb.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-36 object-cover"
                    />
                  </button>
                  {img.caption && (
                    <div className="px-2 py-1 text-xs text-slate-700 bg-white/90 truncate">
                      {img.caption}
                    </div>
                  )}
                  <button
                    onClick={() => handleDeleteImage(img.id)}
                    className="absolute top-2 right-2 p-1.5 rounded-md bg-red-600 text-white sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                    aria-label="Delete photo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Truck Documents */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="font-bold text-slate-900">Truck Documents ({jcb.documents.length})</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="RC">RC Book</option>
              <option value="INSURANCE">Insurance</option>
              <option value="FITNESS">Fitness</option>
              <option value="PERMIT">Permit</option>
              <option value="PUC">PUC</option>
              <option value="OTHER">Other</option>
            </select>
            <input
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Title / Policy #"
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

          <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-dashed border-slate-300 hover:border-amber-400 hover:bg-amber-50/40 text-slate-700 font-medium text-sm cursor-pointer">
            <Upload className="w-4 h-4" />
            {uploadingDoc ? "Uploading document..." : "Select File to Upload (PDF / Image)"}
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={handleDocUpload}
              className="hidden"
              disabled={uploadingDoc}
            />
          </label>

          {jcb.documents.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">No truck documents uploaded.</p>
          ) : (
            <div className="space-y-2">
              {jcb.documents.map((doc) => {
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
                            title: `${jcb.name} — ${doc.docType}`,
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
        </section>
      </div>

      {/* Recent Trip Logs */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600" />
            Recent Trip Logs
          </h2>
          <Link href="/trips" className="text-xs font-semibold text-amber-600 hover:underline">
            View all trips →
          </Link>
        </div>
        {jcb.tripLogs.length === 0 ? (
          <p className="text-sm text-slate-400">No trips logged for this machine yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Client</th>
                  <th className="py-2 pr-3">Operator</th>
                  <th className="py-2 pr-3">Hours</th>
                  <th className="py-2 pr-3">Revenue</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jcb.tripLogs.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2 pr-3">{formatDate(t.date)}</td>
                    <td className="py-2 pr-3 font-medium">{t.client.name}</td>
                    <td className="py-2 pr-3 text-slate-600">{t.employee?.name ?? "—"}</td>
                    <td className="py-2 pr-3">{formatHours(t.workedHours)}</td>
                    <td className="py-2 pr-3 font-semibold">{formatCurrency(t.totalRevenue)}</td>
                    <td className="py-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          t.paymentStatus === "PAID"
                            ? "bg-emerald-100 text-emerald-700"
                            : t.paymentStatus === "PARTIAL"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {t.paymentStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <MediaViewerModal media={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
