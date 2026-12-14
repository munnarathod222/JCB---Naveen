import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getExpiryStatus } from "@/lib/format";
import { evaluateJcbServices } from "@/lib/serviceAlerts";
import { syncDueEmisToExpenses } from "@/lib/emiSync";

export async function GET() {
  try {
    await syncDueEmisToExpenses();
    const [jcbs, trips, expenses, jcbDocs, empDocs, recentTrips, settings, todayPayments] = await Promise.all([
      prisma.jcb.findMany({
        select: {
          id: true,
          name: true,
          status: true,
          emiAmount: true,
          emiDueDay: true,
          runningHours: true,
          lastService250Hrs: true,
          lastService500Hrs: true,
          lastService1000Hrs: true,
        },
      }),
      prisma.tripLog.findMany({
        select: {
          id: true,
          totalRevenue: true,
          paidAmount: true,
          paymentStatus: true,
          dueDate: true,
          date: true,
          workLocation: true,
          workedHours: true,
          ratePerHour: true,
          client: { select: { id: true, name: true, phone: true } },
          jcb: { select: { name: true } },
        },
      }),
      prisma.expense.findMany({ select: { amount: true, category: true, date: true } }),
      prisma.jcbDocument.findMany({
        where: { expiryDate: { not: null } },
        include: { jcb: { select: { id: true, name: true } } },
      }),
      prisma.employeeDocument.findMany({
        where: { expiryDate: { not: null } },
        include: { employee: { select: { id: true, name: true } } },
      }),
      prisma.tripLog.findMany({
        include: {
          jcb: { select: { name: true } },
          client: { select: { id: true, name: true } },
        },
        orderBy: { date: "desc" },
        take: 5,
      }),
      prisma.appSetting.findUnique({ where: { id: "default" } }),
      prisma.payment.findMany({ select: { amount: true, date: true } }),
    ]);

    const todayKey = new Date().toISOString().split("T")[0];
    const isToday = (d: Date) => new Date(d).toISOString().split("T")[0] === todayKey;

    const todaysTripsList = trips.filter((t) => isToday(t.date));
    const todayRevenue = todaysTripsList.reduce((s, t) => s + t.totalRevenue, 0);
    const todayHours = Math.round(todaysTripsList.reduce((s, t) => s + t.workedHours, 0) * 10) / 10;
    const todayExpenses = expenses.filter((e) => isToday(e.date)).reduce((s, e) => s + e.amount, 0);
    const todayCollected = todayPayments
      .filter((p) => isToday(p.date))
      .reduce((s, p) => s + p.amount, 0);

    const totalRevenue = trips.reduce((s, t) => s + t.totalRevenue, 0);
    const totalCollected = trips.reduce((s, t) => s + t.paidAmount, 0);
    const pendingDues = Math.max(0, totalRevenue - totalCollected);
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = totalRevenue - totalExpenses;

    const dueAlerts = trips
      .filter((t) => t.paymentStatus !== "PAID")
      .map((t) => ({
        id: t.id,
        clientId: t.client.id,
        clientName: t.client.name,
        clientPhone: t.client.phone,
        jcbName: t.jcb.name,
        workLocation: t.workLocation,
        workedHours: t.workedHours,
        ratePerHour: t.ratePerHour,
        dueAmount: Math.max(0, t.totalRevenue - t.paidAmount),
        dueDate: t.dueDate,
        date: t.date,
      }));

    const serviceAlerts = jcbs.flatMap((j) =>
      evaluateJcbServices(j)
        .filter((s) => s.status !== "OK")
        .map((s) => ({
          jcbId: j.id,
          jcbName: j.name,
          interval: s.interval,
          title: s.title,
          hoursRemaining: s.hoursRemaining,
          status: s.status,
        }))
    );

    const docAlerts = [
      ...jcbDocs
        .map((d) => ({
          id: d.id,
          ownerType: "JCB" as const,
          ownerId: d.jcb.id,
          ownerName: d.jcb.name,
          docType: d.docType,
          expiryDate: d.expiryDate,
          status: getExpiryStatus(d.expiryDate),
        }))
        .filter((d) => d.status.tone === "expired" || d.status.tone === "warning"),
      ...empDocs
        .map((d) => ({
          id: d.id,
          ownerType: "EMPLOYEE" as const,
          ownerId: d.employee.id,
          ownerName: d.employee.name,
          docType: d.docType,
          expiryDate: d.expiryDate,
          status: getExpiryStatus(d.expiryDate),
        }))
        .filter((d) => d.status.tone === "expired" || d.status.tone === "warning"),
    ];

    const todayDay = new Date().getDate();
    const emiAlerts = jcbs
      .filter((j) => j.emiAmount && j.emiDueDay)
      .filter((j) => {
        const diff = (j.emiDueDay! - todayDay + 31) % 31;
        return diff <= 7;
      })
      .map((j) => ({
        id: j.id,
        name: j.name,
        emiAmount: j.emiAmount!,
        emiDueDay: j.emiDueDay!,
      }));

    return NextResponse.json({
      today: {
        revenue: todayRevenue,
        hours: todayHours,
        tripsCount: todaysTripsList.length,
        expenses: todayExpenses,
        collected: todayCollected,
        net: todayRevenue - todayExpenses,
      },
      kpis: {
        totalRevenue,
        pendingDues,
        totalExpenses,
        netProfit,
        activeJcbs: jcbs.filter((j) => j.status === "ACTIVE").length,
        totalJcbs: jcbs.length,
      },
      alerts: {
        dueAlerts,
        docAlerts,
        emiAlerts,
        serviceAlerts,
      },
      settings: {
        upiId: settings?.upiId ?? null,
        upiNumber: settings?.upiNumber ?? null,
        upiQrUrl: settings?.upiQrUrl ?? null,
        bankName: settings?.bankName ?? null,
        accountHolder: settings?.accountHolder ?? null,
        accountNumber: settings?.accountNumber ?? null,
        ifscCode: settings?.ifscCode ?? null,
        companyName: settings?.companyName ?? "JCB Fleet Pro",
      },
      recentTrips,
    });
  } catch (err) {
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json({ error: "Failed to load dashboard" }, { status: 500 });
  }
}
