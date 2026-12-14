"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Calculator, UserPlus, Trash2, AlertCircle, Pencil } from "lucide-react";
import { formatCurrency, formatDate, formatHours, toInputDate } from "@/lib/format";

type JcbOpt = { id: string; name: string; registrationNumber: string };
type EmpOpt = { id: string; name: string; assignedJcbId?: string | null };
type ClientOpt = {
  id: string;
  name: string;
  phone: string | null;
  creditLimit?: number;
  advanceBalance?: number;
  balanceDue?: number;
  maxOverdueDays?: number;
};

type TripItem = {
  id: string;
  date: string;
  workLocation: string | null;
  workedHours: number;
  ratePerHour: number;
  totalRevenue: number;
  driverBhatta: number;
  brokerName?: string | null;
  brokerCommission?: number;
  paymentStatus: string;
  paidAmount: number;
  dueDate: string | null;
  notes: string | null;
  jcb: { id: string; name: string };
  employee: { id: string; name: string } | null;
  client: { id: string; name: string };
};

export default function TripLogsPage() {
  const [trips, setTrips] = useState<TripItem[]>([]);
  const [jcbs, setJcbs] = useState<JcbOpt[]>([]);
  const [employees, setEmployees] = useState<EmpOpt[]>([]);
  const [clients, setClients] = useState<ClientOpt[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterStatus, setFilterStatus] = useState("");
  const [showAddTrip, setShowAddTrip] = useState(false);
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [showAddClient, setShowAddClient] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    jcbId: "",
    employeeId: "",
    clientId: "",
    date: new Date().toISOString().split("T")[0],
    workLocation: "",
    startReading: "",
    endReading: "",
    workedHours: "",
    ratePerHour: "1200",
    driverBhatta: "0",
    brokerName: "",
    brokerCommission: "0",
    paymentStatus: "DUE",
    paidAmount: "0",
    dueDate: "",
    notes: "",
  });

  const [newClient, setNewClient] = useState({
    name: "",
    companyName: "",
    phone: "",
    address: "",
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [tRes, jRes, eRes, cRes, sRes] = await Promise.all([
        fetch(`/api/trips${filterStatus ? `?status=${filterStatus}` : ""}`),
        fetch("/api/jcbs"),
        fetch("/api/employees"),
        fetch("/api/clients"),
        fetch("/api/settings"),
      ]);
      if (tRes.ok) setTrips(await tRes.json());
      if (sRes.ok) {
        const sData = await sRes.json();
        if (sData?.settings?.defaultHourlyRate) {
          setForm((f) => ({ ...f, ratePerHour: String(sData.settings.defaultHourlyRate) }));
        }
      }
      if (jRes.ok) {
        const jData = await jRes.json();
        setJcbs(jData);
        if (!form.jcbId && jData[0]) setForm((f) => ({ ...f, jcbId: jData[0].id }));
      }
      if (eRes.ok) setEmployees(await eRes.json());
      if (cRes.ok) {
        const cData = await cRes.json();
        setClients(cData);
        if (!form.clientId && cData[0]) setForm((f) => ({ ...f, clientId: cData[0].id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [filterStatus]);

  const handleReadingChange = (startStr: string, endStr: string) => {
    const start = Number(startStr);
    const end = Number(endStr);
    let worked = form.workedHours;
    if (startStr !== "" && endStr !== "" && !Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
      worked = (end - start).toFixed(1);
    }
    setForm((f) => ({
      ...f,
      startReading: startStr,
      endReading: endStr,
      workedHours: worked,
    }));
  };

  const selectedClient = clients.find((c) => c.id === form.clientId) || null;
  const creditExceeded =
    selectedClient &&
    (selectedClient.balanceDue ?? 0) >= (selectedClient.creditLimit ?? 50000);
  const overdueHold =
    selectedClient && (selectedClient.maxOverdueDays ?? 0) > 15;

  const handleJcbChange = (newJcbId: string) => {
    const assignedEmp = employees.find((emp) => emp.assignedJcbId === newJcbId);
    setForm((f) => ({
      ...f,
      jcbId: newJcbId,
      employeeId: assignedEmp ? assignedEmp.id : f.employeeId,
    }));
  };
  const calculatedRevenue =
    Math.round(Number(form.workedHours || 0) * Number(form.ratePerHour || 0) * 100) / 100;

  const openEditTrip = (t: TripItem) => {
    setEditingTripId(t.id);
    setError("");
    setForm({
      jcbId: t.jcb.id,
      employeeId: t.employee?.id ?? "",
      clientId: t.client.id,
      date: toInputDate(t.date),
      workLocation: t.workLocation ?? "",
      startReading: "",
      endReading: "",
      workedHours: String(t.workedHours),
      ratePerHour: String(t.ratePerHour),
      driverBhatta: String(t.driverBhatta),
      brokerName: t.brokerName ?? "",
      brokerCommission: String(t.brokerCommission ?? 0),
      paymentStatus: t.paymentStatus,
      paidAmount: String(t.paidAmount),
      dueDate: toInputDate(t.dueDate),
      notes: t.notes ?? "",
    });
    setShowAddTrip(true);
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const url = editingTripId ? `/api/trips/${editingTripId}` : "/api/trips";
      const method = editingTripId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          employeeId: form.employeeId || null,
          startReading: form.startReading ? Number(form.startReading) : null,
          endReading: form.endReading ? Number(form.endReading) : null,
          workedHours: Number(form.workedHours),
          ratePerHour: Number(form.ratePerHour),
          driverBhatta: Number(form.driverBhatta || 0),
          brokerName: form.brokerName || null,
          brokerCommission: Number(form.brokerCommission || 0),
          paidAmount: Number(form.paidAmount || 0),
          dueDate: form.dueDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save trip");
        return;
      }
      setShowAddTrip(false);
      setEditingTripId(null);
      setForm((f) => ({
        ...f,
        workLocation: "",
        startReading: "",
        endReading: "",
        workedHours: "",
        driverBhatta: "0",
        brokerName: "",
        brokerCommission: "0",
        paymentStatus: "DUE",
        paidAmount: "0",
        dueDate: "",
        notes: "",
      }));
      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newClient),
    });
    if (res.ok) {
      const created = await res.json();
      setClients((prev) => [...prev, created]);
      setForm((f) => ({ ...f, clientId: created.id }));
      setShowAddClient(false);
      setNewClient({ name: "", companyName: "", phone: "", address: "" });
    }
  };

  const handleDeleteTrip = async (id: string) => {
    if (!confirm("Delete this trip log? JCB running hours will be adjusted.")) return;
    await fetch(`/api/trips/${id}`, { method: "DELETE" });
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Trip Logs &amp; Revenue</h1>
          <p className="text-sm text-slate-500">
            Log working hours, calculate machine revenue, select or add clients, and track payment status.
          </p>
        </div>
        <button
          onClick={() => {
            setEditingTripId(null);
            setShowAddTrip(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Log Trip
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {["", "DUE", "PARTIAL", "PAID"].map((st) => (
          <button
            key={st || "ALL"}
            onClick={() => setFilterStatus(st)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              filterStatus === st
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {st === "" ? "All Trips" : st}
          </button>
        ))}
      </div>

      {/* Trip List: Mobile Cards + Desktop Table */}
      <div className="space-y-3">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500">
            Loading trip logs...
          </div>
        ) : trips.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500 text-center">
            No trip logs found.
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {trips.map((t) => {
                const due = Math.max(0, t.totalRevenue - t.paidAmount);
                return (
                  <div
                    key={t.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/clients/${t.client.id}`}
                          className="font-bold text-slate-900 hover:text-amber-600"
                        >
                          {t.client.name}
                        </Link>
                        <div className="text-xs text-slate-500">
                          {t.jcb.name} • {t.employee?.name ?? "No driver"}
                          {t.workLocation ? ` • ${t.workLocation}` : ""}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                          t.paymentStatus === "PAID"
                            ? "bg-emerald-100 text-emerald-700"
                            : t.paymentStatus === "PARTIAL"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {t.paymentStatus === "DUE" && <AlertCircle className="w-3 h-3" />}
                        {t.paymentStatus}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-2.5 text-xs">
                      <div>
                        <div className="text-slate-400">Hours × Rate</div>
                        <div className="font-semibold text-slate-800 mt-0.5">
                          {t.workedHours}h × ₹{t.ratePerHour}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Revenue</div>
                        <div className="font-bold text-slate-900 mt-0.5">
                          {formatCurrency(t.totalRevenue)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Bhatta (Client)</div>
                        <div className="font-medium text-slate-700 mt-0.5">
                          {formatCurrency(t.driverBhatta)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="text-slate-500">
                        {formatDate(t.date)}
                        {(t.brokerCommission ?? 0) > 0 &&
                          ` • Broker: ${t.brokerName || "Yes"} (${formatCurrency(t.brokerCommission)})`}
                      </span>
                      <div className="flex items-center gap-3">
                        {due > 0 && (
                          <span className="font-semibold text-red-600">
                            Due: {formatCurrency(due)}
                          </span>
                        )}
                        <button
                          onClick={() => openEditTrip(t)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          title="Edit trip"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteTrip(t.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                          title="Delete trip"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">JCB / Driver</th>
                      <th className="py-3 px-4">Client</th>
                      <th className="py-3 px-4">Work Place</th>
                      <th className="py-3 px-4">Hours × Rate</th>
                      <th className="py-3 px-4">Revenue</th>
                      <th className="py-3 px-4">Bhatta (Client)</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {trips.map((t) => {
                      const due = Math.max(0, t.totalRevenue - t.paidAmount);
                      return (
                        <tr key={t.id}>
                          <td className="py-3 px-4 whitespace-nowrap">{formatDate(t.date)}</td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{t.jcb.name}</div>
                            <div className="text-xs text-slate-400">
                              {t.employee?.name ?? "No driver"}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <Link
                              href={`/clients/${t.client.id}`}
                              className="font-medium text-amber-700 hover:underline"
                            >
                              {t.client.name}
                            </Link>
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            {t.workLocation || "—"}
                          </td>
                          <td className="py-3 px-4">
                            {formatHours(t.workedHours)} × {formatCurrency(t.ratePerHour)}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900">
                            {formatCurrency(t.totalRevenue)}
                            {due > 0 && (
                              <div className="text-[11px] font-medium text-red-600">
                                Due: {formatCurrency(due)}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            <div>{formatCurrency(t.driverBhatta)}</div>
                            {(t.brokerCommission ?? 0) > 0 && (
                              <div className="text-[11px] text-indigo-700">
                                Broker: {t.brokerName ? `${t.brokerName} ` : ""}
                                ({formatCurrency(t.brokerCommission)})
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                t.paymentStatus === "PAID"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : t.paymentStatus === "PARTIAL"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-red-100 text-red-700"
                              }`}
                            >
                              {t.paymentStatus === "DUE" && <AlertCircle className="w-3 h-3" />}
                              {t.paymentStatus}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              onClick={() => openEditTrip(t)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 mr-1"
                              title="Edit trip"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteTrip(t.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600"
                              title="Delete trip"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add Trip Modal */}
      {showAddTrip && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4 my-8">
            <h2 className="text-lg font-bold text-slate-900">
              {editingTripId ? "Edit Trip Log" : "Log Working Hours & Revenue"}
            </h2>
            {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
            <form onSubmit={handleCreateTrip} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">JCB *</label>
                  <select
                    required
                    value={form.jcbId}
                    onChange={(e) => handleJcbChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="">Select JCB</option>
                    {jcbs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.name} ({j.registrationNumber})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Driver / Operator
                  </label>
                  <select
                    value={form.employeeId}
                    onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="">Optional</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">Client *</label>
                  <button
                    type="button"
                    onClick={() => setShowAddClient(true)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 hover:underline"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Add New Client
                  </button>
                </div>
                <select
                  required
                  value={form.clientId}
                  onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="">Select Client</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.phone ? `(${c.phone})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              {(creditExceeded || overdueHold) && selectedClient && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Auto-Hold Warning: {selectedClient.name}</div>
                    <div>
                      {creditExceeded &&
                        `Pending dues (${formatCurrency(selectedClient.balanceDue)}) reached credit limit (${formatCurrency(selectedClient.creditLimit)}). `}
                      {overdueHold &&
                        `Invoice overdue by ${selectedClient.maxOverdueDays} days (>15 days).`}
                    </div>
                  </div>
                </div>
              )}

              {selectedClient && (selectedClient.advanceBalance ?? 0) > 0 && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                  <strong>Advance Wallet:</strong>{" "}
                  {formatCurrency(selectedClient.advanceBalance)} available — will auto-apply to this trip.
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Work Place / Site
                </label>
                <input
                  value={form.workLocation}
                  onChange={(e) => setForm({ ...form, workLocation: e.target.value })}
                  placeholder="e.g. Chakan MIDC Plot 4"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date *</label>
                  <input
                    required
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Start Meter
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.startReading}
                    onChange={(e) => handleReadingChange(e.target.value, form.endReading)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">End Meter</label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.endReading}
                    onChange={(e) => handleReadingChange(form.startReading, e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Work Place / Site
                </label>
                <input
                  value={form.workLocation}
                  onChange={(e) => setForm({ ...form, workLocation: e.target.value })}
                  placeholder="e.g. Chakan MIDC Plot 4"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Worked Hours *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={form.workedHours}
                    onChange={(e) => setForm({ ...form, workedHours: e.target.value })}
                    placeholder="e.g. 6.5"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Rate / Hour (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={form.ratePerHour}
                    onChange={(e) => setForm({ ...form, ratePerHour: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Driver Bhatta (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.driverBhatta}
                    onChange={(e) => setForm({ ...form, driverBhatta: e.target.value })}
                    title="Paid directly by client"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Broker Name (Optional)
                  </label>
                  <input
                    value={form.brokerName}
                    onChange={(e) => setForm({ ...form, brokerName: e.target.value })}
                    placeholder="Who gave this work"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Broker Commission (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.brokerCommission}
                    onChange={(e) => setForm({ ...form, brokerCommission: e.target.value })}
                    title="Tracked as cost; NOT added to client freight revenue"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              {/* Live Revenue Calculator */}
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-medium text-amber-900">
                  <Calculator className="w-4 h-4 text-amber-700" />
                  <span>Freight Revenue Only (excludes bhatta &amp; commission)</span>
                </div>
                <div className="text-lg font-bold text-slate-900">
                  {formatCurrency(calculatedRevenue)}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Work Place / Site
                </label>
                <input
                  value={form.workLocation}
                  onChange={(e) => setForm({ ...form, workLocation: e.target.value })}
                  placeholder="e.g. Chakan MIDC Plot 4"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Payment Status
                  </label>
                  <select
                    value={form.paymentStatus}
                    onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="DUE">DUE (Unpaid)</option>
                    <option value="PARTIAL">PARTIAL</option>
                    <option value="PAID">PAID</option>
                  </select>
                </div>
                {form.paymentStatus === "PARTIAL" && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Paid Now (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.paidAmount}
                      onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                )}
                {form.paymentStatus !== "PAID" && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
                    <input
                      type="date"
                      value={form.dueDate}
                      onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddTrip(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Trip Log"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inline Add Client Modal */}
      {showAddClient && (
        <div className="fixed inset-0 z-[60] bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 shadow-xl space-y-3">
            <h3 className="font-bold text-slate-900">Add New Client</h3>
            <form onSubmit={handleCreateClient} className="space-y-3">
              <input
                required
                value={newClient.name}
                onChange={(e) => setNewClient({ ...newClient, name: e.target.value })}
                placeholder="Client Name *"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                value={newClient.companyName}
                onChange={(e) => setNewClient({ ...newClient, companyName: e.target.value })}
                placeholder="Company / Site Name"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                value={newClient.phone}
                onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })}
                placeholder="Phone Number"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddClient(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-semibold"
                >
                  Save Client
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
