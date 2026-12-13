import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const bulkSchema = z.object({
  date: z.string().min(1),
  records: z.array(
    z.object({
      employeeId: z.string(),
      status: z.enum(["PRESENT", "ABSENT", "HALF_DAY", "LEAVE"]),
      overtimeHours: z.coerce.number().min(0).default(0),
      notes: z.string().optional().nullable(),
    })
  ),
});

export async function GET(req: NextRequest) {
  try {
    const dateParam = req.nextUrl.searchParams.get("date");
    const targetDate = dateParam ? new Date(`${dateParam}T00:00:00.000Z`) : new Date();
    targetDate.setUTCHours(0, 0, 0, 0);

    const employees = await prisma.employee.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
    });

    const records = await prisma.attendance.findMany({
      where: { date: targetDate },
    });

    const recordMap = new Map(records.map((r) => [r.employeeId, r]));
    const combined = employees.map((emp) => {
      const existing = recordMap.get(emp.id);
      return {
        employeeId: emp.id,
        name: emp.name,
        role: emp.role,
        status: existing?.status ?? "PRESENT",
        overtimeHours: existing?.overtimeHours ?? 0,
        notes: existing?.notes ?? "",
        saved: Boolean(existing),
      };
    });

    return NextResponse.json({ date: targetDate.toISOString().split("T")[0], rows: combined });
  } catch (err) {
    console.error("GET /api/employees/attendance error:", err);
    return NextResponse.json({ error: "Failed to load attendance" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = bulkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid attendance payload" }, { status: 400 });
    }
    const targetDate = new Date(`${parsed.data.date}T00:00:00.000Z`);
    targetDate.setUTCHours(0, 0, 0, 0);

    await prisma.$transaction(
      parsed.data.records.map((rec) =>
        prisma.attendance.upsert({
          where: {
            employeeId_date: {
              employeeId: rec.employeeId,
              date: targetDate,
            },
          },
          update: {
            status: rec.status,
            overtimeHours: rec.overtimeHours,
            notes: rec.notes || null,
          },
          create: {
            employeeId: rec.employeeId,
            date: targetDate,
            status: rec.status,
            overtimeHours: rec.overtimeHours,
            notes: rec.notes || null,
          },
        })
      )
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("POST /api/employees/attendance error:", err);
    return NextResponse.json({ error: "Failed to save attendance" }, { status: 500 });
  }
}
