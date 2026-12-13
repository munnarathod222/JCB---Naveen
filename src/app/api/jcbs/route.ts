import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createJcbSchema = z.object({
  name: z.string().min(1, "Name is required"),
  registrationNumber: z.string().min(1, "Registration number is required"),
  model: z.string().optional().nullable(),
  runningHours: z.coerce.number().min(0).default(0),
  status: z.enum(["ACTIVE", "MAINTENANCE", "INACTIVE"]).default("ACTIVE"),
  emiAmount: z.coerce.number().min(0).optional().nullable(),
  emiDueDay: z.coerce.number().int().min(1).max(31).optional().nullable(),
});

export async function GET() {
  try {
    const jcbs = await prisma.jcb.findMany({
      include: {
        images: { orderBy: { createdAt: "desc" }, take: 1 },
        documents: { select: { id: true, docType: true, expiryDate: true }, orderBy: { expiryDate: "asc" } },
        _count: { select: { tripLogs: true, expenses: true, images: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(jcbs);
  } catch (err) {
    console.error("GET /api/jcbs error:", err);
    return NextResponse.json({ error: "Failed to load JCBs" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createJcbSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }
    const jcb = await prisma.jcb.create({
      data: {
        name: parsed.data.name,
        registrationNumber: parsed.data.registrationNumber.toUpperCase(),
        model: parsed.data.model || null,
        runningHours: parsed.data.runningHours,
        status: parsed.data.status,
        emiAmount: parsed.data.emiAmount ?? null,
        emiDueDay: parsed.data.emiDueDay ?? null,
      },
    });
    return NextResponse.json(jcb, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create JCB";
    if (message.includes("Unique constraint")) {
      return NextResponse.json(
        { error: "A JCB with this registration number already exists" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
