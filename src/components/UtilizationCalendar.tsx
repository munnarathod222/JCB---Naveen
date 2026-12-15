"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCircle2,
  Trash2,
  MessageCircle,
  Clock,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";

type MachineSimple = {
  jcbId: string;
  name: string;
  registrationNumber: string;
  preferences: { defaultHourlyRate: number };
  utilization: {
    availableHours: number;
    workedHours: number;
    idleHours: number;
    dailyHours: { day: number; hours: number }[];
  };
};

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

type BookingItem = {
  id: string;
  bookingDate: string;
  jcbId: string;
  clientId: string | null;
  clientName: string;
  clientPhone: string | null;
  employeeId: string | null;
  workLocation: string | null;
  estimatedHours: number;
  ratePerHour: number;
  status: string;
  notes: string | null;
  jcb: { id: string; name: string; registrationNumber: string };
};

type ClientOpt = { id: string; name: string; phone: string | null };
type EmpOpt = { id: string; name: string; assignedJcbId?: string | null };

export function UtilizationCalendar() {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [machines, setMachines] = useState<MachineSimple[]>([]);
  const [dayTrips, setDayTrips] = useState<DayTrip[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [daysInMonth, setDaysInMonth] = useState(31);
  const [selectedJcbId, setSelectedJcbId] = useState("ALL");
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [showBookModal, setShowBookModal] = useState(false);
  const [clients, setClients] = useState<ClientOpt[]>([]);
  const [employees, setEmployees] = useState<EmpOpt[]>([]);
  const [savingBook, setSavingBook] = useState(false);
  const [bookForm, setBookForm] = useState({
    bookingDate: new Date().toISOString().slice(0, 10),
    jcbId: "",
    clientId: "",
    clientName: "",
    clientPhone: "",
    employeeId: "",
    workLocation: "",
    estimatedHours: "8",
    ratePerHour: "1200",
    notes: "",
  });

  const loadCalendar = async (m: string) => {
    setLoading(true);
    try {
      const [aRes, bRes] = await Promise.all([
        fetch(`/api/analytics?month=${m}`),
        fetch(`/api/bookings?month=${m}`),
      ]);
      if (aRes.ok) {
        const aData = await aRes.json();
        setMachines(aData.machines || []);
        setDayTrips(aData.dayTrips || []);
        setDaysInMonth(aData.daysInMonth || 31);
      }
      if (bRes.ok) {
        setBookings(await bRes.json());
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalendar(month);
    const onUpdate = () => loadCalendar(month);
    window.addEventListener("jcb:data-updated", onUpdate);
    return () => window.removeEventListener("jcb:data-updated", onUpdate);
  }, [month]);

  const openScheduleModal = async (dateStr?: string) => {
    const defaultDate =
      dateStr ||
      (selectedDay != null
        ? `${month}-${String(selectedDay).padStart(2, "0")}`
        : new Date().toISOString().slice(0, 10));
    const defaultJcb =
      selectedJcbId !== "ALL"
        ? machines.find((m) => m.jcbId === selectedJcbId)
        : machines[0];
    setBookForm((f) => ({
      ...f,
      bookingDate: defaultDate,
      jcbId: defaultJcb?.jcbId || f.jcbId,
      ratePerHour: String(defaultJcb?.preferences?.defaultHourlyRate || 1200),
    }));
    setShowBookModal(true);

    if (clients.length === 0 || employees.length === 0) {
      const [cRes, eRes] = await Promise.all([fetch("/api/clients"), fetch("/api/employees")]);
      if (cRes.ok) setClients(await cRes.json());
      if (eRes.ok) setEmployees(await eRes.json());
    }
  };

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBook(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...bookForm,
          estimatedHours: Number(bookForm.estimatedHours || 8),
          ratePerHour: Number(bookForm.ratePerHour || 1200),
        }),
      });
      if (res.ok) {
        setShowBookModal(false);
        setBookForm((f) => ({
          ...f,
          clientId: "",
          clientName: "",
          clientPhone: "",
          workLocation: "",
          notes: "",
        }));
        await loadCalendar(month);
      }
    } finally {
      setSavingBook(false);
    }
  };

  const handleCompleteBooking = async (b: BookingItem) => {
    const hrsStr = prompt(
      `Complete booking for ${b.clientName} (${b.jcb.name})?\nEnter actual worked hours:`,
      String(b.estimatedHours)
    );
    if (hrsStr === null) return;
    const res = await fetch("/api/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: b.id,
        action: "COMPLETE_TO_TRIP",
        workedHours: Number(hrsStr || b.estimatedHours),
        ratePerHour: b.ratePerHour,
      }),
    });
    if (res.ok) {
      window.dispatchEvent(new Event("jcb:data-updated"));
      await loadCalendar(month);
    }
  };

  const handleDeleteBooking = async (id: string) => {
    if (!confirm("Cancel and delete this scheduled booking?")) return;
    const res = await fetch(`/api/bookings?id=${id}`, { method: "DELETE" });
    if (res.ok) await loadCalendar(month);
  };

  const sendBookingWhatsApp = (b: BookingItem) => {
    const msg = [
      `Hello ${b.clientName},`,
      `Your JCB booking is confirmed:`,
      `• Machine: ${b.jcb.name} (${b.jcb.registrationNumber})`,
      `• Date: ${b.bookingDate.slice(0, 10)}`,
      ...(b.workLocation ? [`• Site: ${b.workLocation}`] : []),
      `• Est. Hours: ${b.estimatedHours} hrs @ ${formatCurrency(b.ratePerHour)}/hr`,
      "",
      "Thank you!",
    ].join("\n");
    const digits = (b.clientPhone || "").replace(/\D/g, "");
    const phone = digits.length === 10 ? `91${digits}` : digits.length >= 11 ? digits : "";
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank");
  };

  // Compute calendar metrics
  const filteredMachines =
    selectedJcbId === "ALL" ? machines : machines.filter((m) => m.jcbId === selectedJcbId);
  const actualHours =
    Math.round(filteredMachines.reduce((s, m) => s + m.utilization.workedHours, 0) * 10) / 10;
  const totalAvail = filteredMachines.reduce((s, m) => s + m.utilization.availableHours, 0);
  const totalIdle = Math.max(0, Math.round((totalAvail - actualHours) * 10) / 10);
  const utilPct = totalAvail > 0 ? Math.round((actualHours / totalAvail) * 100) : 0;

  const heatmapDays = Array.from({ length: daysInMonth }, (_, i) => {
    const dayNum = i + 1;
    const hours = filteredMachines.reduce(
      (s, m) => s + (m.utilization.dailyHours[i]?.hours ?? 0),
      0
    );
    return { day: dayNum, hours: Math.round(hours * 10) / 10 };
  });

  const filteredTrips =
    selectedJcbId === "ALL" ? dayTrips : dayTrips.filter((t) => t.jcbId === selectedJcbId);
  const filteredBookings = (
    selectedJcbId === "ALL" ? bookings : bookings.filter((b) => b.jcbId === selectedJcbId)
  ).filter((b) => b.status === "SCHEDULED");

  const [yNum, mNum] = month.split("-").map(Number);
  const firstWeekday = new Date(yNum, mNum - 1, 1).getDay();
  const todayStr = new Date().toISOString().slice(0, 10);

  const selectedDayStr =
    selectedDay != null ? `${month}-${String(selectedDay).padStart(2, "0")}` : null;
  const selectedDayLogs =
    selectedDay != null ? filteredTrips.filter((t) => t.day === selectedDay) : [];
  const selectedDayBookings =
    selectedDay != null
      ? filteredBookings.filter((b) => new Date(b.bookingDate).getUTCDate() === selectedDay)
      : [];

  return (
    <section className="bg-white border border-slate-200/90 rounded-2xl p-3 sm:p-5 shadow-xs space-y-3 sm:space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-amber-600 shrink-0" />
            Utilization &amp; Bookings
          </h2>
          <div className="flex items-center gap-1.5">
            <div className="inline-flex items-center gap-0.5 bg-slate-100 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => {
                  const d = new Date(yNum, mNum - 2, 1);
                  setSelectedDay(null);
                  setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
                }}
                className="p-1 rounded-md hover:bg-white text-slate-700 cursor-pointer"
                title="Previous month"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 text-[11px] sm:text-xs font-bold text-slate-800">{month}</span>
              <button
                type="button"
                onClick={() => {
                  const d = new Date(yNum, mNum, 1);
                  setSelectedDay(null);
                  setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
                }}
                className="p-1 rounded-md hover:bg-white text-slate-700 cursor-pointer"
                title="Next month"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {machines.length > 0 && (
              <select
                value={selectedJcbId}
                onChange={(e) => setSelectedJcbId(e.target.value)}
                className="px-2 py-1 border border-slate-200 rounded-lg text-[11px] sm:text-xs font-semibold bg-slate-50 max-w-[120px] sm:max-w-none"
              >
                <option value="ALL">All ({machines.length})</option>
                {machines.map((m) => (
                  <option key={m.jcbId} value={m.jcbId}>
                    {m.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] sm:text-xs">
          <div className="flex items-center gap-2.5">
            <span>
              Work: <strong className="text-emerald-700">{actualHours}h</strong>
            </span>
            <span>
              Idle: <strong className="text-red-600">{totalIdle}h</strong>
            </span>
            <span>
              <strong className="text-slate-900">{utilPct}%</strong>
            </span>
            <span className="px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold">
              {filteredBookings.length} Booked
            </span>
          </div>
          <button
            type="button"
            onClick={() => openScheduleModal()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-[11px] sm:text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Book
          </button>
        </div>
      </div>

      {loading && machines.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400">Loading calendar...</div>
      ) : (
        <>
          <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-[10px] sm:text-[11px] font-semibold text-slate-400">
            {["S", "M", "T", "W", "T", "F", "S"].map((wd, i) => (
              <div key={i} className="py-0.5 sm:hidden">
                {wd}
              </div>
            ))}
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((wd) => (
              <div key={wd} className="py-1 hidden sm:block">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {Array.from({ length: firstWeekday }).map((_, idx) => (
              <div key={`empty-${idx}`} className="rounded-lg sm:rounded-xl bg-slate-50/50 p-1" />
            ))}
            {heatmapDays.map((d) => {
              const dayStr = `${month}-${String(d.day).padStart(2, "0")}`;
              const dayTripCount = filteredTrips.filter((t) => t.day === d.day).length;
              const dayBookCount = filteredBookings.filter(
                (b) => new Date(b.bookingDate).getUTCDate() === d.day
              ).length;
              const isFuture = dayStr > todayStr;
              const isSelected = selectedDay === d.day;

              let bg = "bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300";
              if (dayBookCount > 0 && d.hours === 0) {
                bg = "bg-indigo-50 text-indigo-900 border-indigo-200 hover:border-indigo-400";
              } else if (isFuture && dayTripCount > 0) {
                bg = "bg-indigo-50 text-indigo-900 border-indigo-200 hover:border-indigo-400";
              } else if (d.hours > 0 && d.hours < 4) {
                bg = "bg-amber-100 text-amber-900 border-amber-200 hover:border-amber-400";
              } else if (d.hours >= 4 && d.hours < 8) {
                bg = "bg-emerald-200 text-emerald-950 border-emerald-300 hover:border-emerald-500";
              } else if (d.hours >= 8) {
                bg = "bg-emerald-600 text-white border-emerald-700 hover:border-emerald-900";
              }

              return (
                <button
                  key={d.day}
                  type="button"
                  onClick={() => setSelectedDay(isSelected ? null : d.day)}
                  className={`rounded-lg sm:rounded-xl border p-1 sm:p-2 text-left transition-all cursor-pointer min-h-[46px] sm:min-h-[60px] flex flex-col justify-between ${bg} ${
                    isSelected ? "ring-2 ring-amber-500 ring-offset-1" : ""
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-0.5">
                    <span className="text-[10px] sm:text-[11px] font-bold leading-none">{d.day}</span>
                    {dayTripCount > 0 && (
                      <span className="hidden sm:inline text-[10px] opacity-80 font-medium">
                        {dayTripCount}t
                      </span>
                    )}
                  </div>
                  <div className="flex items-end justify-between gap-0.5">
                    <span className="text-[11px] sm:text-sm font-bold leading-none">
                      {d.hours}h
                    </span>
                    {dayBookCount > 0 && (
                      <span className="px-1 py-0.5 rounded bg-indigo-600 text-white text-[8px] sm:text-[9px] font-bold leading-none">
                        {dayBookCount}B
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedDay != null && selectedDayStr && (
            <div className="mt-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm text-slate-900">
                  Schedule &amp; Logs for {selectedDayStr}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openScheduleModal(selectedDayStr)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Schedule Booking
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDay(null)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>

              {selectedDayBookings.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                    Upcoming Bookings ({selectedDayBookings.length})
                  </div>
                  {selectedDayBookings.map((b) => (
                    <div
                      key={b.id}
                      className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-indigo-950 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-indigo-600" />
                          {b.clientName} • {b.jcb.name}
                        </div>
                        <div className="text-indigo-700 mt-0.5">
                          Est. {b.estimatedHours} hrs @ {formatCurrency(b.ratePerHour)}/hr
                          {b.workLocation ? ` • Site: ${b.workLocation}` : ""}
                          {b.notes ? ` • ${b.notes}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCompleteBooking(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Complete → Trip
                        </button>
                        <button
                          type="button"
                          onClick={() => sendBookingWhatsApp(b)}
                          className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                          title="Send WhatsApp confirmation"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBooking(b.id)}
                          className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Cancel booking"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {selectedDayLogs.length > 0 ? (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Trip Logs ({selectedDayLogs.length})
                  </div>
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
                      <div className="sm:text-right">
                        <div className="font-bold text-slate-900">
                          {t.workedHours} hrs × {formatCurrency(t.ratePerHour)}
                        </div>
                        <div className="font-bold text-emerald-700">
                          {formatCurrency(t.totalRevenue)} ({t.paymentStatus})
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                selectedDayBookings.length === 0 && (
                  <p className="text-xs text-slate-500">
                    No trips or bookings on {selectedDayStr}. Click{" "}
                    <strong>Schedule Booking</strong> to book a customer for this day.
                  </p>
                )
              )}
            </div>
          )}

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
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-indigo-50 border border-indigo-300" /> Booked
            </span>
            <span className="text-slate-400">• Click any day to view logs or book a schedule</span>
          </div>
        </>
      )}

      {showBookModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 my-8">
            <h3 className="font-bold text-slate-900 text-lg">Schedule Customer Booking</h3>
            <form onSubmit={handleCreateBooking} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Booking Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={bookForm.bookingDate}
                    onChange={(e) => setBookForm({ ...bookForm, bookingDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    JCB Machine *
                  </label>
                  <select
                    required
                    value={bookForm.jcbId}
                    onChange={(e) => {
                      const m = machines.find((x) => x.jcbId === e.target.value);
                      setBookForm((f) => ({
                        ...f,
                        jcbId: e.target.value,
                        ratePerHour: m
                          ? String(m.preferences.defaultHourlyRate)
                          : f.ratePerHour,
                      }));
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    {machines.map((m) => (
                      <option key={m.jcbId} value={m.jcbId}>
                        {m.name} ({m.registrationNumber})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Existing Client (Optional)
                </label>
                <select
                  value={bookForm.clientId}
                  onChange={(e) => {
                    const c = clients.find((x) => x.id === e.target.value);
                    setBookForm((f) => ({
                      ...f,
                      clientId: e.target.value,
                      clientName: c ? c.name : f.clientName,
                      clientPhone: c?.phone ?? f.clientPhone,
                    }));
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                >
                  <option value="">Walk-in / New Customer</option>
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
                    Customer Name *
                  </label>
                  <input
                    required
                    value={bookForm.clientName}
                    onChange={(e) => setBookForm({ ...bookForm, clientName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    value={bookForm.clientPhone}
                    onChange={(e) => setBookForm({ ...bookForm, clientPhone: e.target.value })}
                    placeholder="Optional"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Work Site
                  </label>
                  <input
                    value={bookForm.workLocation}
                    onChange={(e) => setBookForm({ ...bookForm, workLocation: e.target.value })}
                    placeholder="e.g. Nagaram"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Operator
                  </label>
                  <select
                    value={bookForm.employeeId}
                    onChange={(e) => setBookForm({ ...bookForm, employeeId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="">Any Operator</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Est. Hours
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={bookForm.estimatedHours}
                    onChange={(e) => setBookForm({ ...bookForm, estimatedHours: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Rate / Hr (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={bookForm.ratePerHour}
                    onChange={(e) => setBookForm({ ...bookForm, ratePerHour: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <input
                  value={bookForm.notes}
                  onChange={(e) => setBookForm({ ...bookForm, notes: e.target.value })}
                  placeholder="Optional"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBookModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBook}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm disabled:opacity-50 cursor-pointer"
                >
                  {savingBook ? "Booking..." : "Save Booking"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
