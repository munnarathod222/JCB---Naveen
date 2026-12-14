import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createEmployeeSchema = z.object({
  name: z.string().min(1, "Name is required"),
  phone: z.string().optional().nullable(),
  photoUrl: z.string().optional().nullable(),
  role: z.enum(["OPERATOR", "HELPER", "MANAGER"]).default("OPERATOR"),
  salaryType: z.enum(["MONTHLY", "DAILY"]).default("MONTHLY"),
  baseSalary: z.coerce.number().min(0).default(0),
  joiningDate: z.string().optional().nullable(),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  assignedJcbId: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const employees = await prisma.employee.findMany({
      include: {
        assignedJcb: { select: { id: true, name: true, registrationNumber: true } },
        documents: { orderBy: { expiryDate: "asc" } },
        _count: { select: { tripLogs: true, attendances: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(employees);
  } catch (err) {
    console.error("GET /api/employees error:", err);
    return NextResponse.json({ error: "Failed to load employees" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createEmployeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }
    const employee = await prisma.employee.create({
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone || null,
        photoUrl: parsed.data.photoUrl || null,
        role: parsed.data.role,
        salaryType: parsed.data.salaryType,
        baseSalary: parsed.data.baseSalary,
        joiningDate: parsed.data.joiningDate ? new Date(parsed.data.joiningDate) : new Date(),
        status: parsed.data.status,
        assignedJcbId: parsed.data.assignedJcbId || null,
      },
    });
    return NextResponse.json(employee, { status: 201 });
  } catch (err) {
    console.error("POST /api/employees error:", err);
    return NextResponse.json({ error: "Failed to create employee" }, { status: 500 });
  }
}
