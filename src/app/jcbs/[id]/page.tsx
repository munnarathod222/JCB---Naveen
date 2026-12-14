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
  Wrench,
} from "lucide-react";
import { formatCurrency, formatDate, formatHours, getExpiryStatus } from "@/lib/format";
import { compressImageFile, formatBytes } from "@/lib/compressImage";
import { MediaViewerModal, type MediaPreview } from "@/components/MediaViewerModal";
import { evaluateJcbServices, type ServiceInterval } from "@/lib/serviceAlerts";

type JcbDetail = {
  id: string;
  name: string;
  registrationNumber: string;
  model: string | null;
  runningHours: number;
  status: string;
  emiAmount: number | null;
  emiDueDay: number | null;
  driverMonthlySalary: number;
  monthlyInsuranceReserve: number;
  defaultHourlyRate: number;
  avgFuelBurnLph: number;
  workingDaysPerMonth: number;
  assignedEmployees?: {
    id: string;
    name: string;
    role: string;
    baseSalary: number;
  }[];
  currentMonthStats?: {
    revenue: number;
    workedHours: number;
    dieselCost: number;
    maintenanceCost: number;
    emiPaid: number;
    linkedDriverSalary: number;
  };
  lastService250Hrs: number;
  lastService500Hrs: number;
  lastService1000Hrs: number;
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
  const [editSalary, setEditSalary] = useState("0");
  const [editInsurance, setEditInsurance] = useState("0");
  const [editRate, setEditRate] = useState("1200");
  const [editFuelBurn, setEditFuelBurn] = useState("4.5");
  const [editWorkingDays, setEditWorkingDays] = useState("26");

  const [uploadingImg, setUploadingImg] = useState(false);
  const [imgCaption, setImgCaption] = useState("");
  const [imgNote, setImgNote] = useState("");

  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docType, setDocType] = useState("RC");
  const [docTitle, setDocTitle] = useState("");
  const [docExpiry, setDocExpiry] = useState("");
  const [preview, setPreview] = useState<MediaPreview | null>(null);
  const [servicingInterval, setServicingInterval] = useState<ServiceInterval | null>(null);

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
        const linkedSal = data.currentMonthStats?.linkedDriverSalary ?? 0;
        setEditSalary(String(linkedSal > 0 ? linkedSal : data.driverMonthlySalary ?? 0));
        setEditInsurance(String(data.monthlyInsuranceReserve ?? 0));
        setEditRate(String(data.defaultHourlyRate ?? 1200));
        setEditFuelBurn(String(data.avgFuelBurnLph ?? 4.5));
        setEditWorkingDays(String(data.workingDaysPerMonth ?? 26));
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
          driverMonthlySalary: Number(editSalary || 0),
          monthlyInsuranceReserve: Number(editInsurance || 0),
          defaultHourlyRate: Number(editRate || 1200),
          avgFuelBurnLph: Number(editFuelBurn || 4.5),
          workingDaysPerMonth: Number(editWorkingDays || 26),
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

  const handleMarkServiced = async (interval: ServiceInterval) => {
    const costStr = prompt(
      `Mark ${interval} hr service completed at ${jcb?.runningHours ?? 0} hrs?\nEnter maintenance cost (₹) or leave 0:`,
      "0"
    );
    if (costStr === null) return;
    setServicingInterval(interval);
    try {
      await fetch(`/api/jcbs/${id}/service`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interval, cost: Number(costStr || 0) }),
      });
      await loadJcb();
    } finally {
      setServicingInterval(null);
    }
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

      {/* Running Hours, Fixed Cost & Breakeven Presets */}
      <form
        onSubmit={handleUpdateMachine}
        className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-bold text-slate-900">Machine Settings &amp; Breakeven Presets</h2>
            <p className="text-xs text-slate-500">
              Linked directly to ROI &amp; Breakeven calculations.
              {jcb.assignedEmployees && jcb.assignedEmployees.length > 0 && (
                <span className="ml-1 text-emerald-700 font-semibold">
                  Assigned Driver: {jcb.assignedEmployees.map((e) => e.name).join(", ")}
                </span>
              )}
            </p>
          </div>
          <Link href="/analytics" className="text-xs font-semibold text-amber-700 hover:underline">
            Open ROI &amp; Breakeven →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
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
              placeholder="0"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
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
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Operator Salary (₹/mo)
            </label>
            <input
              type="number"
              min="0"
              value={editSalary}
              onChange={(e) => setEditSalary(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Insurance Reserve (₹/mo)
            </label>
            <input
              type="number"
              min="0"
              value={editInsurance}
              onChange={(e) => setEditInsurance(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Avg Fuel Burn (L/hr)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={editFuelBurn}
              onChange={(e) => setEditFuelBurn(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Default Rate (₹/hr)
            </label>
            <input
              type="number"
              min="0"
              value={editRate}
              onChange={(e) => setEditRate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-100">
          {jcb.currentMonthStats && (
            <div className="flex flex-wrap gap-4 text-xs text-slate-600">
              <span>
                This Month Revenue:{" "}
                <strong className="text-emerald-700">
                  {formatCurrency(jcb.currentMonthStats.revenue)}
                </strong>
              </span>
              <span>
                Diesel:{" "}
                <strong className="text-slate-900">
                  {formatCurrency(jcb.currentMonthStats.dieselCost)}
                </strong>
              </span>
              <span>
                Maintenance:{" "}
                <strong className="text-slate-900">
                  {formatCurrency(jcb.currentMonthStats.maintenanceCost)}
                </strong>
              </span>
            </div>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer shrink-0"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Machine Presets"}
          </button>
        </div>
      </form>

      {/* HMR Service Triggers (250 / 500 / 1000 hrs) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Wrench className="w-4 h-4 text-amber-600" />
            HMR Service Intervals (Cumulative: {formatHours(jcb.runningHours)})
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {evaluateJcbServices(jcb).map((svc) => {
            const pct = Math.min(100, Math.round((svc.hoursSince / svc.interval) * 100));
            return (
              <div
                key={svc.interval}
                className={`p-4 rounded-xl border space-y-2.5 ${
                  svc.status === "OVERDUE"
                    ? "bg-red-50/70 border-red-200"
                    : svc.status === "DUE_SOON"
                    ? "bg-amber-50/70 border-amber-200"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-slate-900">
                    {svc.interval} hr — {svc.title}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      svc.status === "OVERDUE"
                        ? "bg-red-100 text-red-700"
                        : svc.status === "DUE_SOON"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {svc.status === "OVERDUE"
                      ? `Overdue by ${Math.abs(svc.hoursRemaining)}h`
                      : `${svc.hoursRemaining}h left`}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      svc.status === "OVERDUE"
                        ? "bg-red-500"
                        : svc.status === "DUE_SOON"
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {svc.hoursSince} / {svc.interval} hrs used
                  </span>
                  <button
                    type="button"
                    disabled={servicingInterval === svc.interval}
                    onClick={() => handleMarkServiced(svc.interval)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs disabled:opacity-50"
                  >
                    {servicingInterval === svc.interval ? "Saving..." : "Mark Serviced"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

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
          <>
            {/* Mobile Cards */}
            <div className="md:hidden space-y-2.5">
              {jcb.tripLogs.map((t) => (
                <div
                  key={t.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{t.client.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        t.paymentStatus === "PAID"
                          ? "bg-emerald-100 text-emerald-700"
                          : t.paymentStatus === "PARTIAL"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {t.paymentStatus}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>
                      {formatDate(t.date)} • {t.employee?.name ?? "No driver"}
                    </span>
                    <span className="font-bold text-slate-900">
                      {formatHours(t.workedHours)} • {formatCurrency(t.totalRevenue)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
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
          </>
        )}
      </section>

      <MediaViewerModal media={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
