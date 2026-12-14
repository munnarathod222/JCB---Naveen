"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Building2,
  Phone,
  MapPin,
  ArrowRight,
  Trash2,
  IndianRupee,
  Crown,
  Repeat,
  Pencil,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";

type ClientItem = {
  id: string;
  name: string;
  companyName: string | null;
  phone: string | null;
  address: string | null;
  gstNumber: string | null;
  creditLimit: number;
  advanceBalance: number;
  totalBilled: number;
  totalPaid: number;
  totalHours?: number;
  activeMonths?: number;
  balanceDue: number;
  dueTripsCount: number;
  tripCount: number;
};

export default function ClientsPage() {
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    companyName: "",
    phone: "",
    address: "",
    gstNumber: "",
    creditLimit: "50000",
  });

  const loadClients = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/clients");
      if (res.ok) setClients(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClients();
  }, []);

  const openEditClient = (c: ClientItem) => {
    setEditingClientId(c.id);
    setError("");
    setForm({
      name: c.name,
      companyName: c.companyName ?? "",
      phone: c.phone ?? "",
      address: c.address ?? "",
      gstNumber: c.gstNumber ?? "",
      creditLimit: String(c.creditLimit ?? 50000),
    });
    setShowAdd(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const url = editingClientId ? `/api/clients/${editingClientId}` : "/api/clients";
      const method = editingClientId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save client");
        return;
      }
      setShowAdd(false);
      setEditingClientId(null);
      setForm({ name: "", companyName: "", phone: "", address: "", gstNumber: "", creditLimit: "50000" });
      await loadClients();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete client "${name}" and all their trip/payment records?`)) return;
    await fetch(`/api/clients/${id}`, { method: "DELETE" });
    await loadClients();
  };

  const filtered = clients.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (c.companyName ?? "").toLowerCase().includes(q) ||
      (c.phone ?? "").toLowerCase().includes(q)
    );
  });

  const totalReceivable = clients.reduce((s, c) => s + c.balanceDue, 0);

  const mvpClient =
    clients.length > 0
      ? [...clients].sort((a, b) => b.totalBilled - a.totalBilled)[0]
      : null;
  const regularClient =
    clients.length > 0
      ? [...clients].sort(
          (a, b) =>
            b.tripCount - a.tripCount ||
            (b.activeMonths ?? 0) - (a.activeMonths ?? 0)
        )[0]
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Clients</h1>
          <p className="text-sm text-slate-500">
            Manage contractors &amp; sites, view billing totals, and open client ledgers.
          </p>
        </div>
        <button
          onClick={() => {
            setEditingClientId(null);
            setForm({ name: "", companyName: "", phone: "", address: "", gstNumber: "", creditLimit: "50000" });
            setShowAdd(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm shadow-sm transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Client
        </button>
      </div>

      {/* Client Analytics: MVP & Most Regular Customer */}
      {clients.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {mvpClient && mvpClient.totalBilled > 0 && (
            <Link
              href={`/clients/${mvpClient.id}`}
              className="bg-gradient-to-br from-amber-50 to-white border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3 hover:border-amber-400 transition-all shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                    Most Valuable Customer (MVP)
                  </div>
                  <div className="font-bold text-slate-900 text-base">{mvpClient.name}</div>
                  <div className="text-xs text-slate-500">
                    {mvpClient.totalHours ?? 0} hrs • {mvpClient.tripCount} trips
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-emerald-700">
                  {formatCurrency(mvpClient.totalBilled)}
                </div>
                <div className="text-[11px] text-slate-400">Lifetime Revenue</div>
              </div>
            </Link>
          )}

          {regularClient && regularClient.tripCount > 0 && (
            <Link
              href={`/clients/${regularClient.id}`}
              className="bg-gradient-to-br from-indigo-50 to-white border border-indigo-200 rounded-2xl p-4 flex items-center justify-between gap-3 hover:border-indigo-400 transition-all shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                  <Repeat className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                    Most Regular Customer
                  </div>
                  <div className="font-bold text-slate-900 text-base">{regularClient.name}</div>
                  <div className="text-xs text-slate-500">
                    {regularClient.activeMonths ?? 1} active month(s) •{" "}
                    {formatCurrency(regularClient.totalBilled)}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-indigo-700">
                  {regularClient.tripCount} trips
                </div>
                <div className="text-[11px] text-slate-400">Work Frequency</div>
              </div>
            </Link>
          )}
        </div>
      )}

      {/* Search & Summary Strip */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by client name, company, or phone..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/50 text-sm"
          />
        </div>
        <div className="flex items-center gap-5 text-sm">
          <div>
            <span className="text-slate-400 text-xs block">Total Clients</span>
            <span className="font-bold text-slate-900">{clients.length}</span>
          </div>
          <div className="h-7 w-px bg-slate-200" />
          <div>
            <span className="text-slate-400 text-xs block">Total Receivable</span>
            <span className="font-bold text-red-600">{formatCurrency(totalReceivable)}</span>
          </div>
        </div>
      </div>

      {/* Client Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Building2 className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="font-semibold text-slate-800">No clients found</h2>
          <p className="text-sm text-slate-500 mt-1">
            Add your first client or adjust your search filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="group bg-white border border-slate-200/90 rounded-2xl p-5 hover:border-amber-400 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="font-bold text-slate-900 text-base">{c.name}</h3>
                      {mvpClient?.id === c.id && c.totalBilled > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                          MVP
                        </span>
                      )}
                      {regularClient?.id === c.id && c.tripCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                          REGULAR
                        </span>
                      )}
                    </div>
                    {c.companyName && (
                      <p className="text-xs font-medium text-slate-500">{c.companyName}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openEditClient(c)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                      title="Edit client"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(c.id, c.name)}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Delete client"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1 text-xs text-slate-500 pt-1">
                  {c.phone && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>{c.phone}</span>
                    </div>
                  )}
                  {c.address && (
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span className="truncate">{c.address}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-3 text-xs">
                <div>
                  <div className="text-slate-400">Billed</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {formatCurrency(c.totalBilled)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Paid</div>
                  <div className="font-semibold text-emerald-700 mt-0.5">
                    {formatCurrency(c.totalPaid)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Due</div>
                  <div
                    className={`font-bold mt-0.5 ${
                      c.balanceDue > 0 ? "text-red-600" : "text-emerald-600"
                    }`}
                  >
                    {formatCurrency(c.balanceDue)}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  {c.tripCount} trip{c.tripCount === 1 ? "" : "s"}
                  {c.advanceBalance > 0 && (
                    <span className="ml-1.5 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold text-[11px]">
                      Wallet: {formatCurrency(c.advanceBalance)}
                    </span>
                  )}
                  {c.dueTripsCount > 0 && (
                    <span className="ml-1.5 px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold text-[11px]">
                      {c.dueTripsCount} due
                    </span>
                  )}
                </span>

                <Link
                  href={`/clients/${c.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-amber-600"
                >
                  <IndianRupee className="w-3.5 h-3.5 text-amber-600" />
                  Open Ledger
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              {editingClientId ? "Edit Client" : "Add New Client"}
            </h2>
            {error && <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">{error}</div>}
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Client Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Shree Infra Developers"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Company / Site
                  </label>
                  <input
                    value={form.companyName}
                    onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                    placeholder="Site / Firm name"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="9876543210"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Site address"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    GST Number (Optional)
                  </label>
                  <input
                    value={form.gstNumber}
                    onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                    placeholder="27AAAAA0000A1Z5"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Credit Limit (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.creditLimit}
                    onChange={(e) => setForm({ ...form, creditLimit: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm disabled:opacity-50"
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
