import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const from = req.nextUrl.searchParams.get("from") || "";
    const to = req.nextUrl.searchParams.get("to") || "";
    const jcbId = req.nextUrl.searchParams.get("jcbId") || "";
    const clientId = req.nextUrl.searchParams.get("clientId") || "";
    const employeeId = req.nextUrl.searchParams.get("employeeId") || "";

    const dateRange =
      from || to
        ? {
            ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
            ...(to ? { lte: new Date(`${to}T23:59:59.999Z`) } : {}),
          }
        : undefined;

    const [settings, trips, expenses, payments, clients] = await Promise.all([
      prisma.appSetting.findUnique({ where: { id: "default" } }),
      prisma.tripLog.findMany({
        where: {
          ...(dateRange ? { date: dateRange } : {}),
          ...(jcbId && jcbId !== "ALL" ? { jcbId } : {}),
          ...(clientId && clientId !== "ALL" ? { clientId } : {}),
          ...(employeeId && employeeId !== "ALL" ? { employeeId } : {}),
        },
        include: {
          jcb: { select: { id: true, name: true, registrationNumber: true } },
          client: { select: { id: true, name: true, phone: true, gstNumber: true } },
          employee: { select: { id: true, name: true } },
        },
        orderBy: { date: "desc" },
      }),
      prisma.expense.findMany({
        where: {
          ...(dateRange ? { date: dateRange } : {}),
          ...(jcbId && jcbId !== "ALL" ? { jcbId } : {}),
          ...(employeeId && employeeId !== "ALL" ? { employeeId } : {}),
        },
        include: {
          jcb: { select: { id: true, name: true, registrationNumber: true } },
          employee: { select: { id: true, name: true } },
          customCategory: { select: { name: true } },
        },
        orderBy: { date: "desc" },
      }),
      prisma.payment.findMany({
        where: {
          ...(dateRange ? { date: dateRange } : {}),
          ...(clientId && clientId !== "ALL" ? { clientId } : {}),
        },
        select: { mode: true, amount: true },
      }),
      prisma.client.findMany({
        where: clientId && clientId !== "ALL" ? { id: clientId } : undefined,
        include: {
          tripLogs: {
            where: dateRange ? { date: dateRange } : undefined,
            select: { totalRevenue: true, paidAmount: true },
          },
        },
        orderBy: { name: "asc" },
      }),
    ]);

    const freightRevenue = trips.reduce((s, t) => s + t.totalRevenue, 0);
    const collected = trips.reduce((s, t) => s + t.paidAmount, 0);
    const pendingDues = Math.max(0, freightRevenue - collected);
    const workedHours = Math.round(trips.reduce((s, t) => s + t.workedHours, 0) * 10) / 10;
    const brokerCommission = trips.reduce((s, t) => s + t.brokerCommission, 0);

    let fuelCost = 0;
    let fuelLiters = 0;
    let maintenanceCost = 0;
    let driverCost = 0;
    let emiCost = 0;
    let otherCost = 0;

    for (const e of expenses) {
      if (e.category === "REGULAR" && e.subcategory === "FUEL") {
        fuelCost += e.amount;
        fuelLiters += e.liters ?? 0;
      } else if (e.category === "REGULAR" && e.subcategory === "MAINTENANCE") {
        maintenanceCost += e.amount;
      } else if (e.category === "DRIVER") {
        driverCost += e.amount;
      } else if (e.category === "EMI") {
        emiCost += e.amount;
      } else {
        otherCost += e.amount;
      }
    }

    const totalExpenses = fuelCost + maintenanceCost + driverCost + emiCost + otherCost;
    const netProfit = freightRevenue - totalExpenses - brokerCommission;

    const modeMap: Record<string, number> = {
      CASH: 0,
      UPI: 0,
      BANK_TRANSFER: 0,
      CHEQUE: 0,
    };
    for (const p of payments) {
      modeMap[p.mode] = (modeMap[p.mode] ?? 0) + p.amount;
    }

    const clientRows = clients.map((c) => {
      const billed = c.tripLogs.reduce((s, t) => s + t.totalRevenue, 0);
      const paid = c.tripLogs.reduce((s, t) => s + t.paidAmount, 0);
      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        gstNumber: c.gstNumber,
        billed,
        paid,
        due: Math.max(0, billed - paid),
        advanceBalance: c.advanceBalance,
      };
    });

    return NextResponse.json({
      company: {
        companyName: settings?.companyName ?? "JCB Fleet Pro",
        ownerName: settings?.ownerName ?? "",
        phone: settings?.phone ?? "",
        address: settings?.address ?? "",
        gstNumber: settings?.gstNumber ?? "",
      },
      summary: {
        freightRevenue,
        collected,
        pendingDues,
        workedHours,
        tripCount: trips.length,
        expenseCount: expenses.length,
        fuelCost,
        fuelLiters: Math.round(fuelLiters * 10) / 10,
        maintenanceCost,
        driverCost,
        emiCost,
        otherCost,
        totalExpenses,
        brokerCommission,
        netProfit,
      },
      paymentModes: modeMap,
      trips,
      expenses,
      clients: clientRows,
    });
  } catch (err) {
    console.error("GET /api/reports error:", err);
    return NextResponse.json({ error: "Failed to generate report data" }, { status: 500 });
  }
}
