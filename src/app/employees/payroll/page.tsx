"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Info } from "lucide-react";
import { formatCurrency } from "@/lib/format";

type PayrollRow = {
  employeeId: string;
  name: string;
  role: string;
  salaryType: string;
  baseSalary: number;
  daysWorked: number;
  basePay: number;
  bhattaFromClients: number;
  advancesDeducted: number;
  netPayable: number;
  status: string;
};

export default function PayrollPage() {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [rows, setRows] = useState<PayrollRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState<string | null>(null);

  const loadPayroll = async (m: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/employees/payroll?month=${m}`);
      if (res.ok) {
        const data = await res.json();
        setRows(data.rows);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayroll(month);
  }, [month]);

  const handleMarkPaid = async (row: PayrollRow) => {
    setPayingId(row.employeeId);
    try {
      await fetch("/api/employees/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: row.employeeId,
          month,
          daysWorked: row.daysWorked,
          basePay: row.basePay,
          bhattaFromClients: row.bhattaFromClients,
          advancesDeducted: row.advancesDeducted,
          netPayable: row.netPayable,
          recordExpense: true,
        }),
      });
      await loadPayroll(month);
    } finally {
      setPayingId(null);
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
            <h1 className="text-2xl font-bold text-slate-900">Monthly Payroll</h1>
            <p className="text-sm text-slate-500">
              Auto-calculates base pay minus driver advances. Marking Paid logs a Driver Salary expense.
            </p>
          </div>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm font-medium"
        />
      </div>

      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
        <Info className="w-4 h-4 shrink-0 text-amber-700" />
        <span>
          <strong>Client-Paid Bhatta:</strong> Driver bhatta from Trip Logs is given directly by the client, so it is shown for reference only and is not added to owner salary payouts.
        </span>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500">
            Calculating payroll...
          </div>
        ) : rows.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500">
            No active employees found.
          </div>
        ) : (
          <>
            {/* Mobile Payroll Cards */}
            <div className="md:hidden space-y-3">
              {rows.map((r) => (
                <div
                  key={r.employeeId}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-bold text-slate-900">{r.name}</div>
                      <div className="text-xs text-slate-400">
                        {r.role} • {r.daysWorked} days worked
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-400">Net Payable</div>
                      <div className="font-bold text-slate-900 text-base">
                        {formatCurrency(r.netPayable)}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-2.5 text-xs">
                    <div>
                      <div className="text-slate-400">Base Pay</div>
                      <div className="font-semibold mt-0.5">{formatCurrency(r.basePay)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Bhatta (Client)</div>
                      <div className="font-medium text-slate-600 mt-0.5">
                        {formatCurrency(r.bhattaFromClients)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Advances</div>
                      <div className="font-semibold text-red-600 mt-0.5">
                        -{formatCurrency(r.advancesDeducted)}
                      </div>
                    </div>
                  </div>
                  {r.status === "PAID" ? (
                    <div className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold bg-emerald-100 text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      PAID
                    </div>
                  ) : (
                    <button
                      onClick={() => handleMarkPaid(r)}
                      disabled={payingId === r.employeeId}
                      className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {payingId === r.employeeId ? "Processing..." : "Mark Paid"}
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Payroll Table */}
            <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Employee</th>
                      <th className="py-3 px-4">Days Worked</th>
                      <th className="py-3 px-4">Base Pay</th>
                      <th className="py-3 px-4">Bhatta (by Client)</th>
                      <th className="py-3 px-4">Advances Deducted</th>
                      <th className="py-3 px-4">Net Payable</th>
                      <th className="py-3 px-4">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => (
                      <tr key={r.employeeId}>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{r.name}</div>
                          <div className="text-xs text-slate-400">
                            {r.role} • {r.salaryType} ({formatCurrency(r.baseSalary)})
                          </div>
                        </td>
                        <td className="py-3 px-4">{r.daysWorked}</td>
                        <td className="py-3 px-4 font-medium">{formatCurrency(r.basePay)}</td>
                        <td className="py-3 px-4 text-slate-500">
                          {formatCurrency(r.bhattaFromClients)}
                        </td>
                        <td className="py-3 px-4 text-red-600">
                          - {formatCurrency(r.advancesDeducted)}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {formatCurrency(r.netPayable)}
                        </td>
                        <td className="py-3 px-4">
                          {r.status === "PAID" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              PAID
                            </span>
                          ) : (
                            <button
                              onClick={() => handleMarkPaid(r)}
                              disabled={payingId === r.employeeId}
                              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
                            >
                              {payingId === r.employeeId ? "Processing..." : "Mark Paid"}
                            </button>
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
    </div>
  );
}
