"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";

type InvoiceData = {
  client: {
    id: string;
    name: string;
    companyName: string | null;
    phone: string | null;
    address: string | null;
    gstNumber: string | null;
  };
  summary: {
    totalBilled: number;
    totalPaid: number;
    balanceDue: number;
    advanceBalance?: number;
  };
  tripLogs: {
    id: string;
    date: string;
    workLocation: string | null;
    workedHours: number;
    ratePerHour: number;
    totalRevenue: number;
    paidAmount: number;
    paymentStatus: string;
    jcb: { name: string; registrationNumber: string };
  }[];
};

type SettingsInfo = {
  companyName: string;
  ownerName: string;
  phone: string | null;
  address: string | null;
  gstNumber: string | null;
  upiId: string | null;
};

export default function ClientInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<InvoiceData | null>(null);
  const [biz, setBiz] = useState<SettingsInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`/api/clients/${id}`).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/settings").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([cData, sData]) => {
        setData(cData);
        setBiz(sData?.settings ?? null);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading invoice...</div>;
  if (!data) return <div className="p-8 text-sm text-slate-500">Client not found.</div>;

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <div className="flex items-center justify-between print:hidden">
        <Link
          href={`/clients/${id}`}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Ledger
        </Link>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          Print / Save PDF
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs print:border-0 print:shadow-none">
        <div className="flex flex-col sm:flex-row sm:justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {biz?.companyName || "JCB Fleet Pro"}
            </h1>
            {biz?.ownerName && <div className="text-xs text-slate-500">{biz.ownerName}</div>}
            {biz?.phone && <div className="text-xs text-slate-500">Phone: {biz.phone}</div>}
            {biz?.address && <div className="text-xs text-slate-500">{biz.address}</div>}
            {biz?.gstNumber && <div className="text-xs text-slate-500">GST: {biz.gstNumber}</div>}
          </div>
          <div className="sm:text-right">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-700">
              Statement / Invoice
            </div>
            <div className="text-sm font-semibold text-slate-900 mt-1">{data.client.name}</div>
            {data.client.companyName && (
              <div className="text-xs text-slate-500">{data.client.companyName}</div>
            )}
            {data.client.phone && (
              <div className="text-xs text-slate-500">Phone: {data.client.phone}</div>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Machine</th>
                <th className="py-2.5 px-3">Work Place</th>
                <th className="py-2.5 px-3">Hrs × Rate</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3 text-right">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.tripLogs.map((t) => {
                const due = Math.max(0, t.totalRevenue - t.paidAmount);
                return (
                  <tr key={t.id}>
                    <td className="py-2.5 px-3 whitespace-nowrap">{formatDate(t.date)}</td>
                    <td className="py-2.5 px-3">{t.jcb.name}</td>
                    <td className="py-2.5 px-3 text-slate-600">{t.workLocation || "—"}</td>
                    <td className="py-2.5 px-3">
                      {t.workedHours} × {formatCurrency(t.ratePerHour)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium">
                      {formatCurrency(t.totalRevenue)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-red-600">
                      {due > 0 ? formatCurrency(due) : "Paid"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-t border-slate-200 pt-5">
          <div className="text-xs text-slate-500">
            {biz?.upiId && (
              <div>
                <strong>UPI Payment ID:</strong> {biz.upiId}
              </div>
            )}
          </div>
          <div className="space-y-1 text-sm sm:text-right">
            <div>
              Total Billed: <strong>{formatCurrency(data.summary.totalBilled)}</strong>
            </div>
            <div className="text-emerald-700">
              Total Paid: <strong>{formatCurrency(data.summary.totalPaid)}</strong>
            </div>
            {(data.summary.advanceBalance ?? 0) > 0 && (
              <div className="text-amber-700">
                Advance Wallet: <strong>{formatCurrency(data.summary.advanceBalance)}</strong>
              </div>
            )}
            <div className="text-base font-bold text-red-600">
              Balance Due: {formatCurrency(data.summary.balanceDue)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
