"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  FileCheck2,
  MessageCircle,
  Printer,
  Trash2,
  Pencil,
  ArrowRightCircle,
  Calculator,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";

type Quote = {
  id: string;
  quoteNumber: string;
  clientId: string | null;
  clientName: string;
  clientPhone: string | null;
  jcbId: string | null;
  workLocation: string | null;
  scopeOfWork: string | null;
  estimatedHours: number;
  ratePerHour: number;
  mobilizationFee: number;
  gstPercent: number;
  totalAmount: number;
  validUntil: string | null;
  status: string;
  notes: string | null;
  createdAt: string;
};

type ClientOpt = { id: string; name: string; phone: string | null };
type JcbOpt = {
  id: string;
  name: string;
  registrationNumber: string;
  defaultHourlyRate: number;
};

export default function QuotesPage() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [clients, setClients] = useState<ClientOpt[]>([]);
  const [jcbs, setJcbs] = useState<JcbOpt[]>([]);
  const [companyName, setCompanyName] = useState("JCB Fleet Pro");
  const [companyPhone, setCompanyPhone] = useState("");
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [printQuote, setPrintQuote] = useState<Quote | null>(null);

  const [form, setForm] = useState({
    clientId: "",
    clientName: "",
    clientPhone: "",
    jcbId: "",
    workLocation: "",
    scopeOfWork: "",
    estimatedHours: "8",
    ratePerHour: "1200",
    mobilizationFee: "0",
    gstPercent: "0",
    validUntil: "",
    status: "DRAFT",
    notes: "",
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/quotes");
      if (res.ok) {
        const data = await res.json();
        setQuotes(data.quotes || []);
        setClients(data.clients || []);
        setJcbs(data.jcbs || []);
        if (data.settings?.companyName) setCompanyName(data.settings.companyName);
        if (data.settings?.phone) setCompanyPhone(data.settings.phone);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const liveSubtotal =
    Number(form.estimatedHours || 0) * Number(form.ratePerHour || 0) +
    Number(form.mobilizationFee || 0);
  const liveTotal =
    Math.round(liveSubtotal * (1 + Number(form.gstPercent || 0) / 100) * 100) / 100;

  const openCreate = () => {
    setEditingId(null);
    const defaultJcb = jcbs[0];
    setForm({
      clientId: "",
      clientName: "",
      clientPhone: "",
      jcbId: defaultJcb?.id || "",
      workLocation: "",
      scopeOfWork: "",
      estimatedHours: "8",
      ratePerHour: String(defaultJcb?.defaultHourlyRate || 1200),
      mobilizationFee: "0",
      gstPercent: "0",
      validUntil: "",
      status: "DRAFT",
      notes: "",
    });
    setShowModal(true);
  };

  const openEdit = (q: Quote) => {
    setEditingId(q.id);
    setForm({
      clientId: q.clientId || "",
      clientName: q.clientName,
      clientPhone: q.clientPhone || "",
      jcbId: q.jcbId || "",
      workLocation: q.workLocation || "",
      scopeOfWork: q.scopeOfWork || "",
      estimatedHours: String(q.estimatedHours),
      ratePerHour: String(q.ratePerHour),
      mobilizationFee: String(q.mobilizationFee),
      gstPercent: String(q.gstPercent),
      validUntil: q.validUntil ? q.validUntil.slice(0, 10) : "",
      status: q.status,
      notes: q.notes || "",
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/quotes", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...form } : form),
      });
      if (res.ok) {
        setShowModal(false);
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (q: Quote) => {
    if (!confirm(`Delete quote ${q.quoteNumber} for ${q.clientName}?`)) return;
    await fetch(`/api/quotes?id=${q.id}`, { method: "DELETE" });
    await loadData();
  };

  const handleConvert = async (q: Quote) => {
    if (!confirm(`Convert quote ${q.quoteNumber} into an active Trip Log?`)) return;
    const res = await fetch("/api/quotes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: q.id, action: "CONVERT" }),
    });
    if (!res.ok) {
      const err = await res.json();
      alert(err.error || "Conversion failed");
      return;
    }
    await loadData();
    alert("Quote converted into a Trip Log!");
  };

  const sendWhatsAppQuote = (q: Quote) => {
    const jcb = jcbs.find((j) => j.id === q.jcbId);
    const lines = [
      `Hello ${q.clientName},`,
      `Quotation *${q.quoteNumber}* from *${companyName}*:`,
      "",
      ...(jcb ? [`- Machine: ${jcb.name} (${jcb.registrationNumber})`] : []),
      ...(q.workLocation ? [`- Work Site: ${q.workLocation}`] : []),
      ...(q.scopeOfWork ? [`- Scope: ${q.scopeOfWork}`] : []),
      `- Est. Work: ${q.estimatedHours} hrs × ${formatCurrency(q.ratePerHour)}/hr`,
      ...(q.mobilizationFee > 0
        ? [`- Shifting / Mobilization: ${formatCurrency(q.mobilizationFee)}`]
        : []),
      ...(q.gstPercent > 0 ? [`- GST: ${q.gstPercent}%`] : []),
      `- *Estimated Total: ${formatCurrency(q.totalAmount)}*`,
      ...(q.validUntil ? [`- Valid Until: ${formatDate(q.validUntil)}`] : []),
      ...(q.notes ? ["", `Note: ${q.notes}`] : []),
      "",
      `Please confirm to schedule the machine.${companyPhone ? ` Call: ${companyPhone}` : ""}`,
    ];
    const digits = (q.clientPhone || "").replace(/\D/g, "");
    const phone = digits.length === 10 ? `91${digits}` : digits.length >= 11 ? digits : "";
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`
      : `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank");
  };

  const handlePrintQuote = (q: Quote) => {
    setPrintQuote(q);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Instant Quote Maker</h1>
          <p className="text-sm text-slate-500">
            Create professional JCB work estimates, send on WhatsApp, print PDF, or convert to Trip Logs.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Quote
        </button>
      </div>

      {/* Printable Quote Sheet (visible only when printing a selected quote) */}
      {printQuote && (
        <div className="hidden print:block bg-white p-8 space-y-6 border border-slate-300 rounded-xl">
          <div className="flex justify-between items-start border-b border-slate-300 pb-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{companyName}</h1>
              {companyPhone && <p className="text-sm text-slate-600">Phone: {companyPhone}</p>}
            </div>
            <div className="text-right">
              <div className="text-lg font-bold text-amber-700">QUOTATION</div>
              <div className="text-sm font-mono">{printQuote.quoteNumber}</div>
              <div className="text-xs text-slate-500">
                Date: {formatDate(printQuote.createdAt)}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase">Quoted To</div>
              <div className="font-bold text-slate-900">{printQuote.clientName}</div>
              {printQuote.clientPhone && <div>{printQuote.clientPhone}</div>}
              {printQuote.workLocation && <div>Site: {printQuote.workLocation}</div>}
            </div>
            <div className="text-right">
              <div className="text-xs font-semibold text-slate-500 uppercase">Machine</div>
              <div className="font-bold text-slate-900">
                {jcbs.find((j) => j.id === printQuote.jcbId)?.name || "JCB Excavator"}
              </div>
              {printQuote.validUntil && (
                <div className="text-xs text-slate-500">
                  Valid Until: {formatDate(printQuote.validUntil)}
                </div>
              )}
            </div>
          </div>
          <table className="w-full text-sm border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 p-2 text-left">Description</th>
                <th className="border border-slate-300 p-2 text-right">Qty / Hrs</th>
                <th className="border border-slate-300 p-2 text-right">Rate</th>
                <th className="border border-slate-300 p-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-300 p-2">
                  {printQuote.scopeOfWork || "JCB Earthmoving & Excavation Work"}
                </td>
                <td className="border border-slate-300 p-2 text-right">
                  {printQuote.estimatedHours} hrs
                </td>
                <td className="border border-slate-300 p-2 text-right">
                  {formatCurrency(printQuote.ratePerHour)}
                </td>
                <td className="border border-slate-300 p-2 text-right">
                  {formatCurrency(printQuote.estimatedHours * printQuote.ratePerHour)}
                </td>
              </tr>
              {printQuote.mobilizationFee > 0 && (
                <tr>
                  <td className="border border-slate-300 p-2" colSpan={3}>
                    Shifting / Mobilization Charges
                  </td>
                  <td className="border border-slate-300 p-2 text-right">
                    {formatCurrency(printQuote.mobilizationFee)}
                  </td>
                </tr>
              )}
              {printQuote.gstPercent > 0 && (
                <tr>
                  <td className="border border-slate-300 p-2" colSpan={3}>
                    GST ({printQuote.gstPercent}%)
                  </td>
                  <td className="border border-slate-300 p-2 text-right">
                    {formatCurrency(
                      ((printQuote.estimatedHours * printQuote.ratePerHour +
                        printQuote.mobilizationFee) *
                        printQuote.gstPercent) /
                        100
                    )}
                  </td>
                </tr>
              )}
              <tr className="font-bold bg-amber-50">
                <td className="border border-slate-300 p-2 text-right" colSpan={3}>
                  Estimated Total
                </td>
                <td className="border border-slate-300 p-2 text-right">
                  {formatCurrency(printQuote.totalAmount)}
                </td>
              </tr>
            </tbody>
          </table>
          {printQuote.notes && (
            <div className="text-xs text-slate-600">
              <strong>Terms &amp; Notes:</strong> {printQuote.notes}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-sm text-slate-500 print:hidden">Loading quotes...</div>
      ) : quotes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3 print:hidden">
          <FileCheck2 className="w-10 h-10 text-amber-500 mx-auto" />
          <p className="text-sm text-slate-500">No quotations created yet.</p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Create First Quote
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 print:hidden">
          {quotes.map((q) => {
            const jcb = jcbs.find((j) => j.id === q.jcbId);
            return (
              <div
                key={q.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono font-semibold text-amber-700">
                        {q.quoteNumber}
                      </span>
                      <h3 className="font-bold text-slate-900 text-base">{q.clientName}</h3>
                      {q.clientPhone && (
                        <div className="text-xs text-slate-500">{q.clientPhone}</div>
                      )}
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        q.status === "CONVERTED"
                          ? "bg-emerald-100 text-emerald-700"
                          : q.status === "APPROVED"
                          ? "bg-indigo-100 text-indigo-700"
                          : q.status === "SENT"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {q.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1 bg-slate-50 rounded-xl p-3">
                    {jcb && (
                      <div>
                        Machine: <strong>{jcb.name}</strong>
                      </div>
                    )}
                    {q.workLocation && <div>Site: {q.workLocation}</div>}
                    <div>
                      Estimate: {q.estimatedHours} hrs × {formatCurrency(q.ratePerHour)}/hr
                      {q.mobilizationFee > 0 && ` + ${formatCurrency(q.mobilizationFee)} shifting`}
                    </div>
                    <div className="text-base font-bold text-slate-900 pt-1">
                      Total: {formatCurrency(q.totalAmount)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => sendWhatsAppQuote(q)}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrintQuote(q)}
                    className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    title="Print / Save PDF"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                  {q.status !== "CONVERTED" && (
                    <button
                      type="button"
                      onClick={() => handleConvert(q)}
                      className="p-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 cursor-pointer"
                      title="Convert Quote to Trip Log"
                    >
                      <ArrowRightCircle className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(q)}
                    className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    title="Edit quote"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(q)}
                    className="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                    title="Delete quote"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto print:hidden">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 my-8">
            <h2 className="text-lg font-bold text-slate-900">
              {editingId ? "Edit Quotation" : "Create Instant Quote"}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pick Existing Client (Optional)
                </label>
                <select
                  value={form.clientId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    const cl = clients.find((c) => c.id === cid);
                    setForm((f) => ({
                      ...f,
                      clientId: cid,
                      clientName: cl ? cl.name : f.clientName,
                      clientPhone: cl?.phone ?? f.clientPhone,
                    }));
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                >
                  <option value="">Walk-in / New Client</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.phone ? `(${c.phone})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Client Name *
                  </label>
                  <input
                    required
                    value={form.clientName}
                    onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    WhatsApp / Phone
                  </label>
                  <input
                    value={form.clientPhone}
                    onChange={(e) => setForm({ ...form, clientPhone: e.target.value })}
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    JCB Machine
                  </label>
                  <select
                    value={form.jcbId}
                    onChange={(e) => {
                      const jcb = jcbs.find((j) => j.id === e.target.value);
                      setForm((f) => ({
                        ...f,
                        jcbId: e.target.value,
                        ratePerHour: jcb ? String(jcb.defaultHourlyRate) : f.ratePerHour,
                      }));
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="">Any Available JCB</option>
                    {jcbs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.name} ({j.registrationNumber})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Work Site / Place
                  </label>
                  <input
                    value={form.workLocation}
                    onChange={(e) => setForm({ ...form, workLocation: e.target.value })}
                    placeholder="e.g. Nagaram"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Scope of Work
                </label>
                <input
                  value={form.scopeOfWork}
                  onChange={(e) => setForm({ ...form, scopeOfWork: e.target.value })}
                  placeholder="e.g. Foundation digging, trenching, leveling"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Est. Hrs</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={form.estimatedHours}
                    onChange={(e) => setForm({ ...form, estimatedHours: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Rate (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.ratePerHour}
                    onChange={(e) => setForm({ ...form, ratePerHour: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Shifting ₹</label>
                  <input
                    type="number"
                    min="0"
                    value={form.mobilizationFee}
                    onChange={(e) => setForm({ ...form, mobilizationFee: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">GST %</label>
                  <input
                    type="number"
                    min="0"
                    max="28"
                    value={form.gstPercent}
                    onChange={(e) => setForm({ ...form, gstPercent: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                  <Calculator className="w-4 h-4" /> Estimated Quote Total
                </span>
                <span className="text-lg font-bold text-slate-900">
                  {formatCurrency(liveTotal)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Valid Until</label>
                  <input
                    type="date"
                    value={form.validUntil}
                    onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="DRAFT">DRAFT</option>
                    <option value="SENT">SENT</option>
                    <option value="APPROVED">APPROVED</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Terms / Notes
                </label>
                <input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="e.g. Diesel included, minimum 4 hrs billing"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Saving..." : editingId ? "Update Quote" : "Save Quote"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
