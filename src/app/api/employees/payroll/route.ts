import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

function getMonthRange(month: string) {
  const [yearStr, monStr] = month.split("-");
  const year = Number(yearStr);
  const mon = Number(monStr);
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
    const { start, end, daysInMonth } = getMonthRange(month);

    const employees = await prisma.employee.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
    });

    const [attendances, tripLogs, advances, existingPayrolls] = await Promise.all([
      prisma.attendance.findMany({
        where: { date: { gte: start, lt: end } },
      }),
      prisma.tripLog.findMany({
        where: { date: { gte: start, lt: end }, employeeId: { not: null } },
      }),
      prisma.expense.findMany({
        where: {
          date: { gte: start, lt: end },
          category: "DRIVER",
          subcategory: "DRIVER_ADVANCE",
          employeeId: { not: null },
        },
      }),
      prisma.payroll.findMany({ where: { month } }),
    ]);

    const payrollMap = new Map(existingPayrolls.map((p) => [p.employeeId, p]));

    const rows = employees.map((emp) => {
      const empAtt = attendances.filter((a) => a.employeeId === emp.id);
      let daysWorked = 0;
      for (const a of empAtt) {
        if (a.status === "PRESENT") daysWorked += 1;
        else if (a.status === "HALF_DAY") daysWorked += 0.5;
      }

      const basePay =
        emp.salaryType === "DAILY"
          ? daysWorked * emp.baseSalary
          : empAtt.length > 0
          ? (emp.baseSalary / daysInMonth) * daysWorked
          : emp.baseSalary;

      const bhattaFromClients = tripLogs
        .filter((t) => t.employeeId === emp.id)
        .reduce((sum, t) => sum + t.driverBhatta, 0);

      const advancesDeducted = advances
        .filter((ex) => ex.employeeId === emp.id)
        .reduce((sum, ex) => sum + ex.amount, 0);

      // Bhatta is paid directly by the client, so it is NOT added to owner netPayable
      const netPayable = Math.max(0, Math.round((basePay - advancesDeducted) * 100) / 100);
      const saved = payrollMap.get(emp.id);

      return {
        employeeId: emp.id,
        name: emp.name,
        role: emp.role,
        salaryType: emp.salaryType,
        baseSalary: emp.baseSalary,
        daysWorked,
        basePay: Math.round(basePay * 100) / 100,
        bhattaFromClients: Math.round(bhattaFromClients * 100) / 100,
        advancesDeducted: Math.round(advancesDeducted * 100) / 100,
        netPayable,
        status: saved?.status ?? "PENDING",
        paidAt: saved?.paidAt ?? null,
        payrollId: saved?.id ?? null,
      };
    });

    return NextResponse.json({ month, rows });
  } catch (err) {
    console.error("GET /api/employees/payroll error:", err);
    return NextResponse.json({ error: "Failed to calculate payroll" }, { status: 500 });
  }
}

const paySchema = z.object({
  employeeId: z.string(),
  month: z.string(),
  daysWorked: z.number(),
  basePay: z.number(),
  bhattaFromClients: z.number(),
  advancesDeducted: z.number(),
  netPayable: z.number(),
  recordExpense: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = paySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payroll data" }, { status: 400 });
    }
    const d = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.payroll.findUnique({
        where: { employeeId_month: { employeeId: d.employeeId, month: d.month } },
      });
      if (existing?.status === "PAID") {
        return existing;
      }

      const payroll = await tx.payroll.upsert({
        where: { employeeId_month: { employeeId: d.employeeId, month: d.month } },
        update: {
          daysWorked: d.daysWorked,
          basePay: d.basePay,
          bhattaFromClients: d.bhattaFromClients,
          advancesDeducted: d.advancesDeducted,
          netPayable: d.netPayable,
          status: "PAID",
          paidAt: new Date(),
        },
        create: {
          employeeId: d.employeeId,
          month: d.month,
          daysWorked: d.daysWorked,
          basePay: d.basePay,
          bhattaFromClients: d.bhattaFromClients,
          advancesDeducted: d.advancesDeducted,
          netPayable: d.netPayable,
          status: "PAID",
          paidAt: new Date(),
        },
      });

      if (d.recordExpense && d.netPayable > 0) {
        await tx.expense.create({
          data: {
            category: "DRIVER",
            subcategory: "DRIVER_SALARY",
            amount: d.netPayable,
            date: new Date(),
            employeeId: d.employeeId,
            description: `Salary paid for ${d.month}`,
          },
        });
      }

      return payroll;
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/employees/payroll error:", err);
    return NextResponse.json({ error: "Failed to mark salary paid" }, { status: 500 });
  }
}
