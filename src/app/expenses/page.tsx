"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Trash2,
  Upload,
  Eye,
  Fuel,
  Wrench,
  UserCheck,
  Layers,
  Tag,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { compressImageFile, formatBytes } from "@/lib/compressImage";
import { MediaViewerModal, type MediaPreview } from "@/components/MediaViewerModal";

const SUBCATEGORIES: Record<string, { value: string; label: string }[]> = {
  REGULAR: [
    { value: "FUEL", label: "Fuel" },
    { value: "MAINTENANCE", label: "Maintenance" },
    { value: "MISCELLANEOUS", label: "Miscellaneous" },
    { value: "OTHER", label: "Other Expenses" },
  ],
  DRIVER: [
    { value: "DRIVER_ADVANCE", label: "Driver Advance" },
    { value: "DRIVER_SALARY", label: "Driver Salary" },
  ],
  EMI: [{ value: "TRUCK_EMI", label: "EMI of Truck" }],
};

type TileSummary = {
  id: string;
  name: string;
  slug: string;
  color: string;
  amount: number;
  liters: number;
  count: number;
  pct: number;
};

type ExpenseItem = {
  id: string;
  category: string;
  subcategory: string;
  amount: number;
  liters: number | null;
  paymentMode: string;
  vendorName: string | null;
  date: string;
  description: string | null;
  receiptUrl: string | null;
  jcb: { id: string; name: string } | null;
  employee: { id: string; name: string } | null;
  customCategory: { id: string; name: string } | null;
};

type Opt = { id: string; name: string; registrationNumber?: string };

const COLOR_STYLES: Record<
  string,
  { badge: string; ring: string; bar: string }
> = {
  amber: {
    badge: "bg-amber-50 text-amber-600",
    ring: "ring-2 ring-amber-400 border-amber-400",
    bar: "bg-amber-400",
  },
  purple: {
    badge: "bg-purple-50 text-purple-600",
    ring: "ring-2 ring-purple-400 border-purple-400",
    bar: "bg-purple-500",
  },
  indigo: {
    badge: "bg-indigo-50 text-indigo-600",
    ring: "ring-2 ring-indigo-400 border-indigo-400",
    bar: "bg-indigo-500",
  },
  slate: {
    badge: "bg-slate-100 text-slate-600",
    ring: "ring-2 ring-slate-400 border-slate-400",
    bar: "bg-slate-400",
  },
  emerald: {
    badge: "bg-emerald-50 text-emerald-600",
    ring: "ring-2 ring-emerald-400 border-emerald-400",
    bar: "bg-emerald-500",
  },
  rose: {
    badge: "bg-rose-50 text-rose-600",
    ring: "ring-2 ring-rose-400 border-rose-400",
    bar: "bg-rose-500",
  },
  cyan: {
    badge: "bg-cyan-50 text-cyan-600",
    ring: "ring-2 ring-cyan-400 border-cyan-400",
    bar: "bg-cyan-500",
  },
};

function getTileIcon(slug: string) {
  if (slug === "FUEL") return Fuel;
  if (slug === "MAINTENANCE") return Wrench;
  if (slug === "DRIVER") return UserCheck;
  if (slug === "OTHER_EMI") return Layers;
  return Tag;
}

export default function ExpensesPage() {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [filterJcb, setFilterJcb] = useState("ALL");
  const [activeTileId, setActiveTileId] = useState("");

  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [tileSummaries, setTileSummaries] = useState<TileSummary[]>([]);
  const [totalMonthly, setTotalMonthly] = useState(0);
  const [jcbs, setJcbs] = useState<Opt[]>([]);
  const [employees, setEmployees] = useState<Opt[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [compressionNote, setCompressionNote] = useState("");
  const [preview, setPreview] = useState<MediaPreview | null>(null);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    category: "REGULAR",
    subcategory: "FUEL",
    customCategoryId: "",
    amount: "",
    liters: "",
    paymentMode: "UPI",
    vendorName: "",
    date: new Date().toISOString().split("T")[0],
    jcbId: "",
    employeeId: "",
    description: "",
    receiptUrl: "",
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (month) qs.set("month", month);
      if (filterJcb && filterJcb !== "ALL") qs.set("jcbId", filterJcb);
      if (activeTileId) qs.set("tileId", activeTileId);

      const [eRes, jRes, empRes] = await Promise.all([
        fetch(`/api/expenses?${qs.toString()}`),
        fetch("/api/jcbs"),
        fetch("/api/employees"),
      ]);
      if (eRes.ok) {
        const data = await eRes.json();
        setExpenses(data.expenses);
        setTileSummaries(data.tileSummaries ?? []);
        setTotalMonthly(data.totalMonthly ?? 0);
      }
      if (jRes.ok) setJcbs(await jRes.json());
      if (empRes.ok) setEmployees(await empRes.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [month, filterJcb, activeTileId]);

  useEffect(() => {
    const handler = () => loadData();
    window.addEventListener("jcb:data-updated", handler);
    return () => window.removeEventListener("jcb:data-updated", handler);
  }, [month, filterJcb, activeTileId]);

  const handleCategoryChange = (cat: string) => {
    const firstSub = SUBCATEGORIES[cat]?.[0]?.value ?? "OTHER";
    setForm((f) => ({
      ...f,
      category: cat,
      subcategory: firstSub,
      jcbId: cat === "DRIVER" ? "" : f.jcbId,
      employeeId: cat === "DRIVER" ? f.employeeId : "",
    }));
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setUploading(true);
    setError("");
    setCompressionNote("");
    try {
      const { file, originalSize, compressedSize } = await compressImageFile(rawFile, "bill");
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "receipts");
      const up = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await up.json();
      if (!up.ok) {
        setError(data.error || "Upload failed");
        return;
      }
      setForm((f) => ({ ...f, receiptUrl: data.url }));
      if (compressedSize < originalSize) {
        setCompressionNote(
          `Compressed ${formatBytes(originalSize)} → ${formatBytes(compressedSize)}`
        );
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          amount: Number(form.amount),
          liters: form.liters ? Number(form.liters) : null,
          customCategoryId: form.customCategoryId || null,
          jcbId: form.jcbId || null,
          employeeId: form.employeeId || null,
          receiptUrl: form.receiptUrl || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save expense");
        return;
      }
      setShowAdd(false);
      setForm({
        category: "REGULAR",
        subcategory: "FUEL",
        customCategoryId: "",
        amount: "",
        liters: "",
        paymentMode: "UPI",
        vendorName: "",
        date: new Date().toISOString().split("T")[0],
        jcbId: "",
        employeeId: "",
        description: "",
        receiptUrl: "",
      });
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleAttachBillToExisting = async (
    expenseId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setUploading(true);
    try {
      const { file } = await compressImageFile(rawFile, "bill");
      const fd = new FormData();
      fd.append("file", file);
      const up = await fetch("/api/upload", { method: "POST", body: fd });
      if (up.ok) {
        const { url } = await up.json();
        await fetch(`/api/expenses/${expenseId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ receiptUrl: url }),
        });
        await loadData();
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this expense?")) return;
    await fetch(`/api/expenses/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Expenses</h1>
          <p className="text-sm text-slate-500">
            Click any monthly category tile to filter the ledger. Add custom categories in Settings.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto">
          <select
            value={filterJcb}
            onChange={(e) => setFilterJcb(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 border border-slate-300 rounded-xl bg-white text-xs sm:text-sm font-medium"
          >
            <option value="ALL">All Machines</option>
            {jcbs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name} {j.registrationNumber ? `(${j.registrationNumber})` : ""}
              </option>
            ))}
          </select>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 border border-slate-300 rounded-xl bg-white text-xs sm:text-sm font-medium"
          />
          <button
            onClick={() => setShowAdd(true)}
            className="col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Dynamic Monthly Category Summary Tile Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        {tileSummaries.map((tile) => {
          const style = COLOR_STYLES[tile.color] ?? COLOR_STYLES.slate;
          const Icon = getTileIcon(tile.slug);
          const isActive = activeTileId === tile.id;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => setActiveTileId(isActive ? "" : tile.id)}
              className={`text-left p-4 rounded-2xl border bg-white transition-all cursor-pointer shadow-xs ${
                isActive ? style.ring : "border-slate-200/90 hover:border-amber-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 truncate">{tile.name}</span>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${style.badge}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-lg sm:text-xl font-bold text-slate-900 mt-2 truncate">
                {formatCurrency(tile.amount)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {tile.slug === "FUEL" && tile.liters > 0
                  ? `${tile.liters} L • ${tile.count} bills`
                  : `${tile.count} bill${tile.count === 1 ? "" : "s"}`}
              </div>
            </button>
          );
        })}

        {/* Total Monthly Expenses Highlight Card */}
        <button
          type="button"
          onClick={() => setActiveTileId("")}
          className={`col-span-2 lg:col-span-1 text-left p-4 rounded-2xl bg-[#0F172A] text-white border transition-all cursor-pointer shadow-sm ${
            activeTileId === "" ? "ring-2 ring-amber-400 border-amber-400" : "border-slate-800"
          }`}
        >
          <div className="text-xs font-medium text-slate-300">Total Monthly Expenses</div>
          <div className="text-xl sm:text-2xl font-bold text-white mt-2 truncate">
            {formatCurrency(totalMonthly)}
          </div>
          {/* Percentage Split Bar */}
          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden flex mt-3">
            {tileSummaries.map((tile) => {
              if (tile.pct <= 0) return null;
              const style = COLOR_STYLES[tile.color] ?? COLOR_STYLES.slate;
              return (
                <div
                  key={tile.id}
                  style={{ width: `${tile.pct}%` }}
                  className={`h-full ${style.bar}`}
                  title={`${tile.name}: ${tile.pct}%`}
                />
              );
            })}
          </div>
          <div className="text-[10px] text-slate-400 mt-1.5">
            {activeTileId ? "Click to show all" : "Showing all categories"}
          </div>
        </button>
      </div>

      {/* Expense List: Mobile Cards + Desktop Table */}
      <div className="space-y-3">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500">
            Loading expenses...
          </div>
        ) : expenses.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500 text-center">
            No expenses recorded for this selection.
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {expenses.map((ex) => (
                <div
                  key={ex.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                        {ex.customCategory?.name || `${ex.category} • ${ex.subcategory.replace("_", " ")}`}
                      </span>
                      <div className="text-xs text-slate-500 mt-1.5">
                        {formatDate(ex.date)} • {ex.paymentMode}
                        {ex.liters ? ` • ${ex.liters} L` : ""}
                        {(ex.jcb?.name || ex.employee?.name) &&
                          ` • ${ex.jcb?.name || ex.employee?.name}`}
                      </div>
                    </div>
                    <div className="font-bold text-slate-900 text-base">
                      {formatCurrency(ex.amount)}
                    </div>
                  </div>
                  {(ex.description || ex.vendorName) && (
                    <div className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2">
                      {ex.vendorName ? `${ex.vendorName} — ` : ""}
                      {ex.description}
                    </div>
                  )}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    {ex.receiptUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPreview({
                            url: ex.receiptUrl!,
                            title: `${ex.subcategory.replace("_", " ")} Bill — ${formatCurrency(ex.amount)}`,
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Bill
                      </button>
                    ) : (
                      <label className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        Attach Bill
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          onChange={(e) => handleAttachBillToExisting(ex.id, e)}
                          className="hidden"
                        />
                      </label>
                    )}
                    <button
                      onClick={() => handleDelete(ex.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      title="Delete expense"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Linked To</th>
                      <th className="py-3 px-4">Mode / Liters</th>
                      <th className="py-3 px-4">Notes / Vendor</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {expenses.map((ex) => (
                      <tr key={ex.id}>
                        <td className="py-3 px-4 whitespace-nowrap">{formatDate(ex.date)}</td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                            {ex.customCategory?.name || ex.subcategory.replace("_", " ")}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {ex.jcb?.name || ex.employee?.name || "General"}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {ex.paymentMode} {ex.liters ? `• ${ex.liters} L` : ""}
                        </td>
                        <td className="py-3 px-4 text-slate-500 max-w-xs truncate">
                          {ex.vendorName ? `${ex.vendorName}: ` : ""}
                          {ex.description || "—"}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900">
                          {formatCurrency(ex.amount)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {ex.receiptUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreview({
                                  url: ex.receiptUrl!,
                                  title: `${ex.subcategory.replace("_", " ")} Bill — ${formatCurrency(ex.amount)}`,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-amber-700 hover:bg-amber-50 mr-1"
                              title="View bill"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Bill
                            </button>
                          ) : (
                            <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer mr-1">
                              <Upload className="w-3.5 h-3.5" />
                              + Bill
                              <input
                                type="file"
                                accept="image/*,.pdf"
                                onChange={(e) => handleAttachBillToExisting(ex.id, e)}
                                className="hidden"
                              />
                            </label>
                          )}
                          <button
                            onClick={() => handleDelete(ex.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600"
                            title="Delete expense"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add Expense Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Add Expense</h2>
            {error && <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">{error}</div>}
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="REGULAR">Regular Expenses</option>
                    <option value="DRIVER">Driver Expenses</option>
                    <option value="EMI">EMI</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Subcategory *
                  </label>
                  <select
                    value={form.subcategory}
                    onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    {(SUBCATEGORIES[form.category] ?? []).map((sub) => (
                      <option key={sub.value} value={sub.value}>
                        {sub.label}
                      </option>
                    ))}
                  </select>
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
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="e.g. 4500"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
                  />
                </div>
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
              </div>

              {form.subcategory === "FUEL" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Liters (L)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={form.liters}
                    onChange={(e) => setForm({ ...form, liters: e.target.value })}
                    placeholder="e.g. 50"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              )}

              {form.category === "DRIVER" ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Driver / Employee *
                  </label>
                  <select
                    required
                    value={form.employeeId}
                    onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="">Select Employee</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    JCB Machine {form.category === "EMI" ? "*" : "(Optional)"}
                  </label>
                  <select
                    required={form.category === "EMI"}
                    value={form.jcbId}
                    onChange={(e) => setForm({ ...form, jcbId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="">General Fleet</option>
                    {jcbs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.name} {j.registrationNumber ? `(${j.registrationNumber})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Diesel, hydraulic oil, etc."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <label className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-slate-300 text-xs font-medium text-slate-600 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploading
                  ? "Compressing & uploading..."
                  : form.receiptUrl
                  ? `Bill attached ✓ ${compressionNote ? `(${compressionNote})` : ""}`
                  : "Attach Bill / Receipt (Auto-compressed)"}
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleReceiptUpload}
                  className="hidden"
                  disabled={uploading}
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm"
                >
                  {saving ? "Saving..." : "Save Expense"}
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
