import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  phone: z.string().optional().nullable(),
  photoUrl: z.string().optional().nullable(),
  role: z.enum(["OPERATOR", "HELPER", "MANAGER"]).optional(),
  salaryType: z.enum(["MONTHLY", "DAILY"]).optional(),
  baseSalary: z.coerce.number().min(0).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  assignedJcbId: z.string().optional().nullable(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        assignedJcb: { select: { id: true, name: true, registrationNumber: true } },
        documents: { orderBy: { expiryDate: "asc" } },
        attendances: { orderBy: { date: "desc" }, take: 31 },
        payrolls: { orderBy: { month: "desc" } },
        expenses: { orderBy: { date: "desc" }, take: 20 },
      },
    });
    if (!employee) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }
    return NextResponse.json(employee);
  } catch (err) {
    console.error("GET /api/employees/[id] error:", err);
    return NextResponse.json({ error: "Failed to load employee" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }
    const updated = await prisma.employee.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/employees/[id] error:", err);
    return NextResponse.json({ error: "Failed to update employee" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.employee.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/employees/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete employee" }, { status: 500 });
  }
}
