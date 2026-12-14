import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [
      jcbs,
      jcbDocuments,
      employees,
      employeeDocuments,
      attendances,
      payrolls,
      clients,
      tripLogs,
      payments,
      paymentAllocations,
      expenses,
      expenseCategories,
      driverAdvances,
      settings,
    ] = await Promise.all([
      prisma.jcb.findMany(),
      prisma.jcbDocument.findMany(),
      prisma.employee.findMany(),
      prisma.employeeDocument.findMany(),
      prisma.attendance.findMany(),
      prisma.payroll.findMany(),
      prisma.client.findMany(),
      prisma.tripLog.findMany(),
      prisma.payment.findMany(),
      prisma.paymentAllocation.findMany(),
      prisma.expense.findMany(),
      prisma.expenseCategory.findMany(),
      prisma.driverAdvance.findMany(),
      prisma.appSetting.findMany(),
    ]);

    await logAudit({
      action: "BACKUP_EXPORT",
      entityType: "Database",
      summary: `Exported full JSON backup (${tripLogs.length} trips, ${expenses.length} expenses, ${clients.length} clients)`,
      userId: session.userId,
      username: session.username,
    });

    const payload = {
      exportedAt: new Date().toISOString(),
      version: "1.0",
      data: {
        jcbs,
        jcbDocuments,
        employees,
        employeeDocuments,
        attendances,
        payrolls,
        clients,
        tripLogs,
        payments,
        paymentAllocations,
        expenses,
        expenseCategories,
        driverAdvances,
        settings,
      },
    };

    const dateStr = new Date().toISOString().split("T")[0];
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="jcb-fleet-backup-${dateStr}.json"`,
      },
    });
  } catch (err) {
    console.error("GET /api/backup error:", err);
    return NextResponse.json({ error: "Backup export failed" }, { status: 500 });
  }
}
