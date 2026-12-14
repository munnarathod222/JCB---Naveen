"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  IndianRupee,
  ArrowRight,
  MessageCircle,
  Share2,
  Download,
  X,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  buildPaymentReminderText,
  buildWhatsAppReminderUrl,
  type PaymentDetailsInfo,
} from "@/lib/whatsapp";

type DueTrip = {
  id: string;
  date: string;
  dueDate: string | null;
  workLocation?: string | null;
  workedHours?: number;
  ratePerHour?: number;
  totalRevenue: number;
  paidAmount: number;
  paymentStatus: string;
  client: { id: string; name: string; phone: string | null };
  jcb: { id: string; name: string };
};

type ClientSummary = {
  id: string;
  name: string;
  companyName: string | null;
  phone: string | null;
  totalBilled: number;
  totalPaid: number;
  balanceDue: number;
  dueTripsCount: number;
  tripCount: number;
};

export default function PaymentsAndLedgerPage() {
  const [tab, setTab] = useState<"dues" | "ledger">("dues");
  const [dueTrips, setDueTrips] = useState<DueTrip[]>([]);
  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [settings, setSettings] = useState<PaymentDetailsInfo>({
    upiId: null,
    upiNumber: null,
    upiQrUrl: null,
    bankName: null,
    accountHolder: null,
    accountNumber: null,
    ifscCode: null,
    companyName: "JCB Fleet Pro",
  });
  const [requestTrip, setRequestTrip] = useState<{ trip: DueTrip; due: number } | null>(null);
  const [loading, setLoading] = useState(true);

  const [payModal, setPayModal] = useState<{
    clientId: string;
    clientName: string;
    tripLogId?: string;
    maxAmount: number;
  } | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMode, setPayMode] = useState("UPI");
  const [payRef, setPayRef] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [pRes, cRes, sRes] = await Promise.all([
        fetch("/api/payments"),
        fetch("/api/clients"),
        fetch("/api/settings"),
      ]);
      if (pRes.ok) {
        const pData = await pRes.json();
        setDueTrips(pData.dueTrips);
      }
      if (cRes.ok) {
        setClients(await cRes.json());
      }
      if (sRes.ok) {
        const sData = await sRes.json();
        if (sData?.settings) {
          setSettings({
            upiId: sData.settings.upiId ?? null,
            upiNumber: sData.settings.upiNumber ?? null,
            upiQrUrl: sData.settings.upiQrUrl ?? null,
            bankName: sData.settings.bankName ?? null,
            accountHolder: sData.settings.accountHolder ?? null,
            accountNumber: sData.settings.accountNumber ?? null,
            ifscCode: sData.settings.ifscCode ?? null,
            companyName: sData.settings.companyName ?? "JCB Fleet Pro",
          });
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const totalDueAmount = dueTrips.reduce(
    (sum, t) => sum + Math.max(0, t.totalRevenue - t.paidAmount),
    0
  );

  const openPayModal = (
    clientId: string,
    clientName: string,
    dueAmount: number,
    tripLogId?: string
  ) => {
    setPayModal({ clientId, clientName, tripLogId, maxAmount: dueAmount });
    setPayAmount(String(dueAmount));
    setPayMode("UPI");
    setPayRef("");
  };

  const handleShareWithQr = async () => {
    if (!requestTrip) return;
    const { trip, due } = requestTrip;
    const text = buildPaymentReminderText({
      clientName: trip.client.name,
      dueAmount: due,
      jcbName: trip.jcb.name,
      tripDate: trip.date,
      workLocation: trip.workLocation,
      workedHours: trip.workedHours,
      ratePerHour: trip.ratePerHour,
      ...settings,
    });
    if (settings.upiQrUrl && navigator.share) {
      try {
        const res = await fetch(settings.upiQrUrl);
        const blob = await res.blob();
        const file = new File([blob], "upi-qr.webp", { type: blob.type || "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], text, title: "Payment Request" });
          return;
        }
      } catch {
        // Fallback to WhatsApp link
      }
    }
    window.open(
      buildWhatsAppReminderUrl({
        phone: trip.client.phone,
        clientName: trip.client.name,
        dueAmount: due,
        jcbName: trip.jcb.name,
        tripDate: trip.date,
        workLocation: trip.workLocation,
        workedHours: trip.workedHours,
        ratePerHour: trip.ratePerHour,
        ...settings,
      }),
      "_blank"
    );
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal) return;
    setSaving(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: payModal.clientId,
          tripLogId: payModal.tripLogId || null,
          amount: Number(payAmount),
          mode: payMode,
          referenceNo: payRef || null,
        }),
      });
      if (res.ok) {
        setPayModal(null);
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Payment Requests &amp; Client Ledger</h1>
        <p className="text-sm text-slate-500">
          Track unpaid revenue marked as DUE, receive alerts, and inspect all-client ledgers.
        </p>
      </div>

      {/* Due Alert Banner */}
      {dueTrips.length > 0 ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-red-900 text-sm">
                Payment Alert: {dueTrips.length} trip(s) pending payment
              </div>
              <div className="text-xs text-red-700">
                Total outstanding balance across clients:{" "}
                <strong>{formatCurrency(totalDueAmount)}</strong>
              </div>
            </div>
          </div>
        </div>
      ) : (
        !loading && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-emerald-800 text-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            All trip revenues are fully paid. No pending dues!
          </div>
        )
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setTab("dues")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
            tab === "dues"
              ? "border-amber-500 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Due Payment Requests ({dueTrips.length})
        </button>
        <button
          onClick={() => setTab("ledger")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
            tab === "ledger"
              ? "border-amber-500 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          All-Client Ledger ({clients.length})
        </button>
      </div>

      {loading ? (
        <div className="p-8 text-sm text-slate-500">Loading...</div>
      ) : tab === "dues" ? (
        <div className="space-y-3">
          {dueTrips.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500 text-center">
              No pending dues.
            </div>
          ) : (
            <>
              {/* Mobile Due Cards */}
              <div className="md:hidden space-y-3">
                {dueTrips.map((t) => {
                  const due = Math.max(0, t.totalRevenue - t.paidAmount);
                  const overdue = t.dueDate && new Date(t.dueDate).getTime() < Date.now();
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
                            {t.jcb.name} • {formatDate(t.date)}
                          </div>
                        </div>
                        <span className="font-bold text-red-600 text-base">
                          {formatCurrency(due)}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-2.5 text-xs">
                        <div>
                          <div className="text-slate-400">Billed</div>
                          <div className="font-semibold mt-0.5">
                            {formatCurrency(t.totalRevenue)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Paid</div>
                          <div className="font-semibold text-emerald-700 mt-0.5">
                            {formatCurrency(t.paidAmount)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Due Date</div>
                          <div
                            className={`font-semibold mt-0.5 ${
                              overdue ? "text-red-600" : "text-slate-700"
                            }`}
                          >
                            {t.dueDate ? formatDate(t.dueDate) : "—"}
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => openPayModal(t.client.id, t.client.name, due, t.id)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                        >
                          <IndianRupee className="w-3.5 h-3.5" />
                          Collect
                        </button>
                        <button
                          type="button"
                          onClick={() => setRequestTrip({ trip: t, due })}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Request
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Due Table */}
              <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Trip Date</th>
                        <th className="py-3 px-4">Client</th>
                        <th className="py-3 px-4">Machine</th>
                        <th className="py-3 px-4">Total Billed</th>
                        <th className="py-3 px-4">Paid</th>
                        <th className="py-3 px-4">Due Amount</th>
                        <th className="py-3 px-4">Due Date</th>
                        <th className="py-3 px-4">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dueTrips.map((t) => {
                        const due = Math.max(0, t.totalRevenue - t.paidAmount);
                        const overdue =
                          t.dueDate && new Date(t.dueDate).getTime() < Date.now();
                        return (
                          <tr key={t.id}>
                            <td className="py-3 px-4 whitespace-nowrap">{formatDate(t.date)}</td>
                            <td className="py-3 px-4">
                              <Link
                                href={`/clients/${t.client.id}`}
                                className="font-semibold text-amber-700 hover:underline"
                              >
                                {t.client.name}
                              </Link>
                              {t.client.phone && (
                                <div className="text-xs text-slate-400">{t.client.phone}</div>
                              )}
                            </td>
                            <td className="py-3 px-4">{t.jcb.name}</td>
                            <td className="py-3 px-4">{formatCurrency(t.totalRevenue)}</td>
                            <td className="py-3 px-4 text-emerald-700">
                              {formatCurrency(t.paidAmount)}
                            </td>
                            <td className="py-3 px-4 font-bold text-red-600">
                              {formatCurrency(due)}
                            </td>
                            <td className="py-3 px-4">
                              {t.dueDate ? (
                                <span
                                  className={`text-xs font-semibold ${
                                    overdue ? "text-red-600" : "text-slate-600"
                                  }`}
                                >
                                  {formatDate(t.dueDate)} {overdue ? "(Overdue)" : ""}
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() =>
                                    openPayModal(t.client.id, t.client.name, due, t.id)
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                                >
                                  <IndianRupee className="w-3 h-3" />
                                  Collect
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRequestTrip({ trip: t, due })}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                                  title="Request Payment via WhatsApp & QR"
                                >
                                  <MessageCircle className="w-3 h-3" />
                                  Request
                                </button>
                              </div>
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
      ) : (
        <div className="space-y-3">
          {clients.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500 text-center">
              No clients yet.
            </div>
          ) : (
            <>
              {/* Mobile Ledger Cards */}
              <div className="md:hidden space-y-3">
                {clients.map((c) => (
                  <Link
                    key={c.id}
                    href={`/clients/${c.id}`}
                    className="block bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-900">{c.name}</div>
                        <div className="text-xs text-slate-400">
                          {c.companyName || c.phone || `${c.tripCount} trips`}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-amber-600" />
                    </div>
                    <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-2.5 text-xs">
                      <div>
                        <div className="text-slate-400">Billed</div>
                        <div className="font-semibold mt-0.5">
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
                          {c.balanceDue > 0 ? formatCurrency(c.balanceDue) : "Settled"}
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Desktop Ledger Table */}
              <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Client</th>
                        <th className="py-3 px-4">Trips</th>
                        <th className="py-3 px-4">Total Billed</th>
                        <th className="py-3 px-4">Total Paid</th>
                        <th className="py-3 px-4">Balance Due</th>
                        <th className="py-3 px-4">Ledger</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {clients.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{c.name}</div>
                            <div className="text-xs text-slate-400">
                              {c.companyName || c.phone || "—"}
                            </div>
                          </td>
                          <td className="py-3 px-4">{c.tripCount}</td>
                          <td className="py-3 px-4 font-medium">
                            {formatCurrency(c.totalBilled)}
                          </td>
                          <td className="py-3 px-4 text-emerald-700 font-medium">
                            {formatCurrency(c.totalPaid)}
                          </td>
                          <td className="py-3 px-4">
                            {c.balanceDue > 0 ? (
                              <span className="font-bold text-red-600">
                                {formatCurrency(c.balanceDue)}
                              </span>
                            ) : (
                              <span className="text-emerald-600 font-semibold">Settled</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <Link
                              href={`/clients/${c.id}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline"
                            >
                              View Ledger <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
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
      )}

      {payModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 shadow-xl space-y-4">
            <h3 className="font-bold text-slate-900">Record Payment — {payModal.clientName}</h3>
            <form onSubmit={handleRecordPayment} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Amount (₹) *
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="1"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Payment Mode
                </label>
                <select
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="UPI">UPI</option>
                  <option value="CASH">CASH</option>
                  <option value="BANK_TRANSFER">BANK TRANSFER</option>
                  <option value="CHEQUE">CHEQUE</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reference / UTR
                </label>
                <input
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayModal(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm"
                >
                  {saving ? "Saving..." : "Save Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {requestTrip && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                Request Payment — {requestTrip.trip.client.name}
              </h3>
              <button
                onClick={() => setRequestTrip(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-900">Balance Due</span>
              <span className="text-lg font-bold text-slate-900">
                {formatCurrency(requestTrip.due)}
              </span>
            </div>

            {settings.upiQrUrl && (
              <div className="flex flex-col items-center gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50">
                <img
                  src={settings.upiQrUrl}
                  alt="UPI QR Code"
                  className="w-40 h-40 object-contain rounded-lg bg-white p-1"
                />
                <a
                  href={settings.upiQrUrl}
                  download="upi-qr.webp"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download QR Image
                </a>
              </div>
            )}

            <pre className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-wrap font-sans max-h-44 overflow-y-auto">
              {buildPaymentReminderText({
                clientName: requestTrip.trip.client.name,
                dueAmount: requestTrip.due,
                jcbName: requestTrip.trip.jcb.name,
                tripDate: requestTrip.trip.date,
                workLocation: requestTrip.trip.workLocation,
                workedHours: requestTrip.trip.workedHours,
                ratePerHour: requestTrip.trip.ratePerHour,
                ...settings,
              })}
            </pre>

            <div className="flex flex-col sm:flex-row gap-2">
              {settings.upiQrUrl && (
                <button
                  type="button"
                  onClick={handleShareWithQr}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  Share QR + Details
                </button>
              )}
              <a
                href={buildWhatsAppReminderUrl({
                  phone: requestTrip.trip.client.phone,
                  clientName: requestTrip.trip.client.name,
                  dueAmount: requestTrip.due,
                  jcbName: requestTrip.trip.jcb.name,
                  tripDate: requestTrip.trip.date,
                  workLocation: requestTrip.trip.workLocation,
                  workedHours: requestTrip.trip.workedHours,
                  ratePerHour: requestTrip.trip.ratePerHour,
                  ...settings,
                })}
                target="_blank"
                rel="noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                <MessageCircle className="w-4 h-4" />
                Open WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
