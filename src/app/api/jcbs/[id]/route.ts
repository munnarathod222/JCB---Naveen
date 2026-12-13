import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateJcbSchema = z.object({
  name: z.string().min(1).optional(),
  registrationNumber: z.string().min(1).optional(),
  model: z.string().optional().nullable(),
  runningHours: z.coerce.number().min(0).optional(),
  status: z.enum(["ACTIVE", "MAINTENANCE", "INACTIVE"]).optional(),
  emiAmount: z.coerce.number().min(0).optional().nullable(),
  emiDueDay: z.coerce.number().int().min(1).max(31).optional().nullable(),
  driverMonthlySalary: z.coerce.number().min(0).optional(),
  monthlyInsuranceReserve: z.coerce.number().min(0).optional(),
  defaultHourlyRate: z.coerce.number().min(0).optional(),
  avgFuelBurnLph: z.coerce.number().min(0).optional(),
  workingDaysPerMonth: z.coerce.number().int().min(1).max(31).optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const jcb = await prisma.jcb.findUnique({
      where: { id },
      include: {
        images: { orderBy: { createdAt: "desc" } },
        documents: { orderBy: { expiryDate: "asc" } },
        tripLogs: {
          include: { client: true, employee: true },
          orderBy: { date: "desc" },
          take: 25,
        },
        expenses: { orderBy: { date: "desc" }, take: 25 },
      },
    });
    if (!jcb) {
      return NextResponse.json({ error: "JCB not found" }, { status: 404 });
    }
    return NextResponse.json(jcb);
  } catch (err) {
    console.error("GET /api/jcbs/[id] error:", err);
    return NextResponse.json({ error: "Failed to load JCB" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = updateJcbSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }
    const updated = await prisma.jcb.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/jcbs/[id] error:", err);
    return NextResponse.json({ error: "Failed to update JCB" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.jcb.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/jcbs/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete JCB" }, { status: 500 });
  }
}
