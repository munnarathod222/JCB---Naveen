"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Truck,
  IndianRupee,
  Wallet,
  TrendingUp,
  FileWarning,
  CalendarClock,
  ArrowRight,
  Clock,
  CheckCircle2,
  Building2,
  Users,
  Wrench,
  MessageCircle,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { buildWhatsAppReminderUrl } from "@/lib/whatsapp";

type DashboardData = {
  today?: {
    revenue: number;
    hours: number;
    tripsCount: number;
    expenses: number;
    collected: number;
    net: number;
  };
  kpis: {
    totalRevenue: number;
    pendingDues: number;
    totalExpenses: number;
    netProfit: number;
    activeJcbs: number;
    totalJcbs: number;
  };
  alerts: {
    dueAlerts: {
      id: string;
      clientId: string;
      clientName: string;
      clientPhone: string | null;
      jcbName: string;
      workLocation: string | null;
      workedHours: number;
      ratePerHour: number;
      dueAmount: number;
      dueDate: string | null;
      date: string;
    }[];
    docAlerts: {
      id: string;
      ownerType: "JCB" | "EMPLOYEE";
      ownerId: string;
      ownerName: string;
      docType: string;
      status: { label: string; tone: string };
    }[];
    emiAlerts: {
      id: string;
      name: string;
      emiAmount: number;
      emiDueDay: number;
    }[];
    serviceAlerts?: {
      jcbId: string;
      jcbName: string;
      interval: number;
      title: string;
      hoursRemaining: number;
      status: "OVERDUE" | "DUE_SOON";
    }[];
  };
  settings?: {
    upiId: string | null;
    upiNumber?: string | null;
    upiQrUrl?: string | null;
    bankName?: string | null;
    accountHolder?: string | null;
    accountNumber?: string | null;
    ifscCode?: string | null;
    companyName: string;
  };
  recentTrips: {
    id: string;
    date: string;
    workedHours: number;
    totalRevenue: number;
    paymentStatus: string;
    jcb: { name: string };
    client: { id: string; name: string };
  }[];
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = () => {
    fetch("/api/dashboard")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
    const handler = () => loadDashboard();
    window.addEventListener("jcb:data-updated", handler);
    return () => window.removeEventListener("jcb:data-updated", handler);
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 bg-white rounded-2xl border border-slate-200 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-32 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return <div className="p-8 text-sm text-slate-500">Failed to load dashboard.</div>;

  const { kpis, alerts, recentTrips, settings } = data;
  const serviceAlerts = alerts.serviceAlerts ?? [];
  const totalAlerts =
    alerts.dueAlerts.length +
    alerts.docAlerts.length +
    alerts.emiAlerts.length +
    serviceAlerts.length;
  const collectionRate =
    kpis.totalRevenue > 0
      ? Math.round(((kpis.totalRevenue - kpis.pendingDues) / kpis.totalRevenue) * 100)
      : 100;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-slate-800 text-white p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-amber-400/15 text-amber-300 text-[11px] font-semibold mb-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            Live Fleet Overview
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Operations &amp; Accounts</h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Monitor machine hours, pending dues, docs, and expenses.
          </p>
        </div>

        <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-2">
          <Link
            href="/jcbs"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-medium transition-colors"
          >
            <Truck className="w-3.5 h-3.5 text-amber-400" />
            JCBs
          </Link>
          <Link
            href="/clients"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-medium transition-colors"
          >
            <Building2 className="w-3.5 h-3.5 text-amber-400" />
            Clients
          </Link>
          <Link
            href="/employees/attendance"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-medium transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-amber-400" />
            Staff
          </Link>
        </div>
      </div>

      {/* Today's Business Snapshot */}
      {data.today && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Today&apos;s Business ({formatDate(new Date())})
            </h2>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5 sm:p-4">
              <div className="text-[11px] sm:text-xs font-medium text-amber-900">
                Today&apos;s Business
              </div>
              <div className="text-lg sm:text-xl font-bold text-slate-900 mt-1 truncate">
                {formatCurrency(data.today.revenue)}
              </div>
              <div className="text-[11px] text-amber-800 mt-0.5">
                {data.today.hours} hrs • {data.today.tripsCount} trip(s)
              </div>
            </div>

            <div className="bg-rose-50/60 border border-rose-200 rounded-2xl p-3.5 sm:p-4">
              <div className="text-[11px] sm:text-xs font-medium text-rose-900">
                Today&apos;s Expenses
              </div>
              <div className="text-lg sm:text-xl font-bold text-rose-700 mt-1 truncate">
                {formatCurrency(data.today.expenses)}
              </div>
              <div className="text-[11px] text-rose-700/80 mt-0.5">Spent today</div>
            </div>

            <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-3.5 sm:p-4">
              <div className="text-[11px] sm:text-xs font-medium text-emerald-900">
                Today&apos;s Collections
              </div>
              <div className="text-lg sm:text-xl font-bold text-emerald-700 mt-1 truncate">
                {formatCurrency(data.today.collected)}
              </div>
              <div className="text-[11px] text-emerald-800/80 mt-0.5">Received today</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4">
              <div className="text-[11px] sm:text-xs font-medium text-slate-500">
                Today&apos;s Net
              </div>
              <div
                className={`text-lg sm:text-xl font-bold mt-1 truncate ${
                  data.today.net >= 0 ? "text-emerald-700" : "text-red-600"
                }`}
              >
                {formatCurrency(data.today.net)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">Business − Expenses</div>
            </div>
          </div>
        </section>
      )}

      {/* Bento KPI Grid (2-col on mobile, 5-col on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500">Total Revenue</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <IndianRupee className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="text-lg sm:text-2xl font-bold text-slate-900 mt-2 sm:mt-3 truncate">
            {formatCurrency(kpis.totalRevenue)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">{collectionRate}% collected</div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500">Pending Dues</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="text-lg sm:text-2xl font-bold text-red-600 mt-2 sm:mt-3 truncate">
            {formatCurrency(kpis.pendingDues)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {alerts.dueAlerts.length} unpaid trip(s)
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500">Total Expenses</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="text-lg sm:text-2xl font-bold text-slate-900 mt-2 sm:mt-3 truncate">
            {formatCurrency(kpis.totalExpenses)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Fuel, Driver &amp; EMI</div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500">Net Profit</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div
            className={`text-lg sm:text-2xl font-bold mt-2 sm:mt-3 truncate ${
              kpis.netProfit >= 0 ? "text-emerald-700" : "text-red-600"
            }`}
          >
            {formatCurrency(kpis.netProfit)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Revenue − expenses</div>
        </div>

        <div className="col-span-2 lg:col-span-1 bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-5 shadow-xs flex lg:block items-center justify-between">
          <div>
            <div className="flex items-center gap-2 lg:justify-between">
              <span className="text-[11px] sm:text-xs font-medium text-slate-500">Active Fleet</span>
            </div>
            <div className="text-lg sm:text-2xl font-bold text-slate-900 mt-1 lg:mt-3">
              {kpis.activeJcbs}{" "}
              <span className="text-xs sm:text-sm font-normal text-slate-400">/ {kpis.totalJcbs}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Machines operational</div>
          </div>
          <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center lg:hidden">
            <Truck className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Alert Center & Recent Trips */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              Alert Center
              {totalAlerts > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs bg-red-100 text-red-700 font-semibold">
                  {totalAlerts}
                </span>
              )}
            </h2>
            <Link href="/payments" className="text-xs font-semibold text-amber-700 hover:underline">
              Manage Dues →
            </Link>
          </div>

          {totalAlerts === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-500" />
              <span>All clear! No due payments, expiring docs, or upcoming EMIs.</span>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {alerts.dueAlerts.map((d) => {
                const waUrl = buildWhatsAppReminderUrl({
                  phone: d.clientPhone,
                  clientName: d.clientName,
                  dueAmount: d.dueAmount,
                  jcbName: d.jcbName,
                  tripDate: d.date,
                  workLocation: d.workLocation,
                  workedHours: d.workedHours,
                  ratePerHour: d.ratePerHour,
                  upiId: settings?.upiId,
                  upiNumber: settings?.upiNumber,
                  bankName: settings?.bankName,
                  accountHolder: settings?.accountHolder,
                  accountNumber: settings?.accountNumber,
                  ifscCode: settings?.ifscCode,
                  companyName: settings?.companyName,
                });
                return (
                  <div
                    key={d.id}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 p-3.5 rounded-xl bg-red-50/80 border border-red-200/80"
                  >
                    <Link href={`/clients/${d.clientId}`} className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-red-900 truncate">
                        Payment Due: {d.clientName} ({formatCurrency(d.dueAmount)})
                      </div>
                      <div className="text-xs text-red-700 truncate">
                        {d.jcbName} {d.workLocation ? `• ${d.workLocation}` : ""} •{" "}
                        {formatDate(d.date)}
                      </div>
                    </Link>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
                      title="Send WhatsApp Reminder"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                  </div>
                );
              })}

              {serviceAlerts.map((svc) => (
                <Link
                  key={`${svc.jcbId}-${svc.interval}`}
                  href={`/jcbs/${svc.jcbId}`}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/80 hover:bg-amber-100/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Wrench className="w-4 h-4 text-amber-700 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-amber-950">
                        {svc.jcbName} — {svc.interval} hr Service ({svc.title})
                      </div>
                      <div className="text-xs text-amber-800">
                        {svc.status === "OVERDUE"
                          ? `Overdue by ${Math.abs(svc.hoursRemaining)} hrs`
                          : `Due in ${svc.hoursRemaining} hrs`}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-amber-700" />
                </Link>
              ))}

              {alerts.docAlerts.map((doc) => (
                <Link
                  key={doc.id}
                  href={doc.ownerType === "JCB" ? `/jcbs/${doc.ownerId}` : `/employees/${doc.ownerId}`}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/80 hover:bg-amber-100/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <FileWarning className="w-4 h-4 text-amber-700 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-amber-950">
                        {doc.ownerName} — {doc.docType}
                      </div>
                      <div className="text-xs text-amber-800">{doc.status.label}</div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-amber-700" />
                </Link>
              ))}

              {alerts.emiAlerts.map((emi) => (
                <Link
                  key={emi.id}
                  href="/expenses"
                  className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <CalendarClock className="w-4 h-4 text-slate-700 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        Upcoming EMI: {emi.name}
                      </div>
                      <div className="text-xs text-slate-500">Due on Day {emi.emiDueDay}</div>
                    </div>
                  </div>
                  <div className="font-bold text-sm text-slate-900">
                    {formatCurrency(emi.emiAmount)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              Recent Trip Logs
            </h2>
            <Link href="/trips" className="text-xs font-semibold text-amber-700 hover:underline">
              View All →
            </Link>
          </div>
          {recentTrips.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">No trips logged yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recentTrips.map((t) => (
                <Link
                  key={t.id}
                  href={`/clients/${t.client.id}`}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200/80 hover:border-amber-300 hover:bg-amber-50/20 transition-all"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {t.client.name} • {t.jcb.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatDate(t.date)} • {t.workedHours} hrs
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-slate-900">
                      {formatCurrency(t.totalRevenue)}
                    </div>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        t.paymentStatus === "PAID"
                          ? "bg-emerald-100 text-emerald-700"
                          : t.paymentStatus === "PARTIAL"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {t.paymentStatus}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
