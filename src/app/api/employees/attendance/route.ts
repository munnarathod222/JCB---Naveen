import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const bulkSchema = z.object({
  date: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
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
    const startStr = parsed.data.startDate || parsed.data.date;
    const endStr = parsed.data.endDate || parsed.data.date;
    if (!startStr || !endStr) {
      return NextResponse.json({ error: "Date or date range is required" }, { status: 400 });
    }

    const start = new Date(`${startStr}T00:00:00.000Z`);
    const end = new Date(`${endStr}T00:00:00.000Z`);
    if (end < start) {
      return NextResponse.json(
        { error: "End date must be on or after start date" },
        { status: 400 }
      );
    }

    const datesToSave: Date[] = [];
    const cursor = new Date(start);
    while (cursor <= end && datesToSave.length < 31) {
      datesToSave.push(new Date(cursor));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    await prisma.$transaction(
      datesToSave.flatMap((targetDate) =>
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
      )
    );

    return NextResponse.json({ success: true, daysUpdated: datesToSave.length });
  } catch (err) {
    console.error("POST /api/employees/attendance error:", err);
    return NextResponse.json({ error: "Failed to save attendance" }, { status: 500 });
  }
}
