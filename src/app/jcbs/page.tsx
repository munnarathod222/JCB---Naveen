"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Truck, Clock, FileWarning, Image as ImageIcon, ArrowRight } from "lucide-react";
import { formatCurrency, formatHours, getExpiryStatus } from "@/lib/format";

type JcbItem = {
  id: string;
  name: string;
  registrationNumber: string;
  model: string | null;
  runningHours: number;
  status: string;
  emiAmount: number | null;
  emiDueDay: number | null;
  images: { id: string; url: string }[];
  documents: { id: string; docType: string; expiryDate: string | null }[];
  _count: { tripLogs: number; expenses: number; images?: number };
};

export default function JcbManagerPage() {
  const [jcbs, setJcbs] = useState<JcbItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    registrationNumber: "",
    model: "",
    runningHours: "0",
    status: "ACTIVE",
    emiAmount: "",
    emiDueDay: "",
  });

  const loadJcbs = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/jcbs");
      if (res.ok) {
        setJcbs(await res.json());
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJcbs();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/jcbs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          registrationNumber: form.registrationNumber,
          model: form.model || null,
          runningHours: Number(form.runningHours || 0),
          status: form.status,
          emiAmount: form.emiAmount ? Number(form.emiAmount) : null,
          emiDueDay: form.emiDueDay ? Number(form.emiDueDay) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add JCB");
        return;
      }
      setShowAdd(false);
      setForm({
        name: "",
        registrationNumber: "",
        model: "",
        runningHours: "0",
        status: "ACTIVE",
        emiAmount: "",
        emiDueDay: "",
      });
      await loadJcbs();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">JCB Manager</h1>
          <p className="text-sm text-slate-500">
            Manage machines, photos, running hours, truck documents, and EMI details.
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add JCB Machine
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : jcbs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <Truck className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="font-semibold text-slate-800">No JCB machines yet</h2>
          <p className="text-sm text-slate-500 mt-1">
            Add your first JCB to start tracking hours, images, and documents.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {jcbs.map((jcb) => {
            const docAlerts = jcb.documents.filter((d) => {
              const s = getExpiryStatus(d.expiryDate);
              return s.tone === "expired" || s.tone === "warning";
            });
            const thumb = jcb.images[0]?.url;

            return (
              <Link
                key={jcb.id}
                href={`/jcbs/${jcb.id}`}
                className="group bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-amber-400 hover:shadow-md transition-all flex flex-col"
              >
                <div className="h-40 bg-slate-100 relative overflow-hidden flex items-center justify-center">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={jcb.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="flex flex-col items-center text-slate-400">
                      <Truck className="w-10 h-10 mb-1" />
                      <span className="text-xs">No photo</span>
                    </div>
                  )}
                  <span
                    className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      jcb.status === "ACTIVE"
                        ? "bg-emerald-100 text-emerald-800"
                        : jcb.status === "MAINTENANCE"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {jcb.status}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-slate-900 group-hover:text-amber-600 transition-colors">
                          {jcb.name}
                        </h3>
                        <p className="text-xs font-mono text-slate-500">
                          {jcb.registrationNumber} {jcb.model ? `• ${jcb.model}` : ""}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 shrink-0 mt-1" />
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-slate-50 rounded-lg p-2 flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        <div>
                          <div className="text-slate-400">Running</div>
                          <div className="font-semibold text-slate-800">
                            {formatHours(jcb.runningHours)}
                          </div>
                        </div>
                      </div>
                      <div className="bg-slate-50 rounded-lg p-2 flex items-center gap-2">
                        <ImageIcon className="w-3.5 h-3.5 text-slate-500" />
                        <div>
                          <div className="text-slate-400">Photos / Docs</div>
                          <div className="font-semibold text-slate-800">
                            {jcb._count.images ?? jcb.images.length} / {jcb.documents.length}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    {jcb.emiAmount ? (
                      <span className="text-slate-600">
                        EMI: <strong className="text-slate-900">{formatCurrency(jcb.emiAmount)}</strong>
                        {jcb.emiDueDay ? ` (Day ${jcb.emiDueDay})` : ""}
                      </span>
                    ) : (
                      <span className="text-slate-400">No EMI configured</span>
                    )}

                    {docAlerts.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                        <FileWarning className="w-3.5 h-3.5" />
                        {docAlerts.length} doc alert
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
            <h2 className="text-lg font-bold text-slate-900">Add New JCB Machine</h2>
            {error && (
              <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>
            )}
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Machine Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. JCB 3DX Super #1"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Registration / Serial *
                  </label>
                  <input
                    required
                    value={form.registrationNumber}
                    onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                    placeholder="MH-12-AB-1234"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Model</label>
                  <input
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    placeholder="3DX EcoXpert"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Running Hours
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={form.runningHours}
                    onChange={(e) => setForm({ ...form, runningHours: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="MAINTENANCE">MAINTENANCE</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Monthly EMI (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.emiAmount}
                    onChange={(e) => setForm({ ...form, emiAmount: e.target.value })}
                    placeholder="Optional"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    EMI Due Day (1-31)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={form.emiDueDay}
                    onChange={(e) => setForm({ ...form, emiDueDay: e.target.value })}
                    placeholder="e.g. 5"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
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
                  {saving ? "Saving..." : "Save JCB"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
