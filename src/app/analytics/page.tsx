"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  TrendingDown,
  Calculator,
  Flame,
  Save,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";

type DayTrip = {
  id: string;
  jcbId: string;
  jcbName: string;
  clientName: string;
  employeeName: string | null;
  workLocation: string | null;
  day: number;
  date: string;
  startReading: number | null;
  endReading: number | null;
  workedHours: number;
  ratePerHour: number;
  totalRevenue: number;
  paymentStatus: string;
};

type MachineAnalytics = {
  jcbId: string;
  name: string;
  registrationNumber: string;
  preferences: {
    emiAmount: number;
    driverMonthlySalary: number;
    monthlyInsuranceReserve: number;
    defaultHourlyRate: number;
    avgFuelBurnLph: number;
    workingDaysPerMonth: number;
  };
  actuals: {
    revenue: number;
    hours: number;
    clientBhatta: number;
    dieselCost: number;
    maintenanceCost: number;
    emiCost: number;
    salaryCost: number;
    insuranceCost: number;
    totalCosts: number;
    netProfit: number;
  };
  utilization: {
    availableHours: number;
    workedHours: number;
    idleHours: number;
    utilizationPct: number;
    dailyHours: { day: number; hours: number }[];
  };
};

export default function AnalyticsPage() {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [machines, setMachines] = useState<MachineAnalytics[]>([]);
  const [dayTrips, setDayTrips] = useState<DayTrip[]>([]);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [savingPref, setSavingPref] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  // Simulator / Preferences state for a single selected machine
  const [prefs, setPrefs] = useState({
    emiAmount: 0,
    driverMonthlySalary: 0,
    monthlyInsuranceReserve: 0,
    defaultHourlyRate: 1200,
    avgFuelBurnLph: 4.5,
    workingDaysPerMonth: 26,
  });
  const [fuelPricePerLitre, setFuelPricePerLitre] = useState(92);

  const loadAnalytics = async (m: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/analytics?month=${m}`);
      if (res.ok) {
        const data = await res.json();
        setMachines(data.machines);
        setDayTrips(data.dayTrips || []);
        setSelectedDay(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics(month);
  }, [month]);

  useEffect(() => {
    if (selectedId !== "ALL") {
      const found = machines.find((m) => m.jcbId === selectedId);
      if (found) setPrefs(found.preferences);
    } else if (machines.length > 0) {
      // Aggregate defaults for ALL view
      const avgRate =
        machines.reduce((s, m) => s + m.preferences.defaultHourlyRate, 0) / machines.length;
      setPrefs({
        emiAmount: machines.reduce((s, m) => s + m.preferences.emiAmount, 0),
        driverMonthlySalary: machines.reduce(
          (s, m) => s + m.preferences.driverMonthlySalary,
          0
        ),
        monthlyInsuranceReserve: machines.reduce(
          (s, m) => s + m.preferences.monthlyInsuranceReserve,
          0
        ),
        defaultHourlyRate: Math.round(avgRate),
        avgFuelBurnLph: 4.5,
        workingDaysPerMonth: 26,
      });
    }
    setSavedMsg(false);
  }, [selectedId, machines]);

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedId === "ALL") return;
    setSavingPref(true);
    setSavedMsg(false);
    try {
      const res = await fetch(`/api/jcbs/${selectedId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      if (res.ok) {
        setSavedMsg(true);
        await loadAnalytics(month);
      }
    } finally {
      setSavingPref(false);
    }
  };

  const scopeMachines =
    selectedId === "ALL" ? machines : machines.filter((m) => m.jcbId === selectedId);

  const actualRevenue = scopeMachines.reduce((s, m) => s + m.actuals.revenue, 0);
  const actualHours = scopeMachines.reduce((s, m) => s + m.actuals.hours, 0);
  const actualDiesel = scopeMachines.reduce((s, m) => s + m.actuals.dieselCost, 0);
  const actualMaint = scopeMachines.reduce((s, m) => s + m.actuals.maintenanceCost, 0);

  const totalMonthlyCommitment =
    prefs.emiAmount +
    prefs.driverMonthlySalary +
    prefs.monthlyInsuranceReserve +
    actualDiesel +
    actualMaint;

  const remainingRevenueNeeded = Math.max(0, totalMonthlyCommitment - actualRevenue);
  const fuelCostPerHr = prefs.avgFuelBurnLph * fuelPricePerLitre;
  const netContributionPerHr = Math.max(100, prefs.defaultHourlyRate - fuelCostPerHr);
  const remainingHoursNeeded =
    remainingRevenueNeeded > 0
      ? Math.round((remainingRevenueNeeded / netContributionPerHr) * 10) / 10
      : 0;

  // Heatmap aggregation
  const daysCount = machines[0]?.utilization.dailyHours.length ?? 30;
  const heatmapDays = Array.from({ length: daysCount }, (_, i) => {
    const day = i + 1;
    const hours = scopeMachines.reduce(
      (s, m) => s + (m.utilization.dailyHours[i]?.hours ?? 0),
      0
    );
    return { day, hours: Math.round(hours * 10) / 10 };
  });
  const totalAvailable = scopeMachines.reduce((s, m) => s + m.utilization.availableHours, 0);
  const totalIdle = Math.max(0, Math.round((totalAvailable - actualHours) * 10) / 10);
  const utilPct =
    totalAvailable > 0 ? Math.min(100, Math.round((actualHours / totalAvailable) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            ROI, Breakeven &amp; Utilization
          </h1>
          <p className="text-sm text-slate-500">
            Machine-wise profitability, live monthly breakeven hours, and idle-time heatmap.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl bg-white text-sm font-medium"
          >
            <option value="ALL">All Fleet ({machines.length})</option>
            {machines.map((m) => (
              <option key={m.jcbId} value={m.jcbId}>
                {m.name} ({m.registrationNumber})
              </option>
            ))}
          </select>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl bg-white text-sm font-medium"
          />
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-sm text-slate-500">Loading analytics...</div>
      ) : (
        <>
          {/* 1. Machine-Wise ROI & Break-Even */}
          <section className="space-y-3">
            <h2 className="font-bold text-slate-900 text-base">
              Machine-Wise ROI ({month})
            </h2>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {machines.map((m) => {
                const profitable = m.actuals.netProfit >= 0;
                return (
                  <div
                    key={m.jcbId}
                    className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-bold text-slate-900">{m.name}</div>
                        <div className="text-xs text-slate-400 font-mono">
                          {m.registrationNumber} • {m.actuals.hours} hrs
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          profitable
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {profitable ? (
                          <TrendingUp className="w-3 h-3" />
                        ) : (
                          <TrendingDown className="w-3 h-3" />
                        )}
                        {profitable ? "Profit" : "Loss"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 bg-slate-50 rounded-xl p-3 text-xs">
                      <div>
                        <div className="text-slate-400">Revenue</div>
                        <div className="font-bold text-emerald-700">
                          {formatCurrency(m.actuals.revenue)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Net P&amp;L</div>
                        <div
                          className={`font-bold ${
                            profitable ? "text-emerald-700" : "text-red-600"
                          }`}
                        >
                          {formatCurrency(m.actuals.netProfit)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Diesel + Maint</div>
                        <div className="font-semibold text-slate-800">
                          {formatCurrency(m.actuals.dieselCost + m.actuals.maintenanceCost)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">EMI + Salary</div>
                        <div className="font-semibold text-slate-800">
                          {formatCurrency(m.actuals.emiCost + m.actuals.salaryCost)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Machine</th>
                      <th className="py-3 px-4">Hours</th>
                      <th className="py-3 px-4 text-right">Revenue</th>
                      <th className="py-3 px-4 text-right">Diesel</th>
                      <th className="py-3 px-4 text-right">Maintenance</th>
                      <th className="py-3 px-4 text-right">Operator Salary</th>
                      <th className="py-3 px-4 text-right">EMI</th>
                      <th className="py-3 px-4 text-right">Net ROI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {machines.map((m) => {
                      const profitable = m.actuals.netProfit >= 0;
                      return (
                        <tr key={m.jcbId}>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{m.name}</div>
                            <div className="text-xs text-slate-400 font-mono">
                              {m.registrationNumber}
                            </div>
                          </td>
                          <td className="py-3 px-4">{m.actuals.hours} hrs</td>
                          <td className="py-3 px-4 text-right font-semibold text-emerald-700">
                            {formatCurrency(m.actuals.revenue)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {formatCurrency(m.actuals.dieselCost)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {formatCurrency(m.actuals.maintenanceCost)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {formatCurrency(m.actuals.salaryCost)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {formatCurrency(m.actuals.emiCost)}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-bold ${
                              profitable ? "text-emerald-700" : "text-red-600"
                            }`}
                          >
                            {formatCurrency(m.actuals.netProfit)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* 2. Live Monthly Breakeven & Real-Time P&L Calculator */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-amber-600" />
                <h2 className="font-bold text-slate-900">
                  Live Monthly Breakeven ({selectedId === "ALL" ? "All Fleet" : scopeMachines[0]?.name})
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Actual Month Revenue</div>
                  <div className="text-lg font-bold text-emerald-700 mt-1">
                    {formatCurrency(actualRevenue)}
                  </div>
                  <div className="text-slate-400">{actualHours} hrs worked</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Total Monthly Costs</div>
                  <div className="text-lg font-bold text-slate-900 mt-1">
                    {formatCurrency(totalMonthlyCommitment)}
                  </div>
                  <div className="text-slate-400">Fixed + Actual Diesel/Maint</div>
                </div>
              </div>

              <div
                className={`p-4 rounded-xl border ${
                  remainingRevenueNeeded === 0
                    ? "bg-emerald-50 border-emerald-200"
                    : "bg-amber-50 border-amber-200"
                }`}
              >
                {remainingRevenueNeeded === 0 ? (
                  <div className="text-sm font-bold text-emerald-800">
                    Breakeven Achieved! You are {formatCurrency(actualRevenue - totalMonthlyCommitment)} in profit this month.
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-amber-900">
                      Remaining to Hit ₹0.00 Breakeven This Month:
                    </div>
                    <div className="text-xl font-bold text-slate-900">
                      {formatCurrency(remainingRevenueNeeded)} •{" "}
                      <span className="text-amber-700">{remainingHoursNeeded} hrs needed</span>
                    </div>
                    <div className="text-[11px] text-amber-800">
                      Net margin ₹{netContributionPerHr.toFixed(0)}/hr after ₹{fuelCostPerHr.toFixed(0)}/hr fuel
                    </div>
                  </div>
                )}
              </div>

              {/* What-If Sliders */}
              <div className="space-y-3 pt-2">
                <div>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>Target Hourly Rate</span>
                    <span>{formatCurrency(prefs.defaultHourlyRate)}/hr</span>
                  </div>
                  <input
                    type="range"
                    min="700"
                    max="2500"
                    step="50"
                    value={prefs.defaultHourlyRate}
                    onChange={(e) =>
                      setPrefs({ ...prefs, defaultHourlyRate: Number(e.target.value) })
                    }
                    className="w-full accent-amber-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>Diesel Price (What-If)</span>
                    <span>₹{fuelPricePerLitre}/L</span>
                  </div>
                  <input
                    type="range"
                    min="75"
                    max="120"
                    step="1"
                    value={fuelPricePerLitre}
                    onChange={(e) => setFuelPricePerLitre(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </div>
              </div>
            </section>

            {/* Machine Fixed Preferences Form */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-slate-900">Saved Machine Fixed Costs</h2>
                {selectedId !== "ALL" && (
                  <Link
                    href={`/jcbs/${selectedId}`}
                    className="text-xs font-semibold text-amber-700 hover:underline"
                  >
                    Open in JCB Manager →
                  </Link>
                )}
              </div>

              {selectedId === "ALL" ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="text-xs font-medium text-slate-600">
                    Choose a machine below to edit its EMI, Driver Salary, Insurance, and Fuel Burn presets:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {machines.map((m) => (
                      <button
                        key={m.jcbId}
                        type="button"
                        onClick={() => setSelectedId(m.jcbId)}
                        className="px-3 py-2 rounded-xl bg-white border border-slate-300 hover:border-amber-400 hover:bg-amber-50 text-xs font-semibold text-slate-800 cursor-pointer"
                      >
                        {m.name} ({m.registrationNumber})
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {savedMsg && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Saved machine breakeven preferences to database.
                    </div>
                  )}

                  <form onSubmit={handleSavePrefs} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Monthly EMI (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={prefs.emiAmount}
                          onChange={(e) =>
                            setPrefs({ ...prefs, emiAmount: Number(e.target.value || 0) })
                          }
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Operator Salary (₹/mo)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={prefs.driverMonthlySalary}
                          onChange={(e) =>
                            setPrefs({
                              ...prefs,
                              driverMonthlySalary: Number(e.target.value || 0),
                            })
                          }
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Insurance / Permit Reserve (₹/mo)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={prefs.monthlyInsuranceReserve}
                          onChange={(e) =>
                            setPrefs({
                              ...prefs,
                              monthlyInsuranceReserve: Number(e.target.value || 0),
                            })
                          }
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Avg Fuel Burn (L/hr)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={prefs.avgFuelBurnLph}
                          onChange={(e) =>
                            setPrefs({
                              ...prefs,
                              avgFuelBurnLph: Number(e.target.value || 0),
                            })
                          }
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Working Days / Month
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="31"
                          value={prefs.workingDaysPerMonth}
                          onChange={(e) =>
                            setPrefs({
                              ...prefs,
                              workingDaysPerMonth: Number(e.target.value || 26),
                            })
                          }
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          type="submit"
                          disabled={savingPref}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-40 cursor-pointer"
                        >
                          <Save className="w-4 h-4" />
                          {savingPref ? "Saving..." : "Save Preferences"}
                        </button>
                      </div>
                    </div>
                  </form>
                </>
              )}
            </section>
          </div>

          {/* 3. Interactive Calendar Utilization Heatmap */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-600" />
                  Utilization Calendar
                </h2>
                <div className="inline-flex items-center gap-1 bg-slate-100 rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => {
                      const [y, m] = month.split("-").map(Number);
                      const d = new Date(y, m - 2, 1);
                      setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
                    }}
                    className="p-1 rounded-lg hover:bg-white text-slate-700 cursor-pointer"
                    title="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2 text-xs font-bold text-slate-800">{month}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const [y, m] = month.split("-").map(Number);
                      const d = new Date(y, m, 1);
                      setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
                    }}
                    className="p-1 rounded-lg hover:bg-white text-slate-700 cursor-pointer"
                    title="Next month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 text-xs">
                <span>
                  Worked: <strong className="text-emerald-700">{actualHours} hrs</strong>
                </span>
                <span>
                  Idle: <strong className="text-red-600">{totalIdle} hrs</strong>
                </span>
                <span>
                  Utilization: <strong className="text-slate-900">{utilPct}%</strong>
                </span>
              </div>
            </div>

            {(() => {
              const [y, m] = month.split("-").map(Number);
              const firstWeekday = new Date(y, m - 1, 1).getDay(); // 0=Sun..6=Sat
              const filteredTrips =
                selectedId === "ALL"
                  ? dayTrips
                  : dayTrips.filter((t) => t.jcbId === selectedId);
              const selectedDayLogs =
                selectedDay != null ? filteredTrips.filter((t) => t.day === selectedDay) : [];

              return (
                <>
                  <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-500">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((wd) => (
                      <div key={wd} className="py-1">
                        {wd}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                    {Array.from({ length: firstWeekday }).map((_, idx) => (
                      <div key={`empty-${idx}`} className="rounded-xl bg-slate-50/50 p-2" />
                    ))}
                    {heatmapDays.map((d) => {
                      const dayTripCount = filteredTrips.filter((t) => t.day === d.day).length;
                      const isSelected = selectedDay === d.day;
                      const bg =
                        d.hours === 0
                          ? "bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300"
                          : d.hours < 4
                          ? "bg-amber-100 text-amber-900 border-amber-200 hover:border-amber-400"
                          : d.hours < 8
                          ? "bg-emerald-200 text-emerald-950 border-emerald-300 hover:border-emerald-500"
                          : "bg-emerald-600 text-white border-emerald-700 hover:border-emerald-900";

                      return (
                        <button
                          key={d.day}
                          type="button"
                          onClick={() => setSelectedDay(isSelected ? null : d.day)}
                          className={`rounded-xl border p-2 text-left transition-all cursor-pointer min-h-[58px] flex flex-col justify-between ${bg} ${
                            isSelected ? "ring-2 ring-amber-500 ring-offset-1" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="text-[11px] font-bold">{d.day}</span>
                            {dayTripCount > 0 && (
                              <span className="text-[10px] opacity-80 font-medium">
                                {dayTripCount}t
                              </span>
                            )}
                          </div>
                          <div className="text-xs sm:text-sm font-bold">{d.hours}h</div>
                        </button>
                      );
                    })}
                  </div>

                  {selectedDay != null && (
                    <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-sm text-slate-900">
                          Trip Logs for {month}-{String(selectedDay).padStart(2, "0")} (
                          {selectedDayLogs.length})
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedDay(null)}
                          className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          Close
                        </button>
                      </div>
                      {selectedDayLogs.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Machine was idle on this day — no trip logs recorded.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {selectedDayLogs.map((t) => (
                            <div
                              key={t.id}
                              className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                            >
                              <div>
                                <div className="font-bold text-slate-900">
                                  {t.jcbName} • {t.clientName}
                                </div>
                                <div className="text-slate-500">
                                  {t.workLocation ? `Site: ${t.workLocation} • ` : ""}
                                  {t.employeeName ? `Operator: ${t.employeeName} • ` : ""}
                                  {t.startReading != null && t.endReading != null
                                    ? `HMR: ${t.startReading} → ${t.endReading}`
                                    : ""}
                                </div>
                              </div>
                              <div className="flex items-center gap-3 sm:text-right">
                                <div>
                                  <div className="font-bold text-slate-900">
                                    {t.workedHours} hrs × {formatCurrency(t.ratePerHour)}
                                  </div>
                                  <div className="font-bold text-emerald-700">
                                    {formatCurrency(t.totalRevenue)} ({t.paymentStatus})
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              );
            })()}

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-slate-100 border border-slate-200" /> Idle (0h)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-amber-100 border border-amber-200" /> Low (&lt;4h)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-emerald-200 border border-emerald-300" /> Optimal (4–8h)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-emerald-600" /> Heavy (8h+)
              </span>
              <span className="text-slate-400">• Click any day to inspect its trip logs</span>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
