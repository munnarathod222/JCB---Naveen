"use client";

import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { FileSpreadsheet, FileText, Printer, CheckSquare } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";

type TripRow = {
  id: string;
  date: string;
  workLocation: string | null;
  workedHours: number;
  ratePerHour: number;
  totalRevenue: number;
  paidAmount: number;
  driverBhatta: number;
  brokerName: string | null;
  brokerCommission: number;
  paymentStatus: string;
  jcb: { id: string; name: string; registrationNumber: string };
  client: { id: string; name: string; gstNumber: string | null };
  employee: { id: string; name: string } | null;
};

type ExpenseRow = {
  id: string;
  date: string;
  category: string;
  subcategory: string;
  amount: number;
  liters: number | null;
  paymentMode: string;
  vendorName: string | null;
  description: string | null;
  jcb: { id: string; name: string; registrationNumber: string } | null;
  employee: { id: string; name: string } | null;
  customCategory: { name: string } | null;
};

type ClientRow = {
  id: string;
  name: string;
  phone: string | null;
  gstNumber: string | null;
  billed: number;
  paid: number;
  due: number;
  advanceBalance: number;
};

type ReportData = {
  company: {
    companyName: string;
    ownerName: string;
    phone: string;
    address: string;
    gstNumber: string;
  };
  summary: {
    freightRevenue: number;
    collected: number;
    pendingDues: number;
    workedHours: number;
    tripCount: number;
    expenseCount: number;
    fuelCost: number;
    fuelLiters: number;
    maintenanceCost: number;
    driverCost: number;
    emiCost: number;
    otherCost: number;
    totalExpenses: number;
    brokerCommission: number;
    netProfit: number;
  };
  paymentModes: Record<string, number>;
  trips: TripRow[];
  expenses: ExpenseRow[];
  clients: ClientRow[];
};

type PeriodKey = "ALL" | "THIS_MONTH" | "LAST_MONTH" | "1Y" | "CUSTOM";

function getPeriodRange(key: PeriodKey): { from: string; to: string } {
  const now = new Date();
  if (key === "ALL") return { from: "", to: "" };
  if (key === "THIS_MONTH") {
    const start = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
    return {
      from: start.toISOString().split("T")[0],
      to: now.toISOString().split("T")[0],
    };
  }
  if (key === "LAST_MONTH") {
    const start = new Date(Date.UTC(now.getFullYear(), now.getMonth() - 1, 1));
    const end = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 0));
    return {
      from: start.toISOString().split("T")[0],
      to: end.toISOString().split("T")[0],
    };
  }
  const start = new Date(now);
  start.setFullYear(start.getFullYear() - 1);
  return {
    from: start.toISOString().split("T")[0],
    to: now.toISOString().split("T")[0],
  };
}

export default function ReportsPage() {
  const [period, setPeriod] = useState<PeriodKey>("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [jcbId, setJcbId] = useState("ALL");
  const [clientId, setClientId] = useState("ALL");
  const [employeeId, setEmployeeId] = useState("ALL");

  const [jcbs, setJcbs] = useState<{ id: string; name: string; registrationNumber: string }[]>([]);
  const [clientsOpt, setClientsOpt] = useState<{ id: string; name: string }[]>([]);
  const [employees, setEmployees] = useState<{ id: string; name: string }[]>([]);

  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const [sections, setSections] = useState({
    summary: true,
    ca: true,
    trips: true,
    expenses: true,
    clients: true,
  });

  const [selectedTripIds, setSelectedTripIds] = useState<Set<string>>(new Set());
  const [selectedExpenseIds, setSelectedExpenseIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    Promise.all([
      fetch("/api/jcbs").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/clients").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/employees").then((r) => (r.ok ? r.json() : [])),
    ]).then(([j, c, e]) => {
      setJcbs(j);
      setClientsOpt(c);
      setEmployees(e);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (fromDate) qs.set("from", fromDate);
    if (toDate) qs.set("to", toDate);
    if (jcbId !== "ALL") qs.set("jcbId", jcbId);
    if (clientId !== "ALL") qs.set("clientId", clientId);
    if (employeeId !== "ALL") qs.set("employeeId", employeeId);

    fetch(`/api/reports?${qs.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ReportData | null) => {
        setData(d);
        if (d) {
          setSelectedTripIds(new Set(d.trips.map((t) => t.id)));
          setSelectedExpenseIds(new Set(d.expenses.map((e) => e.id)));
        }
      })
      .finally(() => setLoading(false));
  }, [fromDate, toDate, jcbId, clientId, employeeId]);

  const handlePeriod = (key: PeriodKey) => {
    setPeriod(key);
    const { from, to } = getPeriodRange(key);
    setFromDate(from);
    setToDate(to);
  };

  const toggleTrip = (id: string) => {
    setSelectedTripIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleExpense = (id: string) => {
    setSelectedExpenseIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeTrips = (data?.trips ?? []).filter((t) => selectedTripIds.has(t.id));
  const activeExpenses = (data?.expenses ?? []).filter((e) => selectedExpenseIds.has(e.id));

  const exportExcel = () => {
    if (!data) return;
    const wb = XLSX.utils.book_new();

    if (sections.summary) {
      const s = data.summary;
      const summarySheet = XLSX.utils.json_to_sheet([
        { Metric: "Company", Value: data.company.companyName },
        { Metric: "Period", Value: fromDate || toDate ? `${fromDate || "Start"} to ${toDate || "Today"}` : "All Time" },
        { Metric: "Total Freight Revenue (INR)", Value: s.freightRevenue },
        { Metric: "Total Collected (INR)", Value: s.collected },
        { Metric: "Pending Dues (INR)", Value: s.pendingDues },
        { Metric: "Total Worked Hours", Value: s.workedHours },
        { Metric: "Total Expenses (INR)", Value: s.totalExpenses },
        { Metric: "Broker Commission (INR)", Value: s.brokerCommission },
        { Metric: "Net Profit (INR)", Value: s.netProfit },
      ]);
      XLSX.utils.book_append_sheet(wb, summarySheet, "Summary");
    }

    if (sections.ca) {
      const s = data.summary;
      const caRows = [
        { Category: "Freight Revenue", Details: `${s.tripCount} trips / ${s.workedHours} hrs`, Amount_INR: s.freightRevenue },
        { Category: "Fuel (Diesel)", Details: `${s.fuelLiters} Liters`, Amount_INR: s.fuelCost },
        { Category: "Maintenance & Repairs", Details: "Service & spares", Amount_INR: s.maintenanceCost },
        { Category: "Driver Salary & Advances", Details: "Staff payroll & kharchi", Amount_INR: s.driverCost },
        { Category: "Truck EMI", Details: "Loan installments", Amount_INR: s.emiCost },
        { Category: "Broker Commission", Details: "Commission on sourced trips", Amount_INR: s.brokerCommission },
        { Category: "Other / Misc Expenses", Details: "Permits, tolls, misc", Amount_INR: s.otherCost },
        { Category: "Collections - Cash", Details: "Receipt mode", Amount_INR: data.paymentModes.CASH ?? 0 },
        { Category: "Collections - UPI", Details: "Receipt mode", Amount_INR: data.paymentModes.UPI ?? 0 },
        { Category: "Collections - Bank Transfer", Details: "Receipt mode", Amount_INR: data.paymentModes.BANK_TRANSFER ?? 0 },
        { Category: "Collections - Cheque", Details: "Receipt mode", Amount_INR: data.paymentModes.CHEQUE ?? 0 },
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(caRows), "CA_Summary");
    }

    if (sections.trips && activeTrips.length > 0) {
      const tripRows = activeTrips.map((t) => ({
        Date: formatDate(t.date),
        Machine: `${t.jcb.name} (${t.jcb.registrationNumber})`,
        Client: t.client.name,
        Client_GST: t.client.gstNumber || "",
        Driver: t.employee?.name || "",
        Work_Place: t.workLocation || "",
        Hours: t.workedHours,
        Rate_INR: t.ratePerHour,
        Freight_Revenue_INR: t.totalRevenue,
        Paid_INR: t.paidAmount,
        Due_INR: Math.max(0, t.totalRevenue - t.paidAmount),
        Client_Bhatta_INR: t.driverBhatta,
        Broker: t.brokerName || "",
        Broker_Commission_INR: t.brokerCommission,
        Status: t.paymentStatus,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tripRows), "Trip_Logs");
    }

    if (sections.expenses && activeExpenses.length > 0) {
      const expRows = activeExpenses.map((e) => ({
        Date: formatDate(e.date),
        Category: e.customCategory?.name || e.category,
        Subcategory: e.subcategory,
        Machine: e.jcb ? `${e.jcb.name} (${e.jcb.registrationNumber})` : "General",
        Employee: e.employee?.name || "",
        Payment_Mode: e.paymentMode,
        Liters: e.liters ?? "",
        Vendor: e.vendorName || "",
        Notes: e.description || "",
        Amount_INR: e.amount,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expRows), "Expense_Logs");
    }

    if (sections.clients && data.clients.length > 0) {
      const clientRows = data.clients.map((c) => ({
        Client: c.name,
        Phone: c.phone || "",
        GST_Number: c.gstNumber || "",
        Billed_INR: c.billed,
        Paid_INR: c.paid,
        Due_INR: c.due,
        Advance_Wallet_INR: c.advanceBalance,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(clientRows), "Client_Dues");
    }

    const dateStamp = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `JCB-Fleet-Report-${dateStamp}.xlsx`);
  };

  const exportPdf = () => {
    if (!data) return;
    const doc = new jsPDF({ orientation: "landscape" });
    let y = 14;

    doc.setFontSize(16);
    doc.text(`${data.company.companyName} — Fleet & CA Report`, 14, y);
    y += 6;
    doc.setFontSize(9);
    doc.text(
      `Period: ${fromDate || toDate ? `${fromDate || "Start"} to ${toDate || "Today"}` : "All Time"}${
        data.company.gstNumber ? `   |   GST: ${data.company.gstNumber}` : ""
      }${data.company.phone ? `   |   Phone: ${data.company.phone}` : ""}`,
      14,
      y
    );
    y += 6;

    if (sections.summary) {
      const s = data.summary;
      autoTable(doc, {
        startY: y,
        head: [["Freight Revenue", "Collected", "Pending Dues", "Total Expenses", "Broker Comm.", "Net Profit", "Hours"]],
        body: [[
          `Rs ${s.freightRevenue.toFixed(2)}`,
          `Rs ${s.collected.toFixed(2)}`,
          `Rs ${s.pendingDues.toFixed(2)}`,
          `Rs ${s.totalExpenses.toFixed(2)}`,
          `Rs ${s.brokerCommission.toFixed(2)}`,
          `Rs ${s.netProfit.toFixed(2)}`,
          `${s.workedHours} hrs`,
        ]],
        theme: "grid",
        styles: { fontSize: 8 },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    }

    if (sections.ca) {
      const s = data.summary;
      autoTable(doc, {
        startY: y,
        head: [["CA Tax & Expense Breakdown", "Details", "Amount (INR)"]],
        body: [
          ["Fuel (Diesel)", `${s.fuelLiters} Liters`, `Rs ${s.fuelCost.toFixed(2)}`],
          ["Maintenance & Repairs", "Service & parts", `Rs ${s.maintenanceCost.toFixed(2)}`],
          ["Driver Salary & Advances", "Staff payroll & kharchi", `Rs ${s.driverCost.toFixed(2)}`],
          ["Truck EMI", "Loan installments", `Rs ${s.emiCost.toFixed(2)}`],
          ["Broker Commission", "Commission on trips", `Rs ${s.brokerCommission.toFixed(2)}`],
          ["Other / Misc", "Permits & misc", `Rs ${s.otherCost.toFixed(2)}`],
          ["Collections (Cash / UPI / Bank)", `Cash: ${data.paymentModes.CASH ?? 0} | UPI: ${data.paymentModes.UPI ?? 0} | Bank: ${data.paymentModes.BANK_TRANSFER ?? 0}`, `Rs ${s.collected.toFixed(2)}`],
        ],
        theme: "striped",
        styles: { fontSize: 8 },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    }

    if (sections.trips && activeTrips.length > 0) {
      autoTable(doc, {
        startY: y,
        head: [["Date", "Machine", "Client", "Work Place", "Hrs", "Rate", "Freight", "Paid", "Due", "Status"]],
        body: activeTrips.map((t) => [
          formatDate(t.date),
          `${t.jcb.name} (${t.jcb.registrationNumber})`,
          t.client.name,
          t.workLocation || "-",
          String(t.workedHours),
          String(t.ratePerHour),
          t.totalRevenue.toFixed(2),
          t.paidAmount.toFixed(2),
          Math.max(0, t.totalRevenue - t.paidAmount).toFixed(2),
          t.paymentStatus,
        ]),
        theme: "grid",
        styles: { fontSize: 7.5 },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    }

    if (sections.expenses && activeExpenses.length > 0) {
      autoTable(doc, {
        startY: y,
        head: [["Date", "Category", "Machine / Staff", "Mode", "Liters", "Vendor / Notes", "Amount"]],
        body: activeExpenses.map((e) => [
          formatDate(e.date),
          e.customCategory?.name || e.subcategory,
          e.jcb ? e.jcb.name : e.employee?.name || "General",
          e.paymentMode,
          e.liters ? `${e.liters}L` : "-",
          e.vendorName || e.description || "-",
          e.amount.toFixed(2),
        ]),
        theme: "grid",
        styles: { fontSize: 7.5 },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    }

    if (sections.clients && data.clients.length > 0) {
      autoTable(doc, {
        startY: y,
        head: [["Client", "GST #", "Total Billed", "Paid", "Due", "Advance Wallet"]],
        body: data.clients.map((c) => [
          c.name,
          c.gstNumber || "-",
          c.billed.toFixed(2),
          c.paid.toFixed(2),
          c.due.toFixed(2),
          c.advanceBalance.toFixed(2),
        ]),
        theme: "striped",
        styles: { fontSize: 8 },
      });
    }

    const dateStamp = new Date().toISOString().split("T")[0];
    doc.save(`JCB-Fleet-Report-${dateStamp}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Reports &amp; CA Export
          </h1>
          <p className="text-sm text-slate-500">
            Select sections and exact records to export as Excel, PDF, or Print.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportExcel}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={exportPdf}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <FileText className="w-4 h-4" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </div>

      {/* Filters & Section Selection */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 shadow-xs print:hidden">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["ALL", "All Time"],
              ["THIS_MONTH", "This Month"],
              ["LAST_MONTH", "Last Month"],
              ["1Y", "1 Year"],
            ] as [PeriodKey, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => handlePeriod(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                period === key
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setPeriod("CUSTOM");
              setFromDate(e.target.value);
            }}
            className="px-3 py-2 border border-slate-300 rounded-xl"
            title="From Date"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setPeriod("CUSTOM");
              setToDate(e.target.value);
            }}
            className="px-3 py-2 border border-slate-300 rounded-xl"
            title="To Date"
          />
          <select
            value={jcbId}
            onChange={(e) => setJcbId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl"
          >
            <option value="ALL">All JCBs</option>
            {jcbs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name} ({j.registrationNumber})
              </option>
            ))}
          </select>
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl"
          >
            <option value="ALL">All Clients</option>
            {clientsOpt.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl"
          >
            <option value="ALL">All Employees</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-xs">
          <span className="font-semibold text-slate-700 flex items-center gap-1">
            <CheckSquare className="w-3.5 h-3.5 text-amber-600" />
            Include Sections:
          </span>
          {(
            [
              ["summary", "Executive Summary"],
              ["ca", "CA Tax & Compliance"],
              ["trips", "Trip Logs"],
              ["expenses", "Expense Logs"],
              ["clients", "Client Dues"],
            ] as [keyof typeof sections, string][]
          ).map(([k, label]) => (
            <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={sections[k]}
                onChange={(e) => setSections({ ...sections, [k]: e.target.checked })}
                className="accent-amber-500"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Print Header */}
      {data && (
        <div className="hidden print:block border-b border-slate-300 pb-3">
          <h1 className="text-xl font-bold">{data.company.companyName} — Report</h1>
          <p className="text-xs text-slate-600">
            Period: {fromDate || toDate ? `${fromDate || "Start"} to ${toDate || "Today"}` : "All Time"}
            {data.company.gstNumber ? ` • GST: ${data.company.gstNumber}` : ""}
          </p>
        </div>
      )}

      {loading ? (
        <div className="p-8 text-sm text-slate-500">Loading report preview...</div>
      ) : !data ? (
        <div className="p-8 text-sm text-slate-500">Failed to load report.</div>
      ) : (
        <div className="space-y-6">
          {sections.summary && (
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-xs text-slate-500">Freight Revenue</div>
                <div className="text-lg font-bold text-slate-900 mt-1">
                  {formatCurrency(data.summary.freightRevenue)}
                </div>
                <div className="text-[11px] text-slate-400">
                  {data.summary.workedHours} hrs • {data.summary.tripCount} trips
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-xs text-slate-500">Collected / Due</div>
                <div className="text-lg font-bold text-emerald-700 mt-1">
                  {formatCurrency(data.summary.collected)}
                </div>
                <div className="text-[11px] text-red-600">
                  Due: {formatCurrency(data.summary.pendingDues)}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-xs text-slate-500">Expenses + Commission</div>
                <div className="text-lg font-bold text-rose-600 mt-1">
                  {formatCurrency(data.summary.totalExpenses + data.summary.brokerCommission)}
                </div>
                <div className="text-[11px] text-slate-400">
                  {data.summary.expenseCount} bills
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-xs text-slate-500">Net Profit</div>
                <div
                  className={`text-lg font-bold mt-1 ${
                    data.summary.netProfit >= 0 ? "text-emerald-700" : "text-red-600"
                  }`}
                >
                  {formatCurrency(data.summary.netProfit)}
                </div>
              </div>
            </section>
          )}

          {sections.ca && (
            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h2 className="font-bold text-slate-900 text-sm">CA Tax &amp; Compliance Summary</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-slate-400">Fuel ({data.summary.fuelLiters} L)</div>
                  <div className="font-bold mt-0.5">{formatCurrency(data.summary.fuelCost)}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-slate-400">Maintenance</div>
                  <div className="font-bold mt-0.5">
                    {formatCurrency(data.summary.maintenanceCost)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-slate-400">Driver Costs</div>
                  <div className="font-bold mt-0.5">{formatCurrency(data.summary.driverCost)}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-slate-400">Truck EMI</div>
                  <div className="font-bold mt-0.5">{formatCurrency(data.summary.emiCost)}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-slate-400">Broker Comm.</div>
                  <div className="font-bold mt-0.5">
                    {formatCurrency(data.summary.brokerCommission)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-slate-400">UPI / Cash / Bank</div>
                  <div className="font-bold mt-0.5">
                    {formatCurrency(data.paymentModes.UPI ?? 0)} /{" "}
                    {formatCurrency(data.paymentModes.CASH ?? 0)}
                  </div>
                </div>
              </div>
            </section>
          )}

          {sections.trips && (
            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-bold text-slate-900 text-sm">
                  Trip Logs ({activeTrips.length} / {data.trips.length} selected)
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedTripIds(
                      selectedTripIds.size === data.trips.length
                        ? new Set()
                        : new Set(data.trips.map((t) => t.id))
                    )
                  }
                  className="text-xs font-semibold text-amber-700 hover:underline print:hidden"
                >
                  {selectedTripIds.size === data.trips.length ? "Deselect All" : "Select All"}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 print:hidden"></th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Machine</th>
                      <th className="py-2.5 px-3">Client</th>
                      <th className="py-2.5 px-3">Hrs</th>
                      <th className="py-2.5 px-3 text-right">Freight</th>
                      <th className="py-2.5 px-3 text-right">Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.trips.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2.5 px-3 print:hidden">
                          <input
                            type="checkbox"
                            checked={selectedTripIds.has(t.id)}
                            onChange={() => toggleTrip(t.id)}
                            className="accent-amber-500"
                          />
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">{formatDate(t.date)}</td>
                        <td className="py-2.5 px-3">
                          {t.jcb.name} ({t.jcb.registrationNumber})
                        </td>
                        <td className="py-2.5 px-3">{t.client.name}</td>
                        <td className="py-2.5 px-3">{t.workedHours}h</td>
                        <td className="py-2.5 px-3 text-right font-semibold">
                          {formatCurrency(t.totalRevenue)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-red-600">
                          {formatCurrency(Math.max(0, t.totalRevenue - t.paidAmount))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {sections.expenses && (
            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-bold text-slate-900 text-sm">
                  Expense Logs ({activeExpenses.length} / {data.expenses.length} selected)
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedExpenseIds(
                      selectedExpenseIds.size === data.expenses.length
                        ? new Set()
                        : new Set(data.expenses.map((e) => e.id))
                    )
                  }
                  className="text-xs font-semibold text-amber-700 hover:underline print:hidden"
                >
                  {selectedExpenseIds.size === data.expenses.length ? "Deselect All" : "Select All"}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 print:hidden"></th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Machine / Staff</th>
                      <th className="py-2.5 px-3">Notes</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.expenses.map((e) => (
                      <tr key={e.id}>
                        <td className="py-2.5 px-3 print:hidden">
                          <input
                            type="checkbox"
                            checked={selectedExpenseIds.has(e.id)}
                            onChange={() => toggleExpense(e.id)}
                            className="accent-amber-500"
                          />
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">{formatDate(e.date)}</td>
                        <td className="py-2.5 px-3">
                          {e.customCategory?.name || e.subcategory}
                        </td>
                        <td className="py-2.5 px-3">
                          {e.jcb ? e.jcb.name : e.employee?.name || "General"}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">
                          {e.vendorName || e.description || "—"}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold">
                          {formatCurrency(e.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
