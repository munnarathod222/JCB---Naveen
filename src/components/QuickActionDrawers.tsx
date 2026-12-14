"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { X, Upload, AlertCircle, Calculator, UserPlus } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import { compressImageFile, formatBytes } from "@/lib/compressImage";

export type QuickDrawerType = "trip" | "expense" | "advance" | "payment" | null;

type JcbOpt = {
  id: string;
  name: string;
  registrationNumber?: string;
  defaultHourlyRate?: number;
};
type EmpOpt = { id: string; name: string; assignedJcbId?: string | null };
type ClientOpt = {
  id: string;
  name: string;
  balanceDue: number;
  creditLimit: number;
  advanceBalance: number;
  maxOverdueDays: number;
};
type CatOpt = { id: string; name: string; slug: string; color: string };

function mapCategoryToPrisma(cat: CatOpt): { category: "REGULAR" | "DRIVER" | "EMI"; subcategory: string } {
  if (cat.slug === "FUEL") return { category: "REGULAR", subcategory: "FUEL" };
  if (cat.slug === "MAINTENANCE") return { category: "REGULAR", subcategory: "MAINTENANCE" };
  if (cat.slug === "DRIVER") return { category: "DRIVER", subcategory: "DRIVER_ADVANCE" };
  if (cat.slug === "OTHER_EMI") return { category: "EMI", subcategory: "TRUCK_EMI" };
  return { category: "REGULAR", subcategory: "OTHER" };
}

export function QuickActionDrawers({
  activeDrawer,
  onClose,
}: {
  activeDrawer: QuickDrawerType;
  onClose: () => void;
}) {
  const router = useRouter();
  const [jcbs, setJcbs] = useState<JcbOpt[]>([]);
  const [employees, setEmployees] = useState<EmpOpt[]>([]);
  const [clients, setClients] = useState<ClientOpt[]>([]);
  const [categories, setCategories] = useState<CatOpt[]>([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const today = new Date().toISOString().split("T")[0];

  // Trip form
  const [tripForm, setTripForm] = useState({
    date: today,
    jcbId: "",
    employeeId: "",
    clientId: "",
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
  const [showQuickAddClient, setShowQuickAddClient] = useState(false);
  const [quickClientName, setQuickClientName] = useState("");
  const [quickClientPhone, setQuickClientPhone] = useState("");

  // Expense form
  const [expForm, setExpForm] = useState({
    date: today,
    jcbId: "",
    customCategoryId: "",
    amount: "",
    liters: "",
    paymentMode: "UPI",
    vendorName: "",
    description: "",
    receiptUrl: "",
  });
  const [uploadingBill, setUploadingBill] = useState(false);
  const [billNote, setBillNote] = useState("");

  // Advance form
  const [advForm, setAdvForm] = useState({
    date: today,
    employeeId: "",
    jcbId: "",
    advanceType: "ADVANCE",
    amount: "",
    paymentMode: "Cash",
    notes: "",
  });

  // Payment form
  const [payForm, setPayForm] = useState({
    clientId: "",
    amount: "",
    mode: "UPI",
    referenceNo: "",
    notes: "",
  });

  useEffect(() => {
    if (!activeDrawer) return;
    setError("");
    Promise.all([
      fetch("/api/jcbs").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/employees").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/clients").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/expense-categories").then((r) => (r.ok ? r.json() : [])),
    ]).then(([jData, eData, cData, catData]) => {
      setJcbs(jData);
      setEmployees(eData);
      setClients(cData);
      setCategories(catData);

      if (jData[0]) {
        const firstJcb = jData[0];
        const assigned = eData.find((emp: EmpOpt) => emp.assignedJcbId === firstJcb.id);
        setTripForm((f) => ({
          ...f,
          jcbId: f.jcbId || firstJcb.id,
          employeeId: f.employeeId || assigned?.id || "",
          ratePerHour: String(firstJcb.defaultHourlyRate || f.ratePerHour || 1200),
        }));
      }
      if (cData[0]) {
        setTripForm((f) => ({ ...f, clientId: f.clientId || cData[0].id }));
        const firstDue = cData.find((c: ClientOpt) => c.balanceDue > 0) || cData[0];
        setPayForm((f) => ({
          ...f,
          clientId: f.clientId || firstDue.id,
          amount: f.amount || String(firstDue.balanceDue || ""),
        }));
      }
      if (eData[0]) {
        setAdvForm((f) => ({
          ...f,
          employeeId: f.employeeId || eData[0].id,
          jcbId: f.jcbId || eData[0].assignedJcbId || "",
        }));
      }
      if (catData[0]) {
        setExpForm((f) => ({ ...f, customCategoryId: f.customCategoryId || catData[0].id }));
      }
    });
  }, [activeDrawer]);

  if (!activeDrawer) return null;

  const notifySuccess = () => {
    window.dispatchEvent(new Event("jcb:data-updated"));
    router.refresh();
    onClose();
  };

  // Trip helpers
  const selectedTripClient = clients.find((c) => c.id === tripForm.clientId) || null;
  const creditExceeded =
    selectedTripClient && selectedTripClient.balanceDue >= selectedTripClient.creditLimit;
  const overdueHold =
    selectedTripClient && selectedTripClient.maxOverdueDays > 15;
  const tripTotal =
    Math.round(Number(tripForm.workedHours || 0) * Number(tripForm.ratePerHour || 0) * 100) / 100;

  const handleTripReading = (startStr: string, endStr: string) => {
    const start = Number(startStr);
    const end = Number(endStr);
    let worked = tripForm.workedHours;
    if (startStr !== "" && endStr !== "" && !Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
      worked = (end - start).toFixed(1);
    }
    setTripForm((f) => ({ ...f, startReading: startStr, endReading: endStr, workedHours: worked }));
  };

  const handleTripSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...tripForm,
          employeeId: tripForm.employeeId || null,
          startReading: tripForm.startReading ? Number(tripForm.startReading) : null,
          endReading: tripForm.endReading ? Number(tripForm.endReading) : null,
          workedHours: Number(tripForm.workedHours),
          ratePerHour: Number(tripForm.ratePerHour),
          driverBhatta: Number(tripForm.driverBhatta || 0),
          brokerName: tripForm.brokerName || null,
          brokerCommission: Number(tripForm.brokerCommission || 0),
          paidAmount:
            tripForm.paymentStatus === "PARTIAL" ? Number(tripForm.paidAmount || 0) : 0,
          dueDate: tripForm.dueDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to log trip");
        return;
      }
      setTripForm((f) => ({
        ...f,
        workLocation: "",
        workedHours: "",
        startReading: "",
        endReading: "",
        driverBhatta: "0",
        brokerName: "",
        brokerCommission: "0",
        paymentStatus: "DUE",
        paidAmount: "0",
        dueDate: "",
        notes: "",
      }));
      notifySuccess();
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickClientName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: quickClientName.trim(),
          phone: quickClientPhone.trim() || null,
        }),
      });
      if (res.ok) {
        const created = await res.json();
        setClients((prev) => [...prev, created]);
        setTripForm((f) => ({ ...f, clientId: created.id }));
        setQuickClientName("");
        setQuickClientPhone("");
        setShowQuickAddClient(false);
      }
    } finally {
      setSaving(false);
    }
  };

  // Expense helpers
  const activeExpCat = categories.find((c) => c.id === expForm.customCategoryId) || null;
  const isFuelSelected = activeExpCat?.slug === "FUEL" || activeExpCat?.name.toLowerCase().includes("fuel");

  const handleBillUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setUploadingBill(true);
    setBillNote("");
    try {
      const { file, originalSize, compressedSize } = await compressImageFile(rawFile, "bill");
      const fd = new FormData();
      fd.append("file", file);
      const up = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await up.json();
      if (!up.ok) {
        setError(data.error || "Bill upload failed");
        return;
      }
      setExpForm((f) => ({ ...f, receiptUrl: data.url }));
      if (compressedSize < originalSize) {
        setBillNote(`${formatBytes(originalSize)} → ${formatBytes(compressedSize)}`);
      }
    } finally {
      setUploadingBill(false);
      e.target.value = "";
    }
  };

  const handleExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeExpCat) return;
    setSaving(true);
    setError("");
    try {
      const mapped = mapCategoryToPrisma(activeExpCat);
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: mapped.category,
          subcategory: mapped.subcategory,
          customCategoryId: activeExpCat.id,
          amount: Number(expForm.amount),
          liters: isFuelSelected && expForm.liters ? Number(expForm.liters) : null,
          paymentMode: expForm.paymentMode,
          vendorName: expForm.vendorName || null,
          date: expForm.date,
          jcbId: expForm.jcbId || null,
          description: expForm.description || expForm.vendorName || null,
          receiptUrl: expForm.receiptUrl || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save expense");
        return;
      }
      setExpForm((f) => ({
        ...f,
        amount: "",
        liters: "",
        vendorName: "",
        description: "",
        receiptUrl: "",
      }));
      setBillNote("");
      notifySuccess();
    } finally {
      setSaving(false);
    }
  };

  const handleAdvanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/driver-advances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...advForm,
          jcbId: advForm.jcbId || null,
          amount: Number(advForm.amount),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save advance");
        return;
      }
      setAdvForm((f) => ({ ...f, amount: "", notes: "" }));
      notifySuccess();
    } finally {
      setSaving(false);
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payForm,
          amount: Number(payForm.amount),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to record payment");
        return;
      }
      setPayForm((f) => ({ ...f, amount: "", referenceNo: "", notes: "" }));
      notifySuccess();
    } finally {
      setSaving(false);
    }
  };

  const titles: Record<Exclude<QuickDrawerType, null>, string> = {
    trip: "Log New Trip",
    expense: "Log Expense",
    advance: "Log Driver Advance / Bhatta",
    payment: "Record Client Payment",
  };

  return (
    <div className="fixed inset-0 z-[65] flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md bg-white h-full shadow-2xl z-10 flex flex-col">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <h2 className="font-bold text-slate-900 text-base">{titles[activeDrawer]}</h2>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          {activeDrawer === "trip" && (
            <form onSubmit={handleTripSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">JCB *</label>
                  <select
                    required
                    value={tripForm.jcbId}
                    onChange={(e) => {
                      const jcbId = e.target.value;
                      const jcb = jcbs.find((j) => j.id === jcbId);
                      const assigned = employees.find((emp) => emp.assignedJcbId === jcbId);
                      setTripForm((f) => ({
                        ...f,
                        jcbId,
                        employeeId: assigned ? assigned.id : f.employeeId,
                        ratePerHour: jcb?.defaultHourlyRate
                          ? String(jcb.defaultHourlyRate)
                          : f.ratePerHour,
                      }));
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    {jcbs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.name} {j.registrationNumber ? `(${j.registrationNumber})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Driver / Operator
                  </label>
                  <select
                    value={tripForm.employeeId}
                    onChange={(e) => setTripForm({ ...tripForm, employeeId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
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
                    onClick={() => setShowQuickAddClient((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 hover:underline cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    {showQuickAddClient ? "Cancel" : "Add New Client"}
                  </button>
                </div>

                {showQuickAddClient ? (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 mb-2">
                    <input
                      value={quickClientName}
                      onChange={(e) => setQuickClientName(e.target.value)}
                      placeholder="Client Name *"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                    <div className="flex gap-2">
                      <input
                        value={quickClientPhone}
                        onChange={(e) => setQuickClientPhone(e.target.value)}
                        placeholder="Phone (Optional)"
                        className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                      />
                      <button
                        type="button"
                        onClick={handleQuickAddClient}
                        disabled={saving || !quickClientName.trim()}
                        className="px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-xs disabled:opacity-50 cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                ) : (
                  <select
                    required
                    value={tripForm.clientId}
                    onChange={(e) => setTripForm({ ...tripForm, clientId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {(creditExceeded || overdueHold) && selectedTripClient && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Auto-Hold Warning: {selectedTripClient.name}</div>
                    <div>
                      {creditExceeded &&
                        `Pending dues (${formatCurrency(selectedTripClient.balanceDue)}) reached credit limit (${formatCurrency(selectedTripClient.creditLimit)}). `}
                      {overdueHold &&
                        `Invoice overdue by ${selectedTripClient.maxOverdueDays} days (>15 days).`}
                    </div>
                  </div>
                </div>
              )}

              {selectedTripClient && (selectedTripClient.advanceBalance ?? 0) > 0 && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                  <strong>Advance Wallet:</strong>{" "}
                  {formatCurrency(selectedTripClient.advanceBalance)} available — will auto-apply to this trip.
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Work Place / Site
                </label>
                <input
                  value={tripForm.workLocation}
                  onChange={(e) => setTripForm({ ...tripForm, workLocation: e.target.value })}
                  placeholder="e.g. Chakan MIDC Plot 4"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date *</label>
                  <input
                    required
                    type="date"
                    value={tripForm.date}
                    onChange={(e) => setTripForm({ ...tripForm, date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Start Meter
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={tripForm.startReading}
                    onChange={(e) => handleTripReading(e.target.value, tripForm.endReading)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">End Meter</label>
                  <input
                    type="number"
                    step="0.1"
                    value={tripForm.endReading}
                    onChange={(e) => handleTripReading(tripForm.startReading, e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Worked Hours *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={tripForm.workedHours}
                    onChange={(e) => setTripForm({ ...tripForm, workedHours: e.target.value })}
                    placeholder="e.g. 6.5"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Rate / Hr (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={tripForm.ratePerHour}
                    onChange={(e) => setTripForm({ ...tripForm, ratePerHour: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Driver Bhatta (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={tripForm.driverBhatta}
                    onChange={(e) => setTripForm({ ...tripForm, driverBhatta: e.target.value })}
                    title="Paid directly by client"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Broker Name (Optional)
                  </label>
                  <input
                    value={tripForm.brokerName}
                    onChange={(e) => setTripForm({ ...tripForm, brokerName: e.target.value })}
                    placeholder="Who gave this work"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Broker Commission (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={tripForm.brokerCommission}
                    onChange={(e) =>
                      setTripForm({ ...tripForm, brokerCommission: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 shrink-0" /> Freight Revenue Only (excludes bhatta &amp; commission)
                </span>
                <span className="text-base font-bold text-slate-900 shrink-0 ml-2">
                  {formatCurrency(tripTotal)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Payment Status
                  </label>
                  <select
                    value={tripForm.paymentStatus}
                    onChange={(e) => setTripForm({ ...tripForm, paymentStatus: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="DUE">DUE (Unpaid)</option>
                    <option value="PARTIAL">PARTIAL</option>
                    <option value="PAID">PAID</option>
                  </select>
                </div>
                {tripForm.paymentStatus === "PARTIAL" && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Paid Now (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={tripForm.paidAmount}
                      onChange={(e) => setTripForm({ ...tripForm, paidAmount: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                )}
                {tripForm.paymentStatus !== "PAID" && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={tripForm.dueDate}
                      onChange={(e) => setTripForm({ ...tripForm, dueDate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <input
                  value={tripForm.notes}
                  onChange={(e) => setTripForm({ ...tripForm, notes: e.target.value })}
                  placeholder="Optional"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Trip"}
              </button>
            </form>
          )}

          {activeDrawer === "expense" && (
            <form onSubmit={handleExpenseSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date *</label>
                  <input
                    required
                    type="date"
                    value={expForm.date}
                    onChange={(e) => setExpForm({ ...expForm, date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Machine</label>
                  <select
                    value={expForm.jcbId}
                    onChange={(e) => setExpForm({ ...expForm, jcbId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="">General Fleet</option>
                    {jcbs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.name} {j.registrationNumber ? `(${j.registrationNumber})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Category *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => {
                    const active = expForm.customCategoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setExpForm({ ...expForm, customCategoryId: cat.id })}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={expForm.amount}
                    onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                    placeholder="e.g. 4500"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
                  />
                </div>
                {isFuelSelected ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Liters (L)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={expForm.liters}
                      onChange={(e) => setExpForm({ ...expForm, liters: e.target.value })}
                      placeholder="e.g. 50"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Payment Mode
                    </label>
                    <select
                      value={expForm.paymentMode}
                      onChange={(e) => setExpForm({ ...expForm, paymentMode: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    >
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                      <option value="Bank">Bank</option>
                    </select>
                  </div>
                )}
              </div>

              {isFuelSelected && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={expForm.paymentMode}
                    onChange={(e) => setExpForm({ ...expForm, paymentMode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank">Bank</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Vendor / Shop Name
                </label>
                <input
                  value={expForm.vendorName}
                  onChange={(e) => setExpForm({ ...expForm, vendorName: e.target.value })}
                  placeholder="Pump / Spare parts shop"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <input
                  value={expForm.description}
                  onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                  placeholder="Optional details"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <label className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-slate-300 text-xs font-medium text-slate-600 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingBill
                  ? "Compressing & uploading..."
                  : expForm.receiptUrl
                  ? `Bill attached ✓ ${billNote ? `(${billNote})` : ""}`
                  : "Upload Bill Photo (Auto-compressed)"}
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleBillUpload}
                  className="hidden"
                  disabled={uploadingBill}
                />
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm cursor-pointer disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Expense"}
              </button>
            </form>
          )}

          {activeDrawer === "advance" && (
            <form onSubmit={handleAdvanceSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date *</label>
                  <input
                    required
                    type="date"
                    value={advForm.date}
                    onChange={(e) => setAdvForm({ ...advForm, date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select
                    value={advForm.advanceType}
                    onChange={(e) => setAdvForm({ ...advForm, advanceType: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="ADVANCE">Cash Advance / Kharchi</option>
                    <option value="BHATTA">Daily Bhatta</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Employee / Operator *
                </label>
                <select
                  required
                  value={advForm.employeeId}
                  onChange={(e) => {
                    const empId = e.target.value;
                    const emp = employees.find((x) => x.id === empId);
                    setAdvForm((f) => ({
                      ...f,
                      employeeId: empId,
                      jcbId: emp?.assignedJcbId || f.jcbId,
                    }));
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Machine Assigned
                </label>
                <select
                  value={advForm.jcbId}
                  onChange={(e) => setAdvForm({ ...advForm, jcbId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                >
                  <option value="">General</option>
                  {jcbs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={advForm.amount}
                    onChange={(e) => setAdvForm({ ...advForm, amount: e.target.value })}
                    placeholder="e.g. 1000"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={advForm.paymentMode}
                    onChange={(e) => setAdvForm({ ...advForm, paymentMode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank">Bank</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Remarks</label>
                <input
                  value={advForm.notes}
                  onChange={(e) => setAdvForm({ ...advForm, notes: e.target.value })}
                  placeholder="Optional note"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm cursor-pointer disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Advance"}
              </button>
            </form>
          )}

          {activeDrawer === "payment" && (
            <form onSubmit={handlePaymentSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Client *</label>
                <select
                  required
                  value={payForm.clientId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    const c = clients.find((x) => x.id === cid);
                    setPayForm((f) => ({
                      ...f,
                      clientId: cid,
                      amount: c && c.balanceDue > 0 ? String(c.balanceDue) : "",
                    }));
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (Due: {formatCurrency(c.balanceDue)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Amount Received (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={payForm.amount}
                    onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mode</label>
                  <select
                    value={payForm.mode}
                    onChange={(e) => setPayForm({ ...payForm, mode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reference / UTR
                </label>
                <input
                  value={payForm.referenceNo}
                  onChange={(e) => setPayForm({ ...payForm, referenceNo: e.target.value })}
                  placeholder="Optional"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <input
                  value={payForm.notes}
                  onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                  placeholder="Part-payment or advance retainer"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm cursor-pointer disabled:opacity-50"
              >
                {saving ? "Recording..." : "Record Payment"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
