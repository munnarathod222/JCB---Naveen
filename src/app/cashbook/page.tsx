"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Trash2,
  Printer,
  Landmark,
  Banknote,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";

type CashRow = {
  id: string;
  source: "PAYMENT" | "EXPENSE" | "MANUAL";
  date: string;
  type: "IN" | "OUT";
  mode: string;
  category: string;
  particulars: string;
  inAmount: number;
  outAmount: number;
  balance: number;
  deletable: boolean;
};

type CashbookResponse = {
  summary: {
    openingBalance: number;
    totalIn: number;
    totalOut: number;
    closingBalance: number;
    cashInHand: number;
    bankAndUpi: number;
  };
  entries: CashRow[];
};

export default function CashbookPage() {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [month, setMonth] = useState(currentMonth);
  const [mode, setMode] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [data, setData] = useState<CashbookResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    type: "IN" as "IN" | "OUT",
    mode: "CASH",
    category: "OPENING_BALANCE",
    amount: "",
    description: "",
    notes: "",
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ month, mode, type: typeFilter });
      const res = await fetch(`/api/cashbook?${qs.toString()}`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const onUpdate = () => loadData();
    window.addEventListener("jcb:data-updated", onUpdate);
    return () => window.removeEventListener("jcb:data-updated", onUpdate);
  }, [month, mode, typeFilter]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/cashbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          amount: Number(form.amount),
        }),
      });
      if (res.ok) {
        setShowAdd(false);
        setForm({
          date: new Date().toISOString().slice(0, 10),
          type: "IN",
          mode: "CASH",
          category: "OTHER",
          amount: "",
          description: "",
          notes: "",
        });
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this manual cashbook entry?")) return;
    const res = await fetch(`/api/cashbook?id=${id}`, { method: "DELETE" });
    if (res.ok) await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Cashbook</h1>
          <p className="text-sm text-slate-500">
            Daily Cash In &amp; Cash Out register — synced with client payments, expenses, and manual entries.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Cash Entry
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-500">Opening Balance</div>
          <div className="text-lg sm:text-xl font-bold text-slate-900 mt-1">
            {formatCurrency(data?.summary.openingBalance ?? 0)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-medium text-emerald-700 flex items-center gap-1">
            <ArrowDownLeft className="w-3.5 h-3.5" /> Total Cash In
          </div>
          <div className="text-lg sm:text-xl font-bold text-emerald-700 mt-1">
            {formatCurrency(data?.summary.totalIn ?? 0)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-medium text-red-600 flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5" /> Total Cash Out
          </div>
          <div className="text-lg sm:text-xl font-bold text-red-600 mt-1">
            {formatCurrency(data?.summary.totalOut ?? 0)}
          </div>
        </div>
        <div className="bg-slate-900 text-white rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-300 flex items-center gap-1">
            <Wallet className="w-3.5 h-3.5 text-amber-400" /> Closing Net Balance
          </div>
          <div className="text-lg sm:text-xl font-bold text-amber-400 mt-1">
            {formatCurrency(data?.summary.closingBalance ?? 0)}
          </div>
        </div>
      </div>

      {/* Cash vs Bank/UPI Split & Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
            <Banknote className="w-3.5 h-3.5" />
            Cash in Hand: {formatCurrency(data?.summary.cashInHand ?? 0)}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 font-semibold">
            <Landmark className="w-3.5 h-3.5" />
            Bank &amp; UPI Net: {formatCurrency(data?.summary.bankAndUpi ?? 0)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={month === "all" ? "" : month}
            onChange={(e) => setMonth(e.target.value || "all")}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50"
          />
          <button
            type="button"
            onClick={() => setMonth(month === "all" ? currentMonth : "all")}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
              month === "all"
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-200"
            }`}
          >
            All Time
          </button>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50"
          >
            <option value="ALL">All Modes</option>
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="CHEQUE">Cheque</option>
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50"
          >
            <option value="ALL">In &amp; Out</option>
            <option value="IN">Cash In Only</option>
            <option value="OUT">Cash Out Only</option>
          </select>
        </div>
      </div>

      {/* Ledger */}
      {loading ? (
        <div className="p-8 text-sm text-slate-500">Loading cashbook...</div>
      ) : !data || data.entries.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
          No cashbook entries for the selected filters.
        </div>
      ) : (
        <>
          <div className="md:hidden space-y-3">
            {data.entries.map((r) => (
              <div
                key={`${r.source}-${r.id}`}
                className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 shadow-xs"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{formatDate(r.date)}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold text-slate-700">
                    {r.mode}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900">{r.particulars}</div>
                <div className="text-xs text-slate-500">{r.category}</div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  {r.type === "IN" ? (
                    <span className="font-bold text-emerald-700">
                      + {formatCurrency(r.inAmount)}
                    </span>
                  ) : (
                    <span className="font-bold text-red-600">
                      - {formatCurrency(r.outAmount)}
                    </span>
                  )}
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">
                      Bal: {formatCurrency(r.balance)}
                    </span>
                    {r.deletable && (
                      <button
                        type="button"
                        onClick={() => handleDelete(r.id)}
                        className="p-1 text-red-500 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Particulars</th>
                    <th className="py-3 px-4">Mode</th>
                    <th className="py-3 px-4 text-right">Cash In</th>
                    <th className="py-3 px-4 text-right">Cash Out</th>
                    <th className="py-3 px-4 text-right">Balance</th>
                    <th className="py-3 px-4 print:hidden"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.entries.map((r) => (
                    <tr key={`${r.source}-${r.id}`}>
                      <td className="py-3 px-4 whitespace-nowrap">{formatDate(r.date)}</td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-600">{r.category}</td>
                      <td className="py-3 px-4 text-slate-900">{r.particulars}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                          {r.mode}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-emerald-700">
                        {r.inAmount > 0 ? formatCurrency(r.inAmount) : "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-red-600">
                        {r.outAmount > 0 ? formatCurrency(r.outAmount) : "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900">
                        {formatCurrency(r.balance)}
                      </td>
                      <td className="py-3 px-4 text-right print:hidden">
                        {r.deletable && (
                          <button
                            type="button"
                            onClick={() => handleDelete(r.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Delete manual entry"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Add Manual Cashbook Entry</h2>
            <form onSubmit={handleAdd} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as "IN" | "OUT" })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="IN">Cash In (Receipt / Capital)</option>
                    <option value="OUT">Cash Out (Withdrawal / Drawing)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    required
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="OPENING_BALANCE">Opening Balance</option>
                    <option value="OWNER_DRAWING">Owner Drawing</option>
                    <option value="DEPOSIT">Bank / Cash Deposit</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mode</label>
                  <select
                    value={form.mode}
                    onChange={(e) => setForm({ ...form, mode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Amount (₹) *</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="1"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description *
                </label>
                <input
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="e.g. Opening cash in hand"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Saving..." : "Save Entry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
