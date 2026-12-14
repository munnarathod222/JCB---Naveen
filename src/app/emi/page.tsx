"use client";

import { useEffect, useState } from "react";
import { Calculator, Save, Trash2, CheckCircle2, CalendarClock } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";

type JcbOpt = { id: string; name: string; registrationNumber: string };
type LoanItem = {
  id: string;
  jcbId: string;
  lenderName: string | null;
  loanAmount: number;
  interestRate: number;
  tenureMonths: number;
  emiAmount: number;
  emiDay: number;
  startDate: string;
  endDate: string;
  autoPostExpense: boolean;
  lastPostedMonth: string | null;
  jcb: { id: string; name: string; registrationNumber: string };
};

function computeMonthlyEmi(principal: number, annualRate: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  if (annualRate <= 0) return Math.round((principal / months) * 100) / 100;
  const r = annualRate / 12 / 100;
  const factor = Math.pow(1 + r, months);
  const emi = (principal * r * factor) / (factor - 1);
  return Math.round(emi * 100) / 100;
}

function addMonthsIso(startStr: string, months: number): string {
  if (!startStr) return "";
  const d = new Date(startStr);
  if (Number.isNaN(d.getTime())) return "";
  d.setMonth(d.getMonth() + Math.max(0, months - 1));
  return d.toISOString().split("T")[0];
}

export default function EmiCalculatorPage() {
  const [jcbs, setJcbs] = useState<JcbOpt[]>([]);
  const [loans, setLoans] = useState<LoanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [showSchedule, setShowSchedule] = useState(false);

  const today = new Date().toISOString().split("T")[0];
  const [form, setForm] = useState({
    jcbId: "",
    lenderName: "",
    loanAmount: "2500000",
    interestRate: "9.5",
    tenureMonths: "48",
    emiDay: "5",
    startDate: today,
    endDate: addMonthsIso(today, 48),
    autoPostExpense: true,
    customEmi: "",
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [jRes, lRes] = await Promise.all([fetch("/api/jcbs"), fetch("/api/emi")]);
      if (jRes.ok) {
        const jData = await jRes.json();
        setJcbs(jData);
        if (!form.jcbId && jData[0]) setForm((f) => ({ ...f, jcbId: jData[0].id }));
      }
      if (lRes.ok) setLoans(await lRes.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const principal = Number(form.loanAmount || 0);
  const rate = Number(form.interestRate || 0);
  const tenure = Math.max(1, Number(form.tenureMonths || 1));
  const calculatedEmi = computeMonthlyEmi(principal, rate, tenure);
  const activeEmi = form.customEmi ? Number(form.customEmi) : calculatedEmi;
  const totalPayable = Math.round(activeEmi * tenure * 100) / 100;
  const totalInterest = Math.max(0, Math.round((totalPayable - principal) * 100) / 100);

  const handleStartOrTenureChange = (start: string, monthsStr: string) => {
    const m = Math.max(1, Number(monthsStr || 1));
    setForm((f) => ({
      ...f,
      startDate: start,
      tenureMonths: monthsStr,
      endDate: addMonthsIso(start, m),
    }));
  };

  const handleSaveLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setError("");
    try {
      const res = await fetch("/api/emi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jcbId: form.jcbId,
          lenderName: form.lenderName || null,
          loanAmount: principal,
          interestRate: rate,
          tenureMonths: tenure,
          emiAmount: activeEmi,
          emiDay: Number(form.emiDay || 5),
          startDate: form.startDate,
          endDate: form.endDate,
          autoPostExpense: form.autoPostExpense,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save EMI schedule");
        return;
      }
      setMsg("EMI schedule saved & linked to JCB! Auto-expense is active on EMI date.");
      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLoan = async (id: string) => {
    if (!confirm("Remove this linked EMI schedule?")) return;
    await fetch(`/api/emi?id=${id}`, { method: "DELETE" });
    await loadAll();
  };

  // Amortization schedule preview (first 12 or all)
  const scheduleRows = (() => {
    const rows: { month: number; principal: number; interest: number; balance: number }[] = [];
    let bal = principal;
    const r = rate / 12 / 100;
    for (let i = 1; i <= tenure && bal > 0.01; i++) {
      const intPart = Math.round(bal * r * 100) / 100;
      const prinPart = Math.min(bal, Math.round((activeEmi - intPart) * 100) / 100);
      bal = Math.max(0, Math.round((bal - prinPart) * 100) / 100);
      rows.push({ month: i, principal: prinPart, interest: intPart, balance: bal });
    }
    return rows;
  })();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          EMI Calculator &amp; Loan Tracker
        </h1>
        <p className="text-sm text-slate-500">
          Calculate machine EMI, link it to a JCB, and automatically add it to Expenses on the EMI date.
        </p>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {msg}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Calculator & Link Form */}
        <form
          onSubmit={handleSaveLoan}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs"
        >
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Calculator className="w-4 h-4 text-amber-600" />
            Calculate &amp; Link JCB EMI
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Link to JCB *
              </label>
              <select
                required
                value={form.jcbId}
                onChange={(e) => setForm({ ...form, jcbId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              >
                {jcbs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name} ({j.registrationNumber})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Bank / Lender Name
              </label>
              <input
                value={form.lenderName}
                onChange={(e) => setForm({ ...form, lenderName: e.target.value })}
                placeholder="e.g. HDFC / Tata Capital"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Loan Amount (₹) *
              </label>
              <input
                required
                type="number"
                min="1"
                value={form.loanAmount}
                onChange={(e) => setForm({ ...form, loanAmount: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Interest (% p.a.) *
              </label>
              <input
                required
                type="number"
                step="0.1"
                min="0"
                value={form.interestRate}
                onChange={(e) => setForm({ ...form, interestRate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tenure (Months) *
              </label>
              <input
                required
                type="number"
                min="1"
                max="120"
                value={form.tenureMonths}
                onChange={(e) => handleStartOrTenureChange(form.startDate, e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                EMI Start Date *
              </label>
              <input
                required
                type="date"
                value={form.startDate}
                onChange={(e) => handleStartOrTenureChange(e.target.value, form.tenureMonths)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                EMI Last Date *
              </label>
              <input
                required
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                EMI Day (1–31) *
              </label>
              <input
                required
                type="number"
                min="1"
                max="31"
                value={form.emiDay}
                onChange={(e) => setForm({ ...form, emiDay: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Override Monthly EMI (Optional — leave blank to use calculated)
            </label>
            <input
              type="number"
              min="1"
              value={form.customEmi}
              onChange={(e) => setForm({ ...form, customEmi: e.target.value })}
              placeholder={`Calculated: ₹${calculatedEmi}`}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.autoPostExpense}
              onChange={(e) => setForm({ ...form, autoPostExpense: e.target.checked })}
              className="rounded accent-amber-500"
            />
            Automatically add this EMI to Expenses on Day {form.emiDay} every month
          </label>

          <button
            type="submit"
            disabled={saving || jcbs.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save & Link EMI to JCB"}
          </button>
        </form>

        {/* Live Calculation Breakdown & Linked Loans */}
        <div className="space-y-4">
          <div className="bg-slate-900 text-white rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
              EMI Calculation Summary
            </div>
            <div className="text-3xl font-bold">{formatCurrency(activeEmi)} / mo</div>
            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-800 text-xs">
              <div>
                <div className="text-slate-400">Principal</div>
                <div className="font-semibold mt-0.5">{formatCurrency(principal)}</div>
              </div>
              <div>
                <div className="text-slate-400">Total Interest</div>
                <div className="font-semibold text-amber-300 mt-0.5">
                  {formatCurrency(totalInterest)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Total Payable</div>
                <div className="font-semibold mt-0.5">{formatCurrency(totalPayable)}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowSchedule((s) => !s)}
              className="text-xs text-amber-400 hover:underline font-medium"
            >
              {showSchedule ? "Hide" : "View"} Amortization Schedule ({scheduleRows.length} months) →
            </button>
          </div>

          {showSchedule && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 max-h-64 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="text-left text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-1.5">Mo</th>
                    <th className="py-1.5 text-right">Principal</th>
                    <th className="py-1.5 text-right">Interest</th>
                    <th className="py-1.5 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scheduleRows.map((r) => (
                    <tr key={r.month}>
                      <td className="py-1.5 font-semibold">#{r.month}</td>
                      <td className="py-1.5 text-right">{formatCurrency(r.principal)}</td>
                      <td className="py-1.5 text-right text-amber-700">
                        {formatCurrency(r.interest)}
                      </td>
                      <td className="py-1.5 text-right font-medium">{formatCurrency(r.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-600" />
              Linked JCB EMI Schedules ({loans.length})
            </h2>
            {loading ? (
              <p className="text-xs text-slate-400">Loading loans...</p>
            ) : loans.length === 0 ? (
              <p className="text-xs text-slate-400">No JCB EMI schedules saved yet.</p>
            ) : (
              <div className="space-y-2.5">
                {loans.map((l) => (
                  <div
                    key={l.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-start justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-sm text-slate-900">
                        {l.jcb.name} ({l.jcb.registrationNumber})
                      </div>
                      <div className="text-xs text-slate-600">
                        <strong>{formatCurrency(l.emiAmount)}/mo</strong> on Day {l.emiDay} •{" "}
                        {l.interestRate}% • {l.tenureMonths}m
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatDate(l.startDate)} → {formatDate(l.endDate)}
                        {l.lastPostedMonth ? ` • Last posted: ${l.lastPostedMonth}` : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteLoan(l.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600"
                      title="Delete EMI schedule"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
