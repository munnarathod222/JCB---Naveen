"use client";

import { useEffect, useState } from "react";
import {
  IndianRupee,
  TrendingUp,
  TrendingDown,
  Wallet,
  Clock,
  PieChart,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";

type AnalysisData = {
  lifetime: {
    freightRevenue: number;
    collected: number;
    pendingDues: number;
    workedHours: number;
    brokerCommission: number;
    fuelCost: number;
    maintenanceCost: number;
    driverCost: number;
    emiCost: number;
    otherCost: number;
    totalExpenses: number;
    netProfit: number;
  };
  monthlyPnl: {
    month: string;
    freightRevenue: number;
    workedHours: number;
    brokerCommission: number;
    fuelCost: number;
    maintenanceCost: number;
    driverCost: number;
    emiCost: number;
    otherCost: number;
    totalExpenses: number;
    totalOutflow: number;
    netProfit: number;
    marginPct: number;
  }[];
};

type PresetKey = "ALL" | "1D" | "1W" | "1M" | "3M" | "6M" | "1Y" | "CUSTOM";

const PRESETS: { key: PresetKey; label: string }[] = [
  { key: "ALL", label: "Lifetime" },
  { key: "1D", label: "1 Day" },
  { key: "1W", label: "1 Week" },
  { key: "1M", label: "1 Month" },
  { key: "3M", label: "3 Months" },
  { key: "6M", label: "6 Months" },
  { key: "1Y", label: "1 Year" },
];

function getPresetDates(key: PresetKey): { from: string; to: string } {
  const now = new Date();
  const to = now.toISOString().split("T")[0];
  if (key === "ALL") return { from: "", to: "" };
  const start = new Date(now);
  if (key === "1D") {
    return { from: to, to };
  }
  if (key === "1W") start.setDate(start.getDate() - 6);
  else if (key === "1M") start.setMonth(start.getMonth() - 1);
  else if (key === "3M") start.setMonth(start.getMonth() - 3);
  else if (key === "6M") start.setMonth(start.getMonth() - 6);
  else if (key === "1Y") start.setFullYear(start.getFullYear() - 1);
  return { from: start.toISOString().split("T")[0], to };
}

export default function BusinessAnalysisPage() {
  const [data, setData] = useState<AnalysisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [preset, setPreset] = useState<PresetKey>("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const loadAnalysis = (from: string, to: string) => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    fetch(`/api/analysis${qs.toString() ? `?${qs.toString()}` : ""}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAnalysis(fromDate, toDate);
  }, [fromDate, toDate]);

  const handlePresetClick = (key: PresetKey) => {
    setPreset(key);
    const { from, to } = getPresetDates(key);
    setFromDate(from);
    setToDate(to);
  };

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Loading business analysis...</div>;
  }

  if (!data) {
    return <div className="p-8 text-sm text-slate-500">Failed to load analysis.</div>;
  }

  const { lifetime, monthlyPnl } = data;
  const totalOutflow = lifetime.totalExpenses + lifetime.brokerCommission;
  const breakdown = [
    { label: "Fuel (Diesel)", amount: lifetime.fuelCost, color: "bg-amber-400" },
    { label: "Maintenance & Repairs", amount: lifetime.maintenanceCost, color: "bg-purple-500" },
    { label: "Driver Salary & Advances", amount: lifetime.driverCost, color: "bg-indigo-500" },
    { label: "Truck EMI", amount: lifetime.emiCost, color: "bg-slate-600" },
    { label: "Broker Commission", amount: lifetime.brokerCommission, color: "bg-rose-500" },
    { label: "Other / Misc", amount: lifetime.otherCost, color: "bg-cyan-500" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Business Analysis</h1>
        <p className="text-sm text-slate-500">
          Lifetime &amp; custom-period earnings, monthly Profit &amp; Loss, and complete expense breakdown (freight revenue only).
        </p>
      </div>

      {/* Period Filter Pills + Custom Date Range */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => handlePresetClick(p.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                preset === p.key
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-slate-500">Custom Range:</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setPreset("CUSTOM");
              setFromDate(e.target.value);
            }}
            className="px-3 py-1.5 border border-slate-300 rounded-xl bg-white text-xs font-medium"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setPreset("CUSTOM");
              setToDate(e.target.value);
            }}
            className="px-3 py-1.5 border border-slate-300 rounded-xl bg-white text-xs font-medium"
          />
        </div>
      </div>

      {/* Period Earnings Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{preset === "ALL" ? "Lifetime" : "Period"} Freight Revenue</span>
            <IndianRupee className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-lg sm:text-2xl font-bold text-slate-900 mt-2">
            {formatCurrency(lifetime.freightRevenue)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Collected: {formatCurrency(lifetime.collected)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Lifetime Outflow</span>
            <Wallet className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-lg sm:text-2xl font-bold text-slate-900 mt-2">
            {formatCurrency(totalOutflow)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Exp {formatCurrency(lifetime.totalExpenses)} + Comm{" "}
            {formatCurrency(lifetime.brokerCommission)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Lifetime Net Profit</span>
            {lifetime.netProfit >= 0 ? (
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            ) : (
              <TrendingDown className="w-4 h-4 text-red-600" />
            )}
          </div>
          <div
            className={`text-lg sm:text-2xl font-bold mt-2 ${
              lifetime.netProfit >= 0 ? "text-emerald-700" : "text-red-600"
            }`}
          >
            {formatCurrency(lifetime.netProfit)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Pending Dues: {formatCurrency(lifetime.pendingDues)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Lifetime Worked Hours</span>
            <Clock className="w-4 h-4 text-slate-600" />
          </div>
          <div className="text-lg sm:text-2xl font-bold text-slate-900 mt-2">
            {lifetime.workedHours.toFixed(1)} hrs
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Across all machines</div>
        </div>
      </div>

      {/* Expense Breakdown */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <h2 className="font-bold text-slate-900 flex items-center gap-2">
          <PieChart className="w-4 h-4 text-amber-600" />
          Lifetime Expenses &amp; Commission Breakdown
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {breakdown.map((item) => {
            const pct = totalOutflow > 0 ? Math.round((item.amount / totalOutflow) * 100) : 0;
            return (
              <div key={item.label} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <span>{item.label}</span>
                  <span className="font-bold text-slate-900">{pct}%</span>
                </div>
                <div className="text-base font-bold text-slate-900 mt-1">
                  {formatCurrency(item.amount)}
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden mt-2">
                  <div className={`h-full ${item.color}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Monthly Profit & Loss (P&L) */}
      <section className="space-y-3">
        <h2 className="font-bold text-slate-900 text-base">Monthly Profit &amp; Loss (P&amp;L)</h2>
        {monthlyPnl.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500 text-center">
            No monthly trip or expense data yet.
          </div>
        ) : (
          <>
            {/* Mobile Monthly P&L Cards */}
            <div className="md:hidden space-y-3">
              {monthlyPnl.map((m) => (
                <div
                  key={m.month}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-900">{m.month}</div>
                      <div className="text-xs text-slate-400">{m.workedHours.toFixed(1)} hrs</div>
                    </div>
                    <div
                      className={`font-bold text-base ${
                        m.netProfit >= 0 ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {formatCurrency(m.netProfit)} ({m.marginPct}%)
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-2.5 text-xs">
                    <div>
                      <div className="text-slate-400">Freight</div>
                      <div className="font-semibold text-emerald-700">
                        {formatCurrency(m.freightRevenue)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Expenses</div>
                      <div className="font-semibold text-slate-800">
                        {formatCurrency(m.totalExpenses)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Commission</div>
                      <div className="font-semibold text-rose-600">
                        {formatCurrency(m.brokerCommission)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Monthly P&L Table */}
            <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Month</th>
                      <th className="py-3 px-4">Hours</th>
                      <th className="py-3 px-4 text-right">Freight Revenue</th>
                      <th className="py-3 px-4 text-right">Fuel</th>
                      <th className="py-3 px-4 text-right">Maint.</th>
                      <th className="py-3 px-4 text-right">Driver</th>
                      <th className="py-3 px-4 text-right">EMI</th>
                      <th className="py-3 px-4 text-right">Broker Comm.</th>
                      <th className="py-3 px-4 text-right">Net P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monthlyPnl.map((m) => (
                      <tr key={m.month}>
                        <td className="py-3 px-4 font-bold text-slate-900">{m.month}</td>
                        <td className="py-3 px-4">{m.workedHours.toFixed(1)}h</td>
                        <td className="py-3 px-4 text-right font-semibold text-emerald-700">
                          {formatCurrency(m.freightRevenue)}
                        </td>
                        <td className="py-3 px-4 text-right">{formatCurrency(m.fuelCost)}</td>
                        <td className="py-3 px-4 text-right">
                          {formatCurrency(m.maintenanceCost)}
                        </td>
                        <td className="py-3 px-4 text-right">{formatCurrency(m.driverCost)}</td>
                        <td className="py-3 px-4 text-right">{formatCurrency(m.emiCost)}</td>
                        <td className="py-3 px-4 text-right text-rose-600">
                          {formatCurrency(m.brokerCommission)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-bold ${
                            m.netProfit >= 0 ? "text-emerald-700" : "text-red-600"
                          }`}
                        >
                          {formatCurrency(m.netProfit)} ({m.marginPct}%)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
