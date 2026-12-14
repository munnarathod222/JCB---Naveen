"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Save, CheckCircle2 } from "lucide-react";

type AttendanceRow = {
  employeeId: string;
  name: string;
  role: string;
  status: "PRESENT" | "ABSENT" | "HALF_DAY" | "LEAVE";
  overtimeHours: number;
  notes: string;
  saved: boolean;
};

export default function AttendancePage() {
  const todayStr = new Date().toISOString().split("T")[0];
  const [mode, setMode] = useState<"single" | "range">("single");
  const [date, setDate] = useState(todayStr);
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState("");

  const loadAttendance = async (d: string) => {
    setLoading(true);
    setSavedBanner("");
    try {
      const res = await fetch(`/api/employees/attendance?date=${d}`);
      if (res.ok) {
        const data = await res.json();
        setRows(data.rows);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAttendance(mode === "single" ? date : startDate);
  }, [date, mode, startDate]);

  const updateRow = (idx: number, patch: Partial<AttendanceRow>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedBanner("");
    try {
      const payload =
        mode === "single"
          ? { date, records: rows }
          : { startDate, endDate, records: rows };
      const res = await fetch("/api/employees/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        setSavedBanner(
          mode === "single"
            ? `Attendance saved for ${date}.`
            : `Attendance saved across ${data.daysUpdated ?? ""} days (${startDate} to ${endDate}).`
        );
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/employees" className="p-2 rounded-lg border border-slate-200 bg-white">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Daily Attendance</h1>
            <p className="text-sm text-slate-500">Mark attendance and overtime hours for active staff.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setMode("single")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mode === "single" ? "bg-slate-900 text-white" : "text-slate-600"
              }`}
            >
              Single Day
            </button>
            <button
              type="button"
              onClick={() => setMode("range")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mode === "range" ? "bg-slate-900 text-white" : "text-slate-600"
              }`}
            >
              Multiple Days
            </button>
          </div>

          {mode === "single" ? (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-xl bg-white text-sm font-medium"
            />
          ) : (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-xl bg-white text-sm font-medium"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-xl bg-white text-sm font-medium"
              />
            </div>
          )}

          <button
            onClick={handleSave}
            disabled={saving || rows.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Attendance"}
          </button>
        </div>
      </div>

      {savedBanner && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {savedBanner}
        </div>
      )}

      <div className="space-y-3">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500">
            Loading attendance...
          </div>
        ) : rows.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500">
            No active employees found.
          </div>
        ) : (
          <>
            {/* Mobile Attendance Cards */}
            <div className="md:hidden space-y-3">
              {rows.map((row, idx) => (
                <div
                  key={row.employeeId}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{row.name}</div>
                    <div className="text-xs text-slate-400">{row.role}</div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Status
                      </label>
                      <select
                        value={row.status}
                        onChange={(e) =>
                          updateRow(idx, {
                            status: e.target.value as AttendanceRow["status"],
                          })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                      >
                        <option value="PRESENT">PRESENT</option>
                        <option value="HALF_DAY">HALF_DAY</option>
                        <option value="ABSENT">ABSENT</option>
                        <option value="LEAVE">LEAVE</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Overtime (hrs)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={row.overtimeHours}
                        onChange={(e) =>
                          updateRow(idx, { overtimeHours: Number(e.target.value || 0) })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                      />
                    </div>
                  </div>
                  <input
                    value={row.notes}
                    onChange={(e) => updateRow(idx, { notes: e.target.value })}
                    placeholder="Optional note"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              ))}
            </div>

            {/* Desktop Attendance Table */}
            <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Employee</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Overtime (hrs)</th>
                      <th className="py-3 px-4">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row, idx) => (
                      <tr key={row.employeeId}>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{row.name}</div>
                          <div className="text-xs text-slate-400">{row.role}</div>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={row.status}
                            onChange={(e) =>
                              updateRow(idx, {
                                status: e.target.value as AttendanceRow["status"],
                              })
                            }
                            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
                          >
                            <option value="PRESENT">PRESENT</option>
                            <option value="HALF_DAY">HALF_DAY</option>
                            <option value="ABSENT">ABSENT</option>
                            <option value="LEAVE">LEAVE</option>
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={row.overtimeHours}
                            onChange={(e) =>
                              updateRow(idx, { overtimeHours: Number(e.target.value || 0) })
                            }
                            className="w-24 px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            value={row.notes}
                            onChange={(e) => updateRow(idx, { notes: e.target.value })}
                            placeholder="Optional note"
                            className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
                          />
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
    </div>
  );
}
