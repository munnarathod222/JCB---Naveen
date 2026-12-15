import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function getMonthBounds(month: string) {
  const [yStr, mStr] = month.split("-");
  const year = Number(yStr);
  const mon = Number(mStr);
  const start = new Date(Date.UTC(year, mon - 1, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, mon, 1, 0, 0, 0));
  const daysInMonth = new Date(year, mon, 0).getDate();
  return { start, end, daysInMonth };
}

export async function GET(req: NextRequest) {
  try {
    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const month = req.nextUrl.searchParams.get("month") || defaultMonth;
    const { start, end, daysInMonth } = getMonthBounds(month);

    const [jcbs, trips, expenses] = await Promise.all([
      prisma.jcb.findMany({
        include: {
          assignedEmployees: {
            where: { status: "ACTIVE" },
            select: { id: true, name: true, baseSalary: true },
          },
        },
        orderBy: { name: "asc" },
      }),
      prisma.tripLog.findMany({
        where: { date: { gte: start, lt: end } },
        select: {
          id: true,
          jcbId: true,
          date: true,
          workLocation: true,
          startReading: true,
          endReading: true,
          workedHours: true,
          ratePerHour: true,
          totalRevenue: true,
          driverBhatta: true,
          paymentStatus: true,
          jcb: { select: { name: true } },
          client: { select: { name: true } },
          employee: { select: { name: true } },
        },
        orderBy: { date: "asc" },
      }),
      prisma.expense.findMany({
        where: { date: { gte: start, lt: end } },
        select: {
          jcbId: true,
          category: true,
          subcategory: true,
          amount: true,
        },
      }),
    ]);

    const machines = jcbs.map((jcb) => {
      const jTrips = trips.filter((t) => t.jcbId === jcb.id);
      const jExp = expenses.filter((e) => e.jcbId === jcb.id);

      const actualRevenue = jTrips.reduce((s, t) => s + t.totalRevenue, 0);
      const actualHours = jTrips.reduce((s, t) => s + t.workedHours, 0);
      const clientBhatta = jTrips.reduce((s, t) => s + t.driverBhatta, 0);

      const dieselCost = jExp
        .filter((e) => e.category === "REGULAR" && e.subcategory === "FUEL")
        .reduce((s, e) => s + e.amount, 0);

      const maintenanceCost = jExp
        .filter(
          (e) =>
            e.category === "REGULAR" &&
            ["MAINTENANCE", "MISCELLANEOUS", "OTHER"].includes(e.subcategory)
        )
        .reduce((s, e) => s + e.amount, 0);

      const emiPaid = jExp
        .filter((e) => e.category === "EMI")
        .reduce((s, e) => s + e.amount, 0);

      const fixedEmi = Math.max(emiPaid, jcb.emiAmount ?? 0);
      const linkedSalary = jcb.assignedEmployees.reduce((s, e) => s + e.baseSalary, 0);
      const fixedSalary = linkedSalary > 0 ? linkedSalary : (jcb.driverMonthlySalary ?? 0);
      const fixedInsurance = jcb.monthlyInsuranceReserve ?? 0;

      const totalCosts =
        dieselCost + maintenanceCost + fixedEmi + fixedSalary + fixedInsurance;
      const netProfit = Math.round((actualRevenue - totalCosts) * 100) / 100;

      const availableHours = (jcb.workingDaysPerMonth || 26) * 8;
      const idleHours = Math.max(0, Math.round((availableHours - actualHours) * 10) / 10);
      const utilizationPct =
        availableHours > 0
          ? Math.min(100, Math.round((actualHours / availableHours) * 100))
          : 0;

      const dailyHours = Array.from({ length: daysInMonth }, (_, idx) => ({
        day: idx + 1,
        hours: 0,
      }));
      for (const t of jTrips) {
        const d = new Date(t.date).getUTCDate();
        if (d >= 1 && d <= daysInMonth) {
          dailyHours[d - 1].hours =
            Math.round((dailyHours[d - 1].hours + t.workedHours) * 10) / 10;
        }
      }

      return {
        jcbId: jcb.id,
        name: jcb.name,
        registrationNumber: jcb.registrationNumber,
        preferences: {
          emiAmount: jcb.emiAmount ?? 0,
          driverMonthlySalary: fixedSalary,
          monthlyInsuranceReserve: jcb.monthlyInsuranceReserve ?? 0,
          defaultHourlyRate: jcb.defaultHourlyRate ?? 1200,
          avgFuelBurnLph: jcb.avgFuelBurnLph ?? 4.5,
          workingDaysPerMonth: jcb.workingDaysPerMonth ?? 26,
        },
        actuals: {
          revenue: actualRevenue,
          hours: Math.round(actualHours * 10) / 10,
          clientBhatta,
          dieselCost,
          maintenanceCost,
          emiCost: fixedEmi,
          salaryCost: fixedSalary,
          insuranceCost: fixedInsurance,
          totalCosts,
          netProfit,
        },
        utilization: {
          availableHours,
          workedHours: Math.round(actualHours * 10) / 10,
          idleHours,
          utilizationPct,
          dailyHours,
        },
      };
    });

    const dayTrips = trips.map((t) => ({
      id: t.id,
      jcbId: t.jcbId,
      jcbName: t.jcb.name,
      clientName: t.client.name,
      employeeName: t.employee?.name ?? null,
      workLocation: t.workLocation ?? null,
      day: new Date(t.date).getUTCDate(),
      date: t.date.toISOString(),
      startReading: t.startReading,
      endReading: t.endReading,
      workedHours: t.workedHours,
      ratePerHour: t.ratePerHour,
      totalRevenue: t.totalRevenue,
      paymentStatus: t.paymentStatus,
    }));

    return NextResponse.json({ month, daysInMonth, machines, dayTrips });
  } catch (err) {
    console.error("GET /api/analytics error:", err);
    return NextResponse.json({ error: "Failed to load analytics" }, { status: 500 });
  }
}
