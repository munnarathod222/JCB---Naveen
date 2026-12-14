import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const advanceSchema = z.object({
  employeeId: z.string().min(1, "Employee is required"),
  jcbId: z.string().optional().nullable(),
  date: z.string().min(1),
  advanceType: z.enum(["ADVANCE", "BHATTA"]).default("ADVANCE"),
  amount: z.coerce.number().positive("Amount must be > 0"),
  paymentMode: z.enum(["Cash", "UPI", "Bank"]).default("Cash"),
  notes: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const advances = await prisma.driverAdvance.findMany({
      include: {
        employee: { select: { id: true, name: true } },
        jcb: { select: { id: true, name: true } },
      },
      orderBy: { date: "desc" },
      take: 50,
    });
    return NextResponse.json(advances);
  } catch (err) {
    console.error("GET /api/driver-advances error:", err);
    return NextResponse.json({ error: "Failed to load advances" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = advanceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid advance data" },
        { status: 400 }
      );
    }

    const d = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const emp = await tx.employee.findUnique({ where: { id: d.employeeId } });
      if (!emp) throw new Error("Employee not found");

      const adv = await tx.driverAdvance.create({
        data: {
          employeeId: d.employeeId,
          jcbId: d.jcbId || null,
          date: new Date(d.date),
          advanceType: d.advanceType,
          amount: d.amount,
          paymentMode: d.paymentMode,
          notes: d.notes || null,
        },
      });

      const label = d.advanceType === "BHATTA" ? "Daily Bhatta" : "Cash Advance / Kharchi";
      await tx.expense.create({
        data: {
          category: "DRIVER",
          subcategory: "DRIVER_ADVANCE",
          amount: d.amount,
          paymentMode: d.paymentMode,
          driverAdvanceId: adv.id,
          date: new Date(d.date),
          jcbId: d.jcbId || null,
          employeeId: d.employeeId,
          description: `${label} — ${emp.name}${d.notes ? ` (${d.notes})` : ""}`,
        },
      });

      return adv;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("POST /api/driver-advances error:", err);
    return NextResponse.json({ error: "Failed to record driver advance" }, { status: 500 });
  }
}
