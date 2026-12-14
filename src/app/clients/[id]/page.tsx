"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, IndianRupee, Printer, Pencil, Trash2 } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";

type LedgerData = {
  client: {
    id: string;
    name: string;
    companyName: string | null;
    phone: string | null;
    address: string | null;
    gstNumber?: string | null;
    creditLimit: number;
    advanceBalance: number;
  };
  summary: {
    totalBilled: number;
    totalPaid: number;
    balanceDue: number;
    advanceBalance: number;
    creditLimit: number;
  };
  ledger: {
    id: string;
    date: string;
    type: "TRIP" | "PAYMENT";
    description: string;
    debit: number;
    credit: number;
    balance: number;
    status?: string;
    mode?: string;
    referenceNo?: string | null;
    notes?: string | null;
  }[];
};

export default function ClientLedgerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<LedgerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPay, setShowPay] = useState(false);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState("UPI");
  const [ref, setRef] = useState("");
  const [saving, setSaving] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    companyName: "",
    phone: "",
    address: "",
    gstNumber: "",
    creditLimit: "50000",
  });

  const [editingPayment, setEditingPayment] = useState<{
    id: string;
    amount: string;
    date: string;
    mode: string;
    referenceNo: string;
    notes: string;
  } | null>(null);

  const loadLedger = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${id}`);
      if (res.ok) {
        const json: LedgerData = await res.json();
        setData(json);
        setAmount(String(json.summary.balanceDue || ""));
        setEditForm({
          name: json.client.name,
          companyName: json.client.companyName ?? "",
          phone: json.client.phone ?? "",
          address: json.client.address ?? "",
          gstNumber: json.client.gstNumber ?? "",
          creditLimit: String(json.client.creditLimit ?? 50000),
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLedger();
  }, [id]);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: id,
          amount: Number(amount),
          mode,
          referenceNo: ref || null,
        }),
      });
      if (res.ok) {
        setShowPay(false);
        setRef("");
        await loadLedger();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEditClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/clients/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      if (res.ok) {
        setShowEdit(false);
        await loadLedger();
      }
    } finally {
      setSaving(false);
    }
  };

  const openEditPayment = (row: LedgerData["ledger"][number]) => {
    setEditingPayment({
      id: row.id,
      amount: String(row.credit),
      date: row.date.slice(0, 10),
      mode: row.mode || "UPI",
      referenceNo: row.referenceNo ?? "",
      notes: row.notes ?? "",
    });
  };

  const handleSavePaymentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayment) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/payments/${editingPayment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(editingPayment.amount),
          date: editingPayment.date,
          mode: editingPayment.mode,
          referenceNo: editingPayment.referenceNo || null,
          notes: editingPayment.notes || null,
        }),
      });
      if (res.ok) {
        setEditingPayment(null);
        await loadLedger();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePayment = async (paymentId: string, creditAmount: number) => {
    if (!confirm(`Delete accepted payment of ${formatCurrency(creditAmount)}? Trip dues will be recalculated.`)) {
      return;
    }
    const res = await fetch(`/api/payments/${paymentId}`, { method: "DELETE" });
    if (res.ok) {
      await loadLedger();
    }
  };

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading client ledger...</div>;
  if (!data) return <div className="p-8 text-sm text-slate-500">Client not found.</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/payments" className="p-2 rounded-lg border border-slate-200 bg-white">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{data.client.name} — Ledger</h1>
            <p className="text-sm text-slate-500">
              {data.client.companyName || ""} {data.client.phone ? `• ${data.client.phone}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowEdit(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
            Edit Client
          </button>
          <Link
            href={`/clients/${id}/invoice`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm"
          >
            <Printer className="w-4 h-4" />
            Statement PDF
          </Link>
          <button
            onClick={() => setShowPay(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm cursor-pointer"
          >
            <IndianRupee className="w-4 h-4" />
            Record Payment / Advance
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4">
          <div className="text-xs text-slate-500">Total Billed</div>
          <div className="text-base sm:text-xl font-bold text-slate-900 mt-1 truncate">
            {formatCurrency(data.summary.totalBilled)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4">
          <div className="text-xs text-slate-500">Total Paid</div>
          <div className="text-base sm:text-xl font-bold text-emerald-700 mt-1 truncate">
            {formatCurrency(data.summary.totalPaid)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4">
          <div className="text-xs text-slate-500">Balance Due</div>
          <div
            className={`text-base sm:text-xl font-bold mt-1 truncate ${
              data.summary.balanceDue > 0 ? "text-red-600" : "text-emerald-600"
            }`}
          >
            {formatCurrency(data.summary.balanceDue)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4">
          <div className="text-xs text-slate-500">Advance Wallet</div>
          <div className="text-base sm:text-xl font-bold text-amber-700 mt-1 truncate">
            {formatCurrency(data.summary.advanceBalance)}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {data.ledger.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500 text-center">
            No ledger entries yet.
          </div>
        ) : (
          <>
            {/* Mobile Ledger Cards */}
            <div className="md:hidden space-y-3">
              {data.ledger.map((row) => (
                <div
                  key={`${row.type}-${row.id}`}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 shadow-xs"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{formatDate(row.date)}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-semibold ${
                        row.type === "PAYMENT"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {row.type}
                    </span>
                  </div>
                  <div className="text-sm font-medium text-slate-800">{row.description}</div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    <div>
                      {row.debit > 0 ? (
                        <span className="text-slate-700 font-semibold">
                          Billed: {formatCurrency(row.debit)}
                        </span>
                      ) : (
                        <span className="text-emerald-700 font-semibold">
                          Paid: {formatCurrency(row.credit)}
                        </span>
                      )}
                    </div>
                    <div className="font-bold text-slate-900">
                      Bal: {formatCurrency(row.balance)}
                    </div>
                  </div>
                  {row.type === "PAYMENT" && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => openEditPayment(row)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePayment(row.id, row.credit)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Ledger Table */}
            <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Particulars</th>
                      <th className="py-3 px-4 text-right">Billed (Debit)</th>
                      <th className="py-3 px-4 text-right">Paid (Credit)</th>
                      <th className="py-3 px-4 text-right">Running Balance</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.ledger.map((row) => (
                      <tr key={`${row.type}-${row.id}`}>
                        <td className="py-3 px-4 whitespace-nowrap">{formatDate(row.date)}</td>
                        <td className="py-3 px-4">{row.description}</td>
                        <td className="py-3 px-4 text-right font-medium text-slate-900">
                          {row.debit > 0 ? formatCurrency(row.debit) : "—"}
                        </td>
                        <td className="py-3 px-4 text-right font-medium text-emerald-700">
                          {row.credit > 0 ? formatCurrency(row.credit) : "—"}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900">
                          {formatCurrency(row.balance)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {row.type === "PAYMENT" ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditPayment(row)}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                                title="Edit payment"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeletePayment(row.id, row.credit)}
                                className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                                title="Delete payment"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-300">—</span>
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
      </div>

      {editingPayment && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-slate-900 text-lg">Edit Accepted Payment</h3>
            <form onSubmit={handleSavePaymentEdit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Amount (₹)</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={editingPayment.amount}
                    onChange={(e) =>
                      setEditingPayment((p) => (p ? { ...p, amount: e.target.value } : p))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    required
                    type="date"
                    value={editingPayment.date}
                    onChange={(e) =>
                      setEditingPayment((p) => (p ? { ...p, date: e.target.value } : p))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Mode</label>
                <select
                  value={editingPayment.mode}
                  onChange={(e) =>
                    setEditingPayment((p) => (p ? { ...p, mode: e.target.value } : p))
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="UPI">UPI</option>
                  <option value="CASH">CASH</option>
                  <option value="BANK_TRANSFER">BANK TRANSFER</option>
                  <option value="CHEQUE">CHEQUE</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Reference / UTR</label>
                <input
                  value={editingPayment.referenceNo}
                  onChange={(e) =>
                    setEditingPayment((p) => (p ? { ...p, referenceNo: e.target.value } : p))
                  }
                  placeholder="Optional UTR / Cheque #"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <input
                  value={editingPayment.notes}
                  onChange={(e) =>
                    setEditingPayment((p) => (p ? { ...p, notes: e.target.value } : p))
                  }
                  placeholder="Optional note"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPayment(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPay && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 shadow-xl space-y-4">
            <h3 className="font-bold text-slate-900">Record Client Payment</h3>
            <form onSubmit={handlePay} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Amount (₹)</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Mode</label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="UPI">UPI</option>
                  <option value="CASH">CASH</option>
                  <option value="BANK_TRANSFER">BANK TRANSFER</option>
                  <option value="CHEQUE">CHEQUE</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Reference</label>
                <input
                  value={ref}
                  onChange={(e) => setRef(e.target.value)}
                  placeholder="Optional UTR / Cheque #"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPay(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-amber-400 text-slate-950 font-semibold text-sm"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEdit && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="font-bold text-slate-900">Edit Client</h3>
            <form onSubmit={handleEditClient} className="space-y-3">
              <input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                placeholder="Client Name *"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={editForm.companyName}
                  onChange={(e) => setEditForm({ ...editForm, companyName: e.target.value })}
                  placeholder="Company / Site"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  placeholder="Phone"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <input
                value={editForm.address}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                placeholder="Address"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={editForm.gstNumber}
                  onChange={(e) => setEditForm({ ...editForm, gstNumber: e.target.value })}
                  placeholder="GST #"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="number"
                  min="0"
                  value={editForm.creditLimit}
                  onChange={(e) => setEditForm({ ...editForm, creditLimit: e.target.value })}
                  placeholder="Credit Limit ₹"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEdit(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-semibold text-sm"
                >
                  {saving ? "Saving..." : "Save Client"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
