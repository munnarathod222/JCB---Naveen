"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Users,
  CalendarCheck,
  Banknote,
  FileWarning,
  ArrowRight,
  Phone,
  Truck,
  Camera,
} from "lucide-react";
import { formatCurrency, getExpiryStatus } from "@/lib/format";
import { compressImageFile } from "@/lib/compressImage";
import { MediaViewerModal, type MediaPreview } from "@/components/MediaViewerModal";

type EmployeeItem = {
  id: string;
  name: string;
  phone: string | null;
  photoUrl: string | null;
  role: string;
  salaryType: string;
  baseSalary: number;
  status: string;
  assignedJcb: { id: string; name: string; registrationNumber: string } | null;
  documents: { id: string; docType: string; expiryDate: string | null }[];
  _count: { tripLogs: number; attendances: number };
};

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [jcbs, setJcbs] = useState<{ id: string; name: string; registrationNumber: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    phone: "",
    photoUrl: "",
    role: "OPERATOR",
    salaryType: "MONTHLY",
    baseSalary: "",
    assignedJcbId: "",
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [preview, setPreview] = useState<MediaPreview | null>(null);

  const loadEmployees = async () => {
    setLoading(true);
    try {
      const [eRes, jRes] = await Promise.all([fetch("/api/employees"), fetch("/api/jcbs")]);
      if (eRes.ok) setEmployees(await eRes.json());
      if (jRes.ok) setJcbs(await jRes.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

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
        setForm((f) => ({ ...f, photoUrl: url }));
      }
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          phone: form.phone || null,
          photoUrl: form.photoUrl || null,
          role: form.role,
          salaryType: form.salaryType,
          baseSalary: Number(form.baseSalary || 0),
          assignedJcbId: form.assignedJcbId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add employee");
        return;
      }
      setShowAdd(false);
      setForm({
        name: "",
        phone: "",
        photoUrl: "",
        role: "OPERATOR",
        salaryType: "MONTHLY",
        baseSalary: "",
        assignedJcbId: "",
      });
      await loadEmployees();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Employee Manager</h1>
          <p className="text-sm text-slate-500">
            Manage operators &amp; staff, employee documents, daily attendance, and payroll.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/employees/attendance"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-medium text-sm"
          >
            <CalendarCheck className="w-4 h-4 text-amber-600" />
            Attendance
          </Link>
          <Link
            href="/employees/payroll"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-medium text-sm"
          >
            <Banknote className="w-4 h-4 text-emerald-600" />
            Payroll
          </Link>
          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Employee
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : employees.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <Users className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="font-semibold text-slate-800">No employees added yet</h2>
          <p className="text-sm text-slate-500 mt-1">
            Add drivers, operators, and helpers to track attendance, docs, and payroll.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {employees.map((emp) => {
            const docAlerts = emp.documents.filter((d) => {
              const s = getExpiryStatus(d.expiryDate);
              return s.tone === "expired" || s.tone === "warning";
            });

            return (
              <Link
                key={emp.id}
                href={`/employees/${emp.id}`}
                className="group bg-white border border-slate-200 rounded-xl p-5 hover:border-amber-400 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    {emp.photoUrl ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setPreview({ url: emp.photoUrl!, title: emp.name });
                        }}
                        className="shrink-0 rounded-full hover:ring-2 hover:ring-amber-400 transition-all cursor-pointer"
                        title="View / Download Photo"
                      >
                        <img
                          src={emp.photoUrl}
                          alt={emp.name}
                          loading="lazy"
                          className="w-12 h-12 rounded-full object-cover border border-slate-200"
                        />
                      </button>
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-800 font-bold text-sm flex items-center justify-center shrink-0">
                        {emp.name
                          .split(" ")
                          .map((p) => p[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-900 group-hover:text-amber-600">
                          {emp.name}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            emp.status === "ACTIVE"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {emp.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{emp.role}</p>
                      {emp.phone && (
                        <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {emp.phone}
                        </p>
                      )}
                      {emp.assignedJcb && (
                        <p className="text-xs text-amber-700 font-medium mt-1 flex items-center gap-1">
                          <Truck className="w-3 h-3" /> {emp.assignedJcb.name}
                        </p>
                      )}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 shrink-0" />
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-400">{emp.salaryType}: </span>
                    <strong className="text-slate-900">{formatCurrency(emp.baseSalary)}</strong>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">{emp.documents.length} docs</span>
                    {docAlerts.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                        <FileWarning className="w-3.5 h-3.5" />
                        {docAlerts.length}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Add Employee</h2>
            {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="flex items-center gap-3">
                {form.photoUrl ? (
                  <img
                    src={form.photoUrl}
                    alt="Preview"
                    className="w-12 h-12 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                    <Camera className="w-5 h-5" />
                  </div>
                )}
                <label className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                  {uploadingPhoto ? "Uploading..." : form.photoUrl ? "Change Photo" : "Add Contact Photo"}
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
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Ramesh Kumar"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="9876543210"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="OPERATOR">OPERATOR (Driver)</option>
                    <option value="HELPER">HELPER</option>
                    <option value="MANAGER">MANAGER</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Salary Type
                  </label>
                  <select
                    value={form.salaryType}
                    onChange={(e) => setForm({ ...form, salaryType: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="MONTHLY">MONTHLY</option>
                    <option value="DAILY">DAILY</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Base Salary (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={form.baseSalary}
                    onChange={(e) => setForm({ ...form, baseSalary: e.target.value })}
                    placeholder="e.g. 18000"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Assign to JCB (Optional)
                </label>
                <select
                  value={form.assignedJcbId}
                  onChange={(e) => setForm({ ...form, assignedJcbId: e.target.value })}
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
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Employee"}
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
