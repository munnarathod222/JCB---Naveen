import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function toMonthKey(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function GET(req: NextRequest) {
  try {
    const fromParam = req.nextUrl.searchParams.get("from");
    const toParam = req.nextUrl.searchParams.get("to");

    const dateWhere =
      fromParam || toParam
        ? {
            date: {
              ...(fromParam ? { gte: new Date(`${fromParam}T00:00:00.000Z`) } : {}),
              ...(toParam ? { lte: new Date(`${toParam}T23:59:59.999Z`) } : {}),
            },
          }
        : undefined;

    const [trips, expenses] = await Promise.all([
      prisma.tripLog.findMany({
        where: dateWhere,
        select: {
          date: true,
          workedHours: true,
          totalRevenue: true,
          paidAmount: true,
          brokerCommission: true,
        },
        orderBy: { date: "desc" },
      }),
      prisma.expense.findMany({
        where: dateWhere,
        select: {
          date: true,
          category: true,
          subcategory: true,
          amount: true,
        },
        orderBy: { date: "desc" },
      }),
    ]);

    const lifetime = {
      freightRevenue: 0,
      collected: 0,
      pendingDues: 0,
      workedHours: 0,
      brokerCommission: 0,
      fuelCost: 0,
      maintenanceCost: 0,
      driverCost: 0,
      emiCost: 0,
      otherCost: 0,
      totalExpenses: 0,
      netProfit: 0,
    };

    const monthMap = new Map<
      string,
      {
        month: string;
        freightRevenue: number;
        workedHours: number;
        brokerCommission: number;
        fuelCost: number;
        maintenanceCost: number;
        driverCost: number;
        emiCost: number;
        otherCost: number;
      }
    >();

    const getBucket = (month: string) => {
      let b = monthMap.get(month);
      if (!b) {
        b = {
          month,
          freightRevenue: 0,
          workedHours: 0,
          brokerCommission: 0,
          fuelCost: 0,
          maintenanceCost: 0,
          driverCost: 0,
          emiCost: 0,
          otherCost: 0,
        };
        monthMap.set(month, b);
      }
      return b;
    };

    for (const t of trips) {
      const m = toMonthKey(new Date(t.date));
      const b = getBucket(m);

      lifetime.freightRevenue += t.totalRevenue;
      lifetime.collected += t.paidAmount;
      lifetime.workedHours += t.workedHours;
      lifetime.brokerCommission += t.brokerCommission;

      b.freightRevenue += t.totalRevenue;
      b.workedHours += t.workedHours;
      b.brokerCommission += t.brokerCommission;
    }

    for (const e of expenses) {
      const m = toMonthKey(new Date(e.date));
      const b = getBucket(m);

      if (e.category === "REGULAR" && e.subcategory === "FUEL") {
        lifetime.fuelCost += e.amount;
        b.fuelCost += e.amount;
      } else if (e.category === "REGULAR" && e.subcategory === "MAINTENANCE") {
        lifetime.maintenanceCost += e.amount;
        b.maintenanceCost += e.amount;
      } else if (e.category === "DRIVER") {
        lifetime.driverCost += e.amount;
        b.driverCost += e.amount;
      } else if (e.category === "EMI") {
        lifetime.emiCost += e.amount;
        b.emiCost += e.amount;
      } else {
        lifetime.otherCost += e.amount;
        b.otherCost += e.amount;
      }
    }

    lifetime.pendingDues = Math.max(0, lifetime.freightRevenue - lifetime.collected);
    lifetime.totalExpenses =
      lifetime.fuelCost +
      lifetime.maintenanceCost +
      lifetime.driverCost +
      lifetime.emiCost +
      lifetime.otherCost;
    lifetime.netProfit =
      lifetime.freightRevenue - lifetime.totalExpenses - lifetime.brokerCommission;

    const monthlyPnl = Array.from(monthMap.values())
      .sort((a, b) => b.month.localeCompare(a.month))
      .map((b) => {
        const totalExpenses =
          b.fuelCost + b.maintenanceCost + b.driverCost + b.emiCost + b.otherCost;
        const totalOutflow = totalExpenses + b.brokerCommission;
        const netProfit = b.freightRevenue - totalOutflow;
        const marginPct =
          b.freightRevenue > 0 ? Math.round((netProfit / b.freightRevenue) * 100) : 0;
        return {
          ...b,
          totalExpenses,
          totalOutflow,
          netProfit,
          marginPct,
        };
      });

    return NextResponse.json({ lifetime, monthlyPnl });
  } catch (err) {
    console.error("GET /api/analysis error:", err);
    return NextResponse.json({ error: "Failed to load business analysis" }, { status: 500 });
  }
}
